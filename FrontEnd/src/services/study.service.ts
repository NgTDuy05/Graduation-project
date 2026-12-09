import { api } from './api';
import { UserStats } from '../types/auth';
import {
  Course,
  CourseDetailResponse,
  LessonDetailResponse,
  SaveProgressPayload,
} from '../types/study';

export interface AiTutorQuota {
  planType: 'FREE' | 'PRO';
  isUnlimited: boolean;
  limit: number | null;
  used: number;
  remaining: number | null;
}

export interface TutorMessageRecord {
  _id?: string;
  sender: 'user' | 'tutor';
  text: string;
  interactionId?: string;
  poweredByGemini?: boolean;
  createdAt?: string;
}

export const studyService = {
  /**
   * Lấy danh sách các khoá học
   */
  async getCourses(grade?: number, subject?: string): Promise<Course[]> {
    const params = new URLSearchParams();
    if (grade) params.append('grade', grade.toString());
    if (subject && subject !== 'Tất cả') params.append('subject', subject);

    const response = await api.get<Course[]>(`/study/courses?${params.toString()}`);
    return response.data;
  },

  /**
   * Lấy chi tiết khoá học theo Slug
   */
  async getCourseBySlug(slug: string, userId?: number): Promise<CourseDetailResponse> {
    const url = userId ? `/study/courses/${slug}?userId=${userId}` : `/study/courses/${slug}`;
    const response = await api.get<CourseDetailResponse>(url);
    return response.data;
  },

  /**
   * Lấy chi tiết bài học theo ID
   */
  async getLessonById(lessonId: string, userId?: number): Promise<LessonDetailResponse> {
    const url = userId ? `/study/lessons/${lessonId}?userId=${userId}` : `/study/lessons/${lessonId}`;
    const response = await api.get<LessonDetailResponse>(url);
    return response.data;
  },

  /**
   * Cập nhật tiến độ học bài
   */
  async saveProgress(
    lessonId: string,
    payload: SaveProgressPayload,
  ): Promise<{ message: string; bonusXP: number; stats?: UserStats | null }> {
    const response = await api.post(`/study/lessons/${lessonId}/progress`, payload);
    return response.data;
  },

  /**
   * Giáo viên tạo khoá học mới
   */
  async createCourse(payload: {
    title: string;
    subject: string;
    grade: number;
    description?: string;
    thumbnail?: string;
    chapterTitle?: string;
  }): Promise<{ message: string; course: Course }> {
    const response = await api.post('/study/courses', payload);
    return response.data;
  },

  /**
   * Giáo viên xoá khoá học
   */
  async deleteCourse(slug: string): Promise<{ message: string }> {
    const response = await api.delete(`/study/courses/${slug}`);
    return response.data;
  },

  /**
   * Giáo viên tạo bài giảng mới
   */
  async createLesson(payload: {
    courseSlug: string;
    chapterId?: string;
    title: string;
    durationMinutes?: number;
    theoryContent: string;
    videoUrl?: string;
    summary?: string[];
    flashcards?: Array<{
      term: string;
      definition: string;
      example?: string;
      difficulty?: string;
    }>;
    practiceQuestions?: Array<{
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }>;
  }): Promise<{ message: string; lesson: LessonDetailResponse['lesson'] }> {
    const response = await api.post('/study/lessons', payload);
    return response.data;
  },

  /**
   * Giáo viên cập nhật bài giảng
   */
  async updateLesson(
    lessonId: string,
    payload: {
      title?: string;
      durationMinutes?: number;
      theoryContent?: string;
      videoUrl?: string;
      summary?: string[];
      flashcards?: Array<{
        term: string;
        definition: string;
        example?: string;
        difficulty?: string;
      }>;
      practiceQuestions?: Array<{
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
    },
  ): Promise<{ message: string; lesson: LessonDetailResponse['lesson'] }> {
    const response = await api.patch(`/study/lessons/${lessonId}`, payload);
    return response.data;
  },

  /**
   * Giáo viên xoá bài giảng
   */
  async deleteLesson(lessonId: string): Promise<{ message: string }> {
    const response = await api.delete(`/study/lessons/${lessonId}`);
    return response.data;
  },

  /**
   * Kiểm tra hạn mức hỏi đáp Gia sư AI trong ngày (FREE: 10 lượt/ngày, PRO: không giới hạn)
   */
  async getAiTutorQuota(): Promise<AiTutorQuota> {
    const response = await api.get('/study/ai-tutor/quota');
    return response.data;
  },

  /**
   * Lấy lịch sử hội thoại Gia sư AI đã lưu
   */
  async getAiTutorHistory(lessonId: string): Promise<TutorMessageRecord[]> {
    const response = await api.get<TutorMessageRecord[]>(
      `/study/ai-tutor/history?lessonId=${encodeURIComponent(lessonId)}`,
    );
    return response.data;
  },

  /**
   * Xoá lịch sử hội thoại Gia sư AI
   */
  async clearAiTutorHistory(lessonId: string): Promise<{ message: string }> {
    const response = await api.delete(
      `/study/ai-tutor/history?lessonId=${encodeURIComponent(lessonId)}`,
    );
    return response.data;
  },

  /**
   * Hỏi đáp Gia sư AI SmartLearn (Gemini AI)
   */
  async askTutor(payload: {
    lessonId: string;
    question: string;
    lessonTitle?: string;
    previousInteractionId?: string;
    contextText?: string;
  }): Promise<{
    tutorName: string;
    response: string;
    interactionId?: string;
    poweredByGemini?: boolean;
    quota?: AiTutorQuota;
  }> {
    const response = await api.post('/study/ai-tutor', payload);
    return response.data;
  },
};
