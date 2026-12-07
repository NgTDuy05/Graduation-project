import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

let socketInstance: Socket | null = null;
let lastToken: string | null = null;

function readAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('smartlearn_access_token');
}

export const getSocket = (): Socket => {
  const token = readAccessToken();

  if (socketInstance && token !== lastToken) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  if (!socketInstance) {
    lastToken = token;
    socketInstance = io(SOCKET_URL, {
      autoConnect: true,
      transports: ['websocket', 'polling'],
      withCredentials: true,
      auth: { token },
    });
  }
  return socketInstance;
};

export const disconnectSocket = (): void => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
  lastToken = null;
};
