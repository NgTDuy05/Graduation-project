import { api } from './api';
import {
  AuthResponse,
  LoginCredentials,
  RegisterCredentials,
  User,
} from '../types/auth';

export const authService = {
  /**
   * Đăng ký tài khoản mới
   */
  async register(credentials: RegisterCredentials): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/register', credentials);
    return response.data;
  },

  /**
   * Đăng nhập thông minh bằng username hoặc email
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/login', credentials);
    return response.data;
  },

  /**
   * Lấy thông tin tài khoản đang đăng nhập
   */
  async getProfile(): Promise<{ message: string; user: User }> {
    const response = await api.get<{ message: string; user: User }>('/auth/profile');
    return response.data;
  },

  /**
   * Cập nhật thông tin hồ sơ cá nhân
   */
  async updateProfile(payload: {
    fullName?: string;
    phoneNumber?: string;
    avatarUrl?: string;
  }): Promise<{ message: string; user: User }> {
    const response = await api.patch<{ message: string; user: User }>('/auth/profile', payload);
    return response.data;
  },

  /**
   * Đổi mật khẩu tài khoản
   */
  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    confirmNewPassword: string;
  }): Promise<{ message: string }> {
    const response = await api.post<{ message: string }>('/auth/change-password', payload);
    return response.data;
  },

  /**
   * Đăng xuất tài khoản
   */
  async logout(): Promise<{ message: string }> {
    try {
      const response = await api.post<{ message: string }>('/auth/logout');
      return response.data;
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('smartlearn_access_token');
        localStorage.removeItem('smartlearn_refresh_token');
        localStorage.removeItem('smartlearn_user');
      }
    }
  },
};
