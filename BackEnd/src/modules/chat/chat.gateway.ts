import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ChatService } from './chat.service';

interface SocketAuthUser {
  userId: number;
  fullName: string;
  role: string;
}

interface UserTypingPayload {
  classId: number;
}

interface SendMessagePayload {
  classId: number;
  message?: string;
  attachments?: string[];
}

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private logger = new Logger('ChatGateway');

  // Track online users per class: Map<classId, Map<socketId, { userId, userName }>>
  private roomUsers = new Map<number, Map<string, { userId: number; userName: string }>>();

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private extractToken(client: Socket): string | null {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.replace(/^Bearer\s+/i, '').trim();
    }
    const header = client.handshake.headers?.authorization;
    if (typeof header === 'string' && header.trim()) {
      return header.replace(/^Bearer\s+/i, '').trim();
    }
    return null;
  }

  private getVerifiedUser(client: Socket): SocketAuthUser | null {
    return (client.data?.user as SocketAuthUser) || null;
  }

  async handleConnection(client: Socket) {
    const token = this.extractToken(client);
    if (!token) {
      this.logger.warn(`Từ chối Socket ${client.id}: thiếu JWT token`);
      client.emit('chat_error', { message: 'Vui lòng đăng nhập để sử dụng phòng chat' });
      client.disconnect(true);
      return;
    }

    try {
      const secret =
        this.configService.get<string>('JWT_SECRET') ||
        'smartlearn_access_token_secret_key_2026_super_secure';
      const payload = await this.jwtService.verifyAsync<{
        sub: number;
        username?: string;
        fullName?: string;
        role?: string;
      }>(token, { secret });

      client.data.user = {
        userId: Number(payload.sub),
        fullName: payload.fullName || payload.username || 'Thành viên',
        role: payload.role || 'HOC_SINH',
      } satisfies SocketAuthUser;

      this.logger.log(
        `Client kết nối Socket: ${client.id} (User ID: ${payload.sub})`,
      );
    } catch {
      this.logger.warn(`Từ chối Socket ${client.id}: JWT token không hợp lệ`);
      client.emit('chat_error', { message: 'Phiên đăng nhập Socket không hợp lệ' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client ngắt kết nối: ${client.id}`);

    // Xoá user khỏi tất cả các room đang tham gia
    this.roomUsers.forEach((usersMap, classId) => {
      if (usersMap.has(client.id)) {
        usersMap.delete(client.id);
        const onlineUsers = Array.from(usersMap.values());
        this.server.to(`class_${classId}`).emit('room_online_users', {
          classId,
          count: onlineUsers.length,
          users: onlineUsers,
        });
      }
    });
  }

  @SubscribeMessage('join_room')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { classId: number },
  ) {
    const authUser = this.getVerifiedUser(client);
    const classId = Number(payload?.classId);
    if (!authUser || !classId) return;

    const isMember = await this.chatService.isClassMember(classId, authUser.userId);
    if (!isMember) {
      client.emit('chat_error', {
        message: 'Bạn không có quyền tham gia phòng chat lớp này',
      });
      return;
    }

    const roomName = `class_${classId}`;
    client.join(roomName);

    if (!this.roomUsers.has(classId)) {
      this.roomUsers.set(classId, new Map());
    }
    this.roomUsers.get(classId)?.set(client.id, {
      userId: authUser.userId,
      userName: authUser.fullName,
    });

    const onlineUsers = Array.from(this.roomUsers.get(classId)?.values() || []);

    this.logger.log(
      `User ${authUser.fullName} (ID: ${authUser.userId}) đã tham gia phòng ${roomName}`,
    );

    // Gửi cập nhật danh sách online cho tất cả client trong room
    this.server.to(roomName).emit('room_online_users', {
      classId,
      count: onlineUsers.length,
      users: onlineUsers,
    });
  }

  @SubscribeMessage('leave_room')
  handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { classId: number },
  ) {
    const classId = Number(payload?.classId);
    if (!classId) return;

    const roomName = `class_${classId}`;
    client.leave(roomName);

    if (this.roomUsers.has(classId)) {
      this.roomUsers.get(classId)?.delete(client.id);
      const onlineUsers = Array.from(this.roomUsers.get(classId)?.values() || []);
      this.server.to(roomName).emit('room_online_users', {
        classId,
        count: onlineUsers.length,
        users: onlineUsers,
      });
    }
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SendMessagePayload,
  ) {
    const authUser = this.getVerifiedUser(client);
    const classId = Number(payload?.classId);
    const message = payload?.message?.trim() || '';
    const attachments = Array.isArray(payload?.attachments)
      ? payload.attachments.filter(
          (url): url is string => typeof url === 'string' && url.startsWith('/uploads/'),
        )
      : [];

    if (!authUser || !classId || (!message && attachments.length === 0)) return;

    const isMember = await this.chatService.isClassMember(classId, authUser.userId);
    if (!isMember) {
      client.emit('chat_error', {
        message: 'Bạn không có quyền gửi tin nhắn trong lớp này',
      });
      return;
    }

    const roomName = `class_${classId}`;

    // Lưu vào MongoDB bằng danh tính đã xác thực từ JWT
    const savedMsg = await this.chatService.saveMessage(
      classId,
      authUser.userId,
      authUser.fullName,
      authUser.role,
      message,
      attachments,
    );

    // Phát tin nhắn realtime cho tất cả thành viên trong lớp
    this.server.to(roomName).emit('new_message', savedMsg);
  }

  @SubscribeMessage('typing_start')
  handleTypingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: UserTypingPayload,
  ) {
    const authUser = this.getVerifiedUser(client);
    const classId = Number(payload?.classId);
    if (!authUser || !classId || !client.rooms.has(`class_${classId}`)) return;

    client.to(`class_${classId}`).emit('user_typing', {
      userId: authUser.userId,
      userName: authUser.fullName,
      classId,
    });
  }

  @SubscribeMessage('typing_stop')
  handleTypingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { classId: number },
  ) {
    const authUser = this.getVerifiedUser(client);
    const classId = Number(payload?.classId);
    if (!authUser || !classId || !client.rooms.has(`class_${classId}`)) return;

    client.to(`class_${classId}`).emit('user_stop_typing', {
      userId: authUser.userId,
      classId,
    });
  }

  @SubscribeMessage('broadcast_announcement')
  async handleBroadcastAnnouncement(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { classId: number; announcement: unknown },
  ) {
    const authUser = this.getVerifiedUser(client);
    const classId = Number(payload?.classId);
    if (!authUser || !classId) return;

    const isTeacher = await this.chatService.isClassTeacher(classId, authUser.userId);
    if (!isTeacher) return;

    this.server.to(`class_${classId}`).emit('new_announcement', payload.announcement);
  }
}
