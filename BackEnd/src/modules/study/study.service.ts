import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GoogleGenAI } from '@google/genai';
import { Course, CourseDocument } from './schemas/course.schema';
import { Lesson, LessonDocument } from './schemas/lesson.schema';
import { UserProgress, UserProgressDocument } from './schemas/user-progress.schema';
import { TutorMessage, TutorMessageDocument } from './schemas/tutor-message.schema';
import { SaveProgressDto } from './dto/save-progress.dto';
import { AskTutorDto } from './dto/ask-tutor.dto';
import {
  CreateCourseDto,
  CreateLessonDto,
  UpdateLessonDto,
} from './dto/manage-study.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserStats } from '../users/entities/user-stats.entity';
import { RedisCacheService } from '../../common/cache/redis-cache.service';
import { computeRankTier } from '../../common/utils/rank.util';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { PlanType } from '../subscriptions/entities/subscription.entity';

const FREE_AI_TUTOR_DAILY_LIMIT = 10;

@Injectable()
export class StudyService implements OnModuleInit {
  private readonly logger = new Logger(StudyService.name);
  private readonly genAI: GoogleGenAI | null = null;
  private readonly geminiModel: string;

  constructor(
    @InjectModel(Course.name)
    private readonly courseModel: Model<CourseDocument>,
    @InjectModel(Lesson.name)
    private readonly lessonModel: Model<LessonDocument>,
    @InjectModel(UserProgress.name)
    private readonly progressModel: Model<UserProgressDocument>,
    @InjectModel(TutorMessage.name)
    private readonly tutorMessageModel: Model<TutorMessageDocument>,
    @InjectRepository(UserStats)
    private readonly userStatsRepository: Repository<UserStats>,
    private readonly configService: ConfigService,
    private readonly cacheService: RedisCacheService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY')?.trim();
    this.geminiModel =
      this.configService.get<string>('GEMINI_MODEL')?.trim() || 'gemini-3.8-flash';

    if (apiKey && apiKey !== 'your_gemini_api_key_here') {
      this.genAI = new GoogleGenAI({ apiKey });
    }
  }

  async onModuleInit() {
    await this.seedInitialCoursesIfEmpty();
  }

  /**
   * Tự động khởi tạo dữ liệu mẫu nếu MongoDB chưa có khoá học nào
   */
  async seedInitialCoursesIfEmpty() {
    try {
      const count = await this.courseModel.countDocuments();
      if (count > 0) return;

      const sampleCourses = [
        {
          slug: 'toan-12-giai-tich',
          title: 'Toán 12 - Giải Tích & Khảo Sát Hàm Số',
          subject: 'Toán',
          grade: 12,
          thumbnail: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=600&auto=format&fit=crop&q=80',
          description: 'Nắm vững tính đơn điệu, cực trị, giá trị lớn nhất - nhỏ nhất và khảo sát đồ thị hàm số phục vụ kỳ thi Tốt nghiệp THPT & Đánh giá năng lực.',
          totalLessons: 4,
          chapters: [
            {
              chapterId: 'c1',
              title: 'Chương 1: Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số',
              order: 1,
              lessons: [
                {
                  lessonId: 'toan-12-bai-1',
                  title: 'Bài 1: Sự đồng biến, nghịch biến của hàm số',
                  durationMinutes: 25,
                  order: 1,
                },
                {
                  lessonId: 'toan-12-bai-2',
                  title: 'Bài 2: Cực trị của hàm số',
                  durationMinutes: 30,
                  order: 2,
                },
              ],
            },
          ],
        },
        {
          slug: 'tieng-anh-10-global-success',
          title: 'Tiếng Anh 10 - Global Success',
          subject: 'Tiếng Anh',
          grade: 10,
          thumbnail: 'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?w=600&auto=format&fit=crop&q=80',
          description: 'Học từ vựng theo chủ đề, ngữ pháp thì hiện tại đơn vs hiện tại tiếp diễn, câu bị động và kỹ năng giao tiếp tự tin.',
          totalLessons: 3,
          chapters: [
            {
              chapterId: 'unit-1',
              title: 'Unit 1: Family Life',
              order: 1,
              lessons: [
                {
                  lessonId: 'ta-10-unit-1',
                  title: 'Lesson 1: Vocabulary & Household Chores',
                  durationMinutes: 20,
                  order: 1,
                },
              ],
            },
          ],
        },
        {
          slug: 'vat-ly-9-dien-hoc',
          title: 'Vật Lý 9 - Điện Học Căn Bản',
          subject: 'Vật lý',
          grade: 9,
          thumbnail: 'https://images.unsplash.com/photo-1518152006812-edab29b069ac?w=600&auto=format&fit=crop&q=80',
          description: 'Khám phá định luật Ôm, điện trở dây dẫn, công suất điện và định luật Jun-Len-xơ với các thí nghiệm mô phỏng trực quan.',
          totalLessons: 2,
          chapters: [
            {
              chapterId: 'vl9-c1',
              title: 'Chương 1: Điện học',
              order: 1,
              lessons: [
                {
                  lessonId: 'vl-9-bai-1',
                  title: 'Bài 1: Sự phụ thuộc của cường độ dòng điện vào hiệu điện thế',
                  durationMinutes: 20,
                  order: 1,
                },
              ],
            },
          ],
        },
        {
          slug: 'toan-6-so-hoc',
          title: 'Toán 6 - Số Tự Nhiên & Phép Tính',
          subject: 'Toán',
          grade: 6,
          thumbnail: 'https://images.unsplash.com/photo-1596495578065-6e0763fa1178?w=600&auto=format&fit=crop&q=80',
          description: 'Làm quen với tập hợp, luỹ thừa với số mũ tự nhiên, thứ tự thực hiện các phép tính và dấu hiệu chia hết cho 2, 3, 5, 9.',
          totalLessons: 2,
          chapters: [
            {
              chapterId: 't6-c1',
              title: 'Chương 1: Tập hợp các số tự nhiên',
              order: 1,
              lessons: [
                {
                  lessonId: 'toan-6-bai-1',
                  title: 'Bài 1: Tập hợp và các phần tử của tập hợp',
                  durationMinutes: 15,
                  order: 1,
                },
              ],
            },
          ],
        },
      ];

      await this.courseModel.insertMany(sampleCourses);

      // Seed Lessons Chi Tiết
      const sampleLessons = [
        {
          lessonId: 'toan-12-bai-1',
          courseSlug: 'toan-12-giai-tich',
          chapterId: 'c1',
          title: 'Bài 1: Sự đồng biến, nghịch biến của hàm số',
          order: 1,
          theoryContent: `
## 1. Định nghĩa tính đơn điệu của hàm số
Ký hiệu $K$ là một khoảng, một đoạn hoặc một nửa khoảng.
Giả sử hàm số $y = f(x)$ xác định trên $K$.
- Hàm số $y = f(x)$ gọi là **đồng biến (tăng)** trên $K$ nếu với mọi $x_1, x_2 \\in K$, $x_1 < x_2 \\Rightarrow f(x_1) < f(x_2)$.
- Hàm số $y = f(x)$ gọi là **nghịch biến (giảm)** trên $K$ nếu với mọi $x_1, x_2 \\in K$, $x_1 < x_2 \\Rightarrow f(x_1) > f(x_2)$.

---

## 2. Điều kiện đủ để hàm số đơn điệu (Sử dụng đạo hàm)
Giả sử hàm số $y = f(x)$ có đạo hàm trên khoảng $K$:
1. Nếu $f'(x) > 0$ với mọi $x \\in K$ thì hàm số $f(x)$ **đồng biến** trên khoảng $K$.
2. Nếu $f'(x) < 0$ với mọi $x \\in K$ thì hàm số $f(x)$ **nghịch biến** trên khoảng $K$.
3. Nếu $f'(x) = 0$ với mọi $x \\in K$ thì hàm số $f(x)$ **không đổi (hàm hằng)** trên khoảng $K$.

> **Định lý mở rộng:** Nếu $f'(x) \\ge 0$ (hoặc $f'(x) \\le 0$) với mọi $x \\in K$ và đẳng thức $f'(x) = 0$ chỉ xảy ra tại một số hữu hạn điểm thì hàm số đồng biến (hoặc nghịch biến) trên $K$.

---

## 3. Quy trình 4 bước xét tính đơn điệu
- **Bước 1:** Tìm tập xác định $D$ của hàm số.
- **Bước 2:** Tính đạo hàm $y' = f'(x)$. Tìm các nghiệm của phương trình $f'(x) = 0$ hoặc các điểm $x$ làm cho đạo hàm không xác định.
- **Bước 3:** Lập bảng xét dấu đạo hàm (bảng biến thiên).
- **Bước 4:** Kết luận các khoảng đồng biến, nghịch biến của hàm số.
          `,
          videoUrl: '',
          summary: [
            'f\'(x) > 0 trên khoảng K => Hàm số đồng biến (đồ thị đi lên từ trái sang phải).',
            'f\'(x) < 0 trên khoảng K => Hàm số nghịch biến (đồ thị đi xuống từ trái sang phải).',
            'Nghiệm của f\'(x) = 0 là các điểm tới hạn cần đưa vào bảng biến thiên.',
          ],
          flashcards: [
            {
              id: 'fc_1',
              term: 'Hàm số đồng biến',
              definition: 'Khi $x$ tăng thì giá trị $f(x)$ cũng tăng (đạo hàm $f\'(x) > 0$)',
              example: '$y = 2x + 1$ có $y\' = 2 > 0$ luôn đồng biến trên $\\mathbb{R}$',
              difficulty: 'easy',
            },
            {
              id: 'fc_2',
              term: 'Hàm số nghịch biến',
              definition: 'Khi $x$ tăng thì giá trị $f(x)$ lại giảm (đạo hàm $f\'(x) < 0$)',
              example: '$y = -3x + 5$ có $y\' = -3 < 0$ luôn nghịch biến trên $\\mathbb{R}$',
              difficulty: 'easy',
            },
            {
              id: 'fc_3',
              term: 'Điểm tới hạn',
              definition: 'Điểm mà tại đó $f\'(x) = 0$ hoặc $f\'(x)$ không xác định',
              example: '$y = x^3 - 3x$ có $y\' = 3x^2 - 3 = 0 \\Leftrightarrow x = 1$ hoặc $x = -1$',
              difficulty: 'medium',
            },
            {
              id: 'fc_4',
              term: 'Quy tắc xét dấu nhị thức bậc nhất',
              definition: 'Trước trái - Sau cùng (Trái dấu hệ số $a$ trước nghiệm, cùng dấu sau nghiệm)',
              example: '$f(x) = 2x - 4$ có nghiệm $x = 2$; với $x > 2$ thì $f(x) > 0$',
              difficulty: 'medium',
            },
            {
              id: 'fc_5',
              term: 'Quy tắc xét dấu tam thức bậc hai',
              definition: 'Trong trái - Ngoài cùng (Trong khoảng 2 nghiệm trái dấu $a$, ngoài cùng dấu $a$)',
              example: '$x^2 - 5x + 6$ có nghiệm $2$ và $3$; trong khoảng $(2; 3)$ mang dấu âm',
              difficulty: 'hard',
            },
          ],
          practiceQuestions: [
            {
              id: 'q1',
              question: 'Cho hàm số $y = x^3 - 3x^2 + 2$. Mệnh đề nào sau đây là ĐÚNG?',
              options: [
                'Hàm số đồng biến trên khoảng $(0; 2)$',
                'Hàm số nghịch biến trên khoảng $(0; 2)$',
                'Hàm số đồng biến trên khoảng $(-\\infty; 2)$',
                'Hàm số nghịch biến trên khoảng $(2; +\\infty)$',
              ],
              correctIndex: 1,
              explanation: 'Tính đạo hàm $y\' = 3x^2 - 6x = 3x(x - 2)$. Cho $y\' = 0 \\Leftrightarrow x = 0$ hoặc $x = 2$. Trong khoảng $(0; 2)$, $y\' < 0$ nên hàm số nghịch biến trên $(0; 2)$.',
            },
            {
              id: 'q2',
              question: 'Tìm tất cả các khoảng đồng biến của hàm số $y = -x^3 + 3x$.',
              options: [
                '$(-1; 1)$',
                '$(-\\infty; -1)$ và $(1; +\\infty)$',
                '$(-\\infty; -1)$',
                '$(1; +\\infty)$',
              ],
              correctIndex: 0,
              explanation: 'Ta có $y\' = -3x^2 + 3 = -3(x^2 - 1)$. Cho $y\' = 0 \\Leftrightarrow x = \\pm 1$. Hệ số $a = -3 < 0$. Theo quy tắc trong trái ngoài cùng, $y\' > 0$ khi $x \\in (-1; 1)$. Do đó hàm số đồng biến trên $(-1; 1)$.',
            },
            {
              id: 'q3',
              question: 'Hàm số nào sau đây ĐỒNG BIẾN trên toàn bộ tập số thực $\\mathbb{R}$?',
              options: [
                '$y = x^4 + 2x^2 + 1$',
                '$y = x^3 + 2x - 5$',
                '$y = \\frac{x + 1}{x - 2}$',
                '$y = \\tan(x)$',
              ],
              correctIndex: 1,
              explanation: 'Xét hàm số $y = x^3 + 2x - 5$ có đạo hàm $y\' = 3x^2 + 2$. Vì $3x^2 \\ge 0$ với mọi $x$ nên $y\' = 3x^2 + 2 \\ge 2 > 0$ với mọi $x \\in \\mathbb{R}$. Do đó hàm số luôn đồng biến trên $\\mathbb{R}$.',
            },
          ],
        },
      ];

      await this.lessonModel.insertMany(sampleLessons);
    } catch {
      // Ignored if collection already exists
    }
  }

  /**
   * Lấy danh sách khoá học, hỗ trợ lọc theo khối lớp và môn học
   */
  async getCourses(grade?: number, subject?: string) {
    const gradeKey = grade ? Number(grade) : 'all';
    const subjectKey = subject && subject !== 'Tất cả' ? subject : 'all';
    const cacheKey = `study:courses:grade=${gradeKey}:subject=${subjectKey}`;

    return this.cacheService.getOrSet(cacheKey, 600, async () => {
      const filter: Record<string, unknown> = {};
      if (grade) filter.grade = Number(grade);
      if (subject && subject !== 'Tất cả') filter.subject = subject;

      return this.courseModel.find(filter).sort({ grade: -1, title: 1 }).lean().exec();
    });
  }

  /**
   * Lấy chi tiết khoá học theo Slug
   */
  async getCourseBySlug(slug: string, userId?: number) {
    const cacheKey = `study:course:${slug}`;
    let course = await this.cacheService.get<Course>(cacheKey);
    if (!course) {
      const found = await this.courseModel.findOne({ slug }).lean().exec();
      if (!found) {
        throw new NotFoundException(`Không tìm thấy khoá học với slug: ${slug}`);
      }
      course = found;
      await this.cacheService.set(cacheKey, course, 600);
    }

    let progressList: UserProgress[] = [];
    if (userId) {
      progressList = await this.progressModel.find({ userId, courseSlug: slug }).exec();
    }

    return {
      course,
      progressList,
    };
  }

  /**
   * Lấy chi tiết một bài học (gồm 4 phần: Lý thuyết, Flashcard, Bài tập, Lỗi sai)
   */
  async getLessonById(lessonId: string, userId?: number) {
    const cacheKey = `study:lesson:${lessonId}`;
    let lesson = await this.cacheService.get<Lesson>(cacheKey);
    if (!lesson) {
      const found = await this.lessonModel.findOne({ lessonId }).lean().exec();
      if (!found) {
        throw new NotFoundException(`Không tìm thấy bài học với mã: ${lessonId}`);
      }
      lesson = found;
      await this.cacheService.set(cacheKey, lesson, 600);
    }

    let userProgress: UserProgress | null = null;
    if (userId) {
      userProgress = await this.progressModel.findOne({ userId, lessonId }).exec();
    }

    return {
      lesson,
      userProgress,
    };
  }

  /**
   * Lưu tiến độ học bài của học sinh và cộng điểm Gamification
   */
  async saveProgress(userId: number, lessonId: string, dto: SaveProgressDto) {
    let progress = await this.progressModel.findOne({ userId, lessonId });

    let isFirstTimeTheory = false;
    let isFirstTimePractice = false;

    if (!progress) {
      progress = new this.progressModel({
        userId,
        lessonId,
        courseSlug: dto.courseSlug,
        completedTheory: dto.completedTheory || false,
        learnedFlashcardIds: dto.learnedFlashcardIds || [],
        practiceScore: dto.practiceScore || 0,
        wrongQuestionIds: dto.wrongQuestionIds || [],
      });
      if (dto.completedTheory) isFirstTimeTheory = true;
      if (dto.practiceScore && dto.practiceScore > 0) isFirstTimePractice = true;
    } else {
      if (!progress.completedTheory && dto.completedTheory) {
        isFirstTimeTheory = true;
      }
      if (progress.practiceScore === 0 && dto.practiceScore && dto.practiceScore > 0) {
        isFirstTimePractice = true;
      }

      if (dto.completedTheory !== undefined) progress.completedTheory = dto.completedTheory;
      if (dto.learnedFlashcardIds) progress.learnedFlashcardIds = dto.learnedFlashcardIds;
      if (dto.practiceScore !== undefined) progress.practiceScore = dto.practiceScore;
      if (dto.wrongQuestionIds) progress.wrongQuestionIds = dto.wrongQuestionIds;
    }

    await progress.save();

    // Thưởng điểm tia sét (XP) vào MySQL stats
    let bonusXP = 0;
    if (isFirstTimeTheory) bonusXP += 10;
    if (isFirstTimePractice) bonusXP += 15;

    let updatedStats: UserStats | null = null;
    if (bonusXP > 0) {
      let stats = await this.userStatsRepository.findOne({ where: { userId } });
      if (!stats) {
        stats = this.userStatsRepository.create({
          userId,
          streakDays: 1,
          lightningPoints: bonusXP,
          rankTier: computeRankTier(bonusXP),
        });
      } else {
        stats.lightningPoints += bonusXP;
        stats.rankTier = computeRankTier(stats.lightningPoints);
      }
      updatedStats = await this.userStatsRepository.save(stats);
      await this.cacheService.delByPrefix('gamification:leaderboard:');
    }

    return {
      message: 'Cập nhật tiến độ học tập thành công',
      progress,
      bonusXP,
      stats: updatedStats,
    };
  }

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  /**
   * Giáo viên tạo khoá học mới
   */
  async createCourse(dto: CreateCourseDto) {
    const baseSlug = this.slugify(dto.title).slice(0, 48) || 'course';
    let slug = baseSlug;
    const exists = await this.courseModel.findOne({ slug }).lean().exec();
    if (exists) {
      slug = `${baseSlug}-${Date.now().toString(36)}`;
    }

    const course = new this.courseModel({
      slug,
      title: dto.title.trim(),
      subject: dto.subject.trim(),
      grade: dto.grade,
      thumbnail:
        dto.thumbnail?.trim() ||
        'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=600&auto=format&fit=crop&q=80',
      description:
        dto.description?.trim() ||
        `Khoá học ${dto.subject} Lớp ${dto.grade} trên nền tảng SmartLearn.`,
      totalLessons: 0,
      chapters: [
        {
          chapterId: 'c1',
          title: dto.chapterTitle?.trim() || 'Chương 1: Kiến thức trọng tâm',
          order: 1,
          lessons: [],
        },
      ],
    });

    await course.save();
    await this.cacheService.delByPrefix('study:courses:');
    return {
      message: `Đã tạo khoá học "${course.title}" thành công!`,
      course,
    };
  }

  /**
   * Giáo viên xoá khoá học và toàn bộ bài giảng thuộc khoá
   */
  async deleteCourse(slug: string) {
    const course = await this.courseModel.findOneAndDelete({ slug }).exec();
    if (!course) {
      throw new NotFoundException(`Không tìm thấy khoá học: ${slug}`);
    }

    const lessons = await this.lessonModel.find({ courseSlug: slug }).select('lessonId').lean().exec();
    await this.lessonModel.deleteMany({ courseSlug: slug }).exec();

    await Promise.all([
      this.cacheService.delByPrefix('study:courses:'),
      this.cacheService.del(`study:course:${slug}`),
      ...lessons.map((l) => this.cacheService.del(`study:lesson:${l.lessonId}`)),
    ]);

    return { message: `Đã xoá khoá học "${course.title}" thành công` };
  }

  /**
   * Giáo viên thêm bài giảng mới vào khoá học
   */
  async createLesson(dto: CreateLessonDto) {
    const course = await this.courseModel.findOne({ slug: dto.courseSlug }).exec();
    if (!course) {
      throw new NotFoundException(`Không tìm thấy khoá học: ${dto.courseSlug}`);
    }

    const targetChapter =
      course.chapters.find((c) => c.chapterId === dto.chapterId) ||
      course.chapters[0];

    if (!targetChapter) {
      course.chapters.push({
        chapterId: 'c1',
        title: 'Chương 1: Kiến thức trọng tâm',
        order: 1,
        lessons: [],
      });
    }
    const chapter =
      course.chapters.find((c) => c.chapterId === dto.chapterId) ||
      course.chapters[0];

    const lessonId = `${this.slugify(dto.title).slice(0, 36) || 'bai'}-${Date.now().toString(36)}`;
    const nextOrder = chapter.lessons.length + 1;
    const durationMinutes = dto.durationMinutes || 20;

    const flashcards = (dto.flashcards || []).map((fc, idx) => ({
      id: `fc_${Date.now().toString(36)}_${idx + 1}`,
      term: fc.term.trim(),
      definition: fc.definition.trim(),
      example: fc.example?.trim() || '',
      difficulty: fc.difficulty || 'medium',
    }));

    const practiceQuestions = (dto.practiceQuestions || []).map((q, idx) => {
      if (q.correctIndex < 0 || q.correctIndex >= q.options.length) {
        throw new BadRequestException(`Câu hỏi ${idx + 1}: đáp án đúng không hợp lệ`);
      }
      return {
        id: `q_${Date.now().toString(36)}_${idx + 1}`,
        question: q.question.trim(),
        options: q.options.map((o) => o.trim()),
        correctIndex: q.correctIndex,
        explanation: q.explanation.trim(),
      };
    });

    const lesson = new this.lessonModel({
      lessonId,
      courseSlug: dto.courseSlug,
      chapterId: chapter.chapterId,
      title: dto.title.trim(),
      order: nextOrder,
      theoryContent: dto.theoryContent,
      videoUrl: dto.videoUrl?.trim() || '',
      summary: (dto.summary || []).map((s) => s.trim()).filter(Boolean),
      flashcards,
      practiceQuestions,
    });

    await lesson.save();

    chapter.lessons.push({
      lessonId,
      title: lesson.title,
      durationMinutes,
      order: nextOrder,
    });
    course.totalLessons = course.chapters.reduce((sum, ch) => sum + ch.lessons.length, 0);
    await course.save();

    await Promise.all([
      this.cacheService.delByPrefix('study:courses:'),
      this.cacheService.del(`study:course:${dto.courseSlug}`),
    ]);

    return {
      message: `Đã thêm bài giảng "${lesson.title}" thành công!`,
      lesson,
    };
  }

  /**
   * Giáo viên cập nhật nội dung bài giảng
   */
  async updateLesson(lessonId: string, dto: UpdateLessonDto) {
    const lesson = await this.lessonModel.findOne({ lessonId }).exec();
    if (!lesson) {
      throw new NotFoundException(`Không tìm thấy bài học: ${lessonId}`);
    }

    if (dto.title !== undefined) lesson.title = dto.title.trim();
    if (dto.theoryContent !== undefined) lesson.theoryContent = dto.theoryContent;
    if (dto.videoUrl !== undefined) lesson.videoUrl = dto.videoUrl.trim();
    if (dto.summary !== undefined) {
      lesson.summary = dto.summary.map((s) => s.trim()).filter(Boolean);
    }
    if (dto.flashcards !== undefined) {
      lesson.flashcards = dto.flashcards.map((fc, idx) => ({
        id: `fc_${Date.now().toString(36)}_${idx + 1}`,
        term: fc.term.trim(),
        definition: fc.definition.trim(),
        example: fc.example?.trim() || '',
        difficulty: fc.difficulty || 'medium',
      }));
    }
    if (dto.practiceQuestions !== undefined) {
      lesson.practiceQuestions = dto.practiceQuestions.map((q, idx) => {
        if (q.correctIndex < 0 || q.correctIndex >= q.options.length) {
          throw new BadRequestException(`Câu hỏi ${idx + 1}: đáp án đúng không hợp lệ`);
        }
        return {
          id: `q_${Date.now().toString(36)}_${idx + 1}`,
          question: q.question.trim(),
          options: q.options.map((o) => o.trim()),
          correctIndex: q.correctIndex,
          explanation: q.explanation.trim(),
        };
      });
    }

    await lesson.save();

    const course = await this.courseModel.findOne({ slug: lesson.courseSlug }).exec();
    if (course) {
      for (const ch of course.chapters) {
        const outline = ch.lessons.find((l) => l.lessonId === lessonId);
        if (outline) {
          if (dto.title !== undefined) outline.title = lesson.title;
          if (dto.durationMinutes !== undefined) outline.durationMinutes = dto.durationMinutes;
        }
      }
      await course.save();
    }

    await Promise.all([
      this.cacheService.delByPrefix('study:courses:'),
      this.cacheService.del(`study:course:${lesson.courseSlug}`, `study:lesson:${lessonId}`),
    ]);

    return {
      message: `Đã cập nhật bài giảng "${lesson.title}" thành công!`,
      lesson,
    };
  }

  /**
   * Giáo viên xoá bài giảng
   */
  async deleteLesson(lessonId: string) {
    const lesson = await this.lessonModel.findOneAndDelete({ lessonId }).exec();
    if (!lesson) {
      throw new NotFoundException(`Không tìm thấy bài học: ${lessonId}`);
    }

    const course = await this.courseModel.findOne({ slug: lesson.courseSlug }).exec();
    if (course) {
      for (const ch of course.chapters) {
        ch.lessons = ch.lessons.filter((l) => l.lessonId !== lessonId);
      }
      course.totalLessons = course.chapters.reduce((sum, ch) => sum + ch.lessons.length, 0);
      await course.save();
    }

    await Promise.all([
      this.cacheService.delByPrefix('study:courses:'),
      this.cacheService.del(`study:course:${lesson.courseSlug}`, `study:lesson:${lessonId}`),
    ]);

    return { message: `Đã xoá bài giảng "${lesson.title}" thành công` };
  }

  /**
   * Lấy lịch sử hội thoại Gia sư AI đã lưu theo bài học / đề thi
   */
  async getTutorHistory(userId: number, lessonId: string) {
    if (!lessonId?.trim()) return [];
    return this.tutorMessageModel
      .find({ userId, lessonId: lessonId.trim() })
      .sort({ createdAt: 1 })
      .limit(60)
      .lean()
      .exec();
  }

  /**
   * Xoá lịch sử hội thoại Gia sư AI của học sinh cho 1 bài học / đề thi
   */
  async clearTutorHistory(userId: number, lessonId: string) {
    if (!lessonId?.trim()) return { message: 'Không có lịch sử để xoá' };
    await this.tutorMessageModel.deleteMany({ userId, lessonId: lessonId.trim() }).exec();
    return { message: 'Đã xoá lịch sử hội thoại Gia sư AI' };
  }

  private getAiTutorDailyContext(userId: number) {
    const now = new Date();
    const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate(),
    ).padStart(2, '0')}`;
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);
    const ttlSeconds = Math.max(60, Math.ceil((endOfDay.getTime() - now.getTime()) / 1000));
    return {
      redisKey: `ai-tutor:quota:${userId}:${dateKey}`,
      ttlSeconds,
    };
  }

  /**
   * Kiểm tra hạn mức hỏi đáp Gia sư AI trong ngày theo gói FREE / PRO
   */
  async getAiTutorQuota(userId: number) {
    const subInfo = await this.subscriptionsService.getMySubscription(userId);
    const planType = subInfo.current?.planType || PlanType.FREE;
    const isUnlimited = planType === PlanType.PRO;
    const { redisKey } = this.getAiTutorDailyContext(userId);
    const used = await this.cacheService.getNumber(redisKey);

    return {
      planType,
      isUnlimited,
      limit: isUnlimited ? null : FREE_AI_TUTOR_DAILY_LIMIT,
      used,
      remaining: isUnlimited ? null : Math.max(0, FREE_AI_TUTOR_DAILY_LIMIT - used),
    };
  }

  /**
   * Hỏi đáp Gia sư AI SmartLearn (Tích hợp Google Gemini API + kiểm soát hạn mức Redis FREE/PRO)
   */
  async askTutor(dto: AskTutorDto, userId?: number) {
    let quota: {
      planType: PlanType;
      isUnlimited: boolean;
      limit: number | null;
      used: number;
      remaining: number | null;
    } | null = null;

    if (userId) {
      quota = await this.getAiTutorQuota(userId);
      if (!quota.isUnlimited && quota.used >= FREE_AI_TUTOR_DAILY_LIMIT) {
        throw new ForbiddenException(
          `Bạn đã dùng hết ${FREE_AI_TUTOR_DAILY_LIMIT} lượt hỏi Gia sư AI miễn phí hôm nay. Nâng cấp SmartLearn PRO để hỏi đáp không giới hạn!`,
        );
      }
    }

    const consumeQuota = async () => {
      if (!userId || !quota) return undefined;
      if (quota.isUnlimited) return quota;

      const { redisKey, ttlSeconds } = this.getAiTutorDailyContext(userId);
      const nextUsed = await this.cacheService.incrWithTtl(redisKey, ttlSeconds);
      return {
        ...quota,
        used: nextUsed,
        remaining: Math.max(0, FREE_AI_TUTOR_DAILY_LIMIT - nextUsed),
      };
    };

    const lesson = await this.lessonModel.findOne({ lessonId: dto.lessonId }).exec();
    const lessonTitle = lesson?.title || dto.lessonTitle || 'Bài học SmartLearn';
    const summaryText = lesson?.summary?.length
      ? lesson.summary.map((s, idx) => `${idx + 1}. ${s}`).join('\n')
      : 'Chưa có tóm tắt riêng.';
    const theoryExcerpt = lesson?.theoryContent
      ? lesson.theoryContent.slice(0, 2500)
      : '';

    const systemInstruction = [
      'Bạn là Gia sư AI SmartLearn — trợ lý học tập thông minh dành cho học sinh Việt Nam từ lớp 6 đến lớp 12.',
      'Phong cách: ân cần, khích lệ, sư phạm, dễ hiểu, giải thích từng bước rõ ràng bằng tiếng Việt chuẩn mực, xưng hô "thầy/cô" và gọi học sinh là "em".',
      'Định dạng: dùng gạch đầu dòng ngắn gọn, nhấn mạnh ý chính, công thức toán học/khoa học trình bày bằng định dạng LaTeX (kẹp giữa $...$ hoặc $$...$$).',
      `Bài học / Chủ đề hiện tại: "${lessonTitle}".`,
      `Tóm tắt trọng tâm:\n${summaryText}`,
      theoryExcerpt ? `Nội dung lý thuyết tham khảo:\n${theoryExcerpt}` : '',
      dto.contextText?.trim()
        ? `Chi tiết câu hỏi/bài làm cần giải thích:\n${dto.contextText.trim().slice(0, 2500)}`
        : '',
      'Nếu học sinh hỏi bài tập hoặc câu làm sai, hãy phân tích vì sao đáp án đúng chính xác, chỉ ra lỗi sai thường gặp, và gợi ý phương pháp ghi nhớ ngắn gọn.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const saveHistoryTurn = async (payload: {
      tutorText: string;
      interactionId?: string;
      poweredByGemini: boolean;
    }) => {
      if (!userId) return;
      try {
        await this.tutorMessageModel.insertMany([
          {
            userId,
            lessonId: dto.lessonId,
            sender: 'user',
            text: dto.question,
          },
          {
            userId,
            lessonId: dto.lessonId,
            sender: 'tutor',
            text: payload.tutorText,
            interactionId: payload.interactionId,
            poweredByGemini: payload.poweredByGemini,
          },
        ]);
      } catch (err) {
        this.logger.warn(
          `Không thể lưu lịch sử AI Tutor: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    };

    if (this.genAI) {
      try {
        const interaction = await this.genAI.interactions.create({
          model: this.geminiModel,
          system_instruction: systemInstruction,
          input: dto.question,
          ...(dto.previousInteractionId
            ? { previous_interaction_id: dto.previousInteractionId }
            : {}),
          generation_config: {
            max_output_tokens: 1024,
          },
        });

        const outputText = interaction.output_text?.trim();
        if (outputText) {
          const updatedQuota = await consumeQuota();
          await saveHistoryTurn({
            tutorText: outputText,
            interactionId: interaction.id,
            poweredByGemini: true,
          });
          return {
            tutorName: 'Gia sư SmartLearn AI (Gemini)',
            response: outputText,
            interactionId: interaction.id,
            model: this.geminiModel,
            poweredByGemini: true,
            ...(updatedQuota ? { quota: updatedQuota } : {}),
          };
        }
      } catch (error) {
        this.logger.warn(
          `Gemini API error for lesson ${dto.lessonId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    // Fallback thông minh theo ngữ cảnh bài học / câu hỏi khi chưa cấu hình GEMINI_API_KEY
    const summaryBullets = lesson?.summary?.length
      ? lesson.summary.map((s) => `• ${s}`).join('\n')
      : '• Xem kỹ phần định nghĩa, công thức trọng tâm và điều kiện xác định của bài.\n• So sánh từng đáp án để loại trừ các phương án gây nhiễu.';

    const contextHint = dto.contextText?.trim()
      ? `\n\n📌 **Phân tích theo dữ kiện câu hỏi em vừa gửi:**\n${dto.contextText.trim().slice(0, 600)}\n\n`
      : '\n\n';

    const fallbackResponse =
      `Chào em! Thầy đã nhận được câu hỏi của em về **"${lessonTitle}"**:\n` +
      `> "${dto.question}"${contextHint}` +
      `💡 **Trọng tâm cần nắm:**\n${summaryBullets}\n\n` +
      `📝 **Gợi ý phương pháp giải & ôn tập:**\n` +
      `1. Xác định rõ giả thiết đề bài và công thức liên quan trước khi tính.\n` +
      `2. Đối chiếu đáp án đúng với lời giải chi tiết để tránh lặp lại bẫy đề.\n` +
      `3. Ôn lại thẻ ghi nhớ (Flashcards) hoặc làm lại các câu tương tự.\n\n` +
      `*(Lưu ý kỹ thuật: Để bật trả lời tự do bằng Google Gemini AI, hãy cấu hình \`GEMINI_API_KEY\` trong file \`BackEnd/.env\`.)*`;

    const updatedQuota = await consumeQuota();
    await saveHistoryTurn({
      tutorText: fallbackResponse,
      poweredByGemini: false,
    });

    return {
      tutorName: 'Gia sư SmartLearn AI',
      poweredByGemini: false,
      ...(updatedQuota ? { quota: updatedQuota } : {}),
      response: fallbackResponse,
    };
  }
}
