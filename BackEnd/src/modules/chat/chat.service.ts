import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';
import { ChatMessage, ChatMessageDocument } from './schemas/chat-message.schema';
import { Announcement, AnnouncementDocument } from './schemas/announcement.schema';
import { Class } from '../classes/entities/class.entity';
import { ClassMember } from '../classes/entities/class-member.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateAnnouncementDto } from './dto/chat.dto';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(ChatMessage.name)
    private readonly messageModel: Model<ChatMessageDocument>,
    @InjectModel(Announcement.name)
    private readonly announcementModel: Model<AnnouncementDocument>,
    @InjectRepository(Class)
    private readonly classRepository: Repository<Class>,
    @InjectRepository(ClassMember)
    private readonly memberRepository: Repository<ClassMember>,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Kiểm tra người dùng có phải thành viên hợp lệ (Giáo viên phụ trách hoặc Học sinh đã duyệt) của lớp học không
   */
  async isClassMember(classId: number, userId: number): Promise<boolean> {
    const cls = await this.classRepository.findOne({ where: { id: classId } });
    if (!cls) return false;
    if (cls.teacherId === userId) return true;

    const membership = await this.memberRepository.findOne({
      where: { classId, userId, status: 'APPROVED' },
    });
    return Boolean(membership);
  }

  /**
   * Kiểm tra người dùng có phải giáo viên phụ trách của lớp học không
   */
  async isClassTeacher(classId: number, userId: number): Promise<boolean> {
    const cls = await this.classRepository.findOne({ where: { id: classId } });
    if (!cls) return false;
    if (cls.teacherId === userId) return true;

    const teacherMember = await this.memberRepository.findOne({
      where: { classId, userId, roleInClass: 'TEACHER', status: 'APPROVED' },
    });
    return Boolean(teacherMember);
  }

  async assertClassMember(classId: number, userId: number): Promise<void> {
    const cls = await this.classRepository.findOne({ where: { id: classId } });
    if (!cls) {
      throw new NotFoundException('Lớp học không tồn tại');
    }
    const allowed = await this.isClassMember(classId, userId);
    if (!allowed) {
      throw new ForbiddenException('Bạn không phải thành viên của lớp học này');
    }
  }

  async assertClassTeacher(classId: number, userId: number): Promise<void> {
    const cls = await this.classRepository.findOne({ where: { id: classId } });
    if (!cls) {
      throw new NotFoundException('Lớp học không tồn tại');
    }
    const allowed = await this.isClassTeacher(classId, userId);
    if (!allowed) {
      throw new ForbiddenException(
        'Chỉ giáo viên phụ trách lớp mới có quyền đăng thông báo',
      );
    }
  }

  /**
   * Lưu tin nhắn chat vào MongoDB
   */
  async saveMessage(
    classId: number,
    senderId: number,
    senderName: string,
    senderRole: string,
    message: string,
    attachments: string[] = [],
  ) {
    const newMsg = new this.messageModel({
      classId,
      senderId,
      senderName,
      senderRole,
      message,
      attachments,
    });
    return newMsg.save();
  }

  /**
   * Lấy lịch sử tin nhắn của lớp (mặc định 50 tin gần nhất)
   */
  async getMessageHistory(classId: number, limit = 50, userId?: number) {
    if (userId !== undefined) {
      await this.assertClassMember(classId, userId);
    }

    const messages = await this.messageModel
      .find({ classId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();

    // Sắp xếp lại từ cũ đến mới để hiển thị đúng thứ tự hội thoại
    return messages.reverse();
  }

  /**
   * Tạo thông báo lớp mới
   */
  async createAnnouncement(
    classId: number,
    authorId: number,
    authorName: string,
    dto: CreateAnnouncementDto,
  ) {
    await this.assertClassTeacher(classId, authorId);

    const announcement = new this.announcementModel({
      classId,
      title: dto.title,
      content: dto.content,
      authorId,
      authorName,
      isPinned: dto.isPinned || false,
    });
    const savedAnnouncement = await announcement.save();

    const [cls, studentMembers] = await Promise.all([
      this.classRepository.findOne({ where: { id: classId } }),
      this.memberRepository.find({
        where: { classId, roleInClass: 'STUDENT', status: 'APPROVED' },
      }),
    ]);

    await this.notificationsService.createForUsers(
      studentMembers.map((m) => m.userId),
      {
        type: 'ANNOUNCEMENT',
        title: `Thông báo lớp ${cls?.name || ''}: ${dto.title}`.trim(),
        message: dto.content.slice(0, 140),
        link: '/student/chat',
        metadata: { classId },
      },
    );

    return savedAnnouncement;
  }

  /**
   * Lấy danh sách thông báo của lớp học (tin ghim lên đầu)
   */
  async getAnnouncements(classId: number, userId?: number) {
    if (userId !== undefined) {
      await this.assertClassMember(classId, userId);
    }

    return this.announcementModel
      .find({ classId })
      .sort({ isPinned: -1, createdAt: -1 })
      .exec();
  }
}
