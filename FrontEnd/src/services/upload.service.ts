import { api } from './api';

export interface UploadedFileInfo {
  url: string;
  originalName: string;
  mimeType: string;
  size: number;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const BACKEND_ORIGIN = API_URL.replace(/\/api\/?$/, '');

export function resolveFileUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  return `${BACKEND_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function isImageAttachment(url: string): boolean {
  return /\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(url);
}

export function getFileDisplayName(url: string): string {
  const clean = url.split('?')[0];
  const parts = clean.split('/');
  return parts[parts.length - 1] || 'Tệp đính kèm';
}

export const uploadService = {
  async uploadFile(file: File): Promise<UploadedFileInfo> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post<UploadedFileInfo>('/uploads', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },
};
