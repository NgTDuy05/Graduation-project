import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectModel } from '@nestjs/mongoose';
import { Repository } from 'typeorm';
import { Model } from 'mongoose';
import { UserStats } from '../users/entities/user-stats.entity';
import { User } from '../users/entities/user.entity';
import {
  UserProgress,
  UserProgressDocument,
} from '../study/schemas/user-progress.schema';
import {
  ExamAttempt,
  ExamAttemptDocument,
} from '../practice/schemas/exam-attempt.schema';
import { RedisCacheService } from '../../common/cache/redis-cache.service';
import { computeRankTier } from '../../common/utils/rank.util';

@Injectable()
export class GamificationService {
  constructor(
    @InjectRepository(UserStats)
    private readonly userStatsRepository: Repository<UserStats>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectModel(UserProgress.name)
    private readonly progressModel: Model<UserProgressDocument>,
    @InjectModel(ExamAttempt.name)
    private readonly attemptModel: Model<ExamAttemptDocument>,
    private readonly cacheService: RedisCacheService,
  ) {}

  /**
   * Lấy Bảng xếp hạng Top học sinh có điểm tia sét cao nhất
   */
  async getLeaderboard(limit = 10) {
    return this.cacheService.getOrSet(
      `gamification:leaderboard:${limit}`,
      60,
      async () => {
        const topStats = await this.userStatsRepository
          .createQueryBuilder('stats')
          .innerJoinAndSelect('stats.user', 'user')
          .where('user.role = :role', { role: 'HOC_SINH' })
          .orderBy('stats.lightningPoints', 'DESC')
          .addOrderBy('stats.streakDays', 'DESC')
          .take(limit)
          .getMany();

        return topStats.map((item, index) => ({
          rank: index + 1,
          userId: item.userId,
          fullName: item.user.fullName,
          username: item.user.username,
          avatarUrl: item.user.avatarUrl,
          studentCode: item.user.studentCode,
          streakDays: item.streakDays,
          lightningPoints: item.lightningPoints,
          rankTier: item.rankTier,
        }));
      },
    );
  }

  /**
   * Lấy danh sách nhiệm vụ hàng ngày của học sinh (tính tiến độ thật từ DB trong ngày)
   */
  async getDailyQuests(userId: number) {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [stats, todayProgressList, examsTodayCount] = await Promise.all([
      this.userStatsRepository.findOne({ where: { userId } }),
      this.progressModel
        .find({ userId, updatedAt: { $gte: startOfToday } })
        .lean()
        .exec(),
      this.attemptModel.countDocuments({
        userId,
        completedAt: { $gte: startOfToday },
      }),
    ]);

    const isCheckedInToday = stats?.lastActiveDate
      ? new Date(stats.lastActiveDate).toDateString() === new Date().toDateString()
      : false;

    const completedTheoryToday = todayProgressList.filter(
      (p) => p.completedTheory,
    ).length;

    const learnedFlashcardsToday = todayProgressList.reduce(
      (sum, p) => sum + (p.learnedFlashcardIds?.length || 0),
      0,
    );

    const quests = [
      {
        id: 'quest_checkin',
        title: 'Điểm danh chuyên cần hôm nay',
        description: 'Đăng nhập vào SmartLearn để duy trì ngọn lửa học tập',
        rewardPoints: 15,
        current: isCheckedInToday ? 1 : 0,
        target: 1,
        isCompleted: isCheckedInToday,
      },
      {
        id: 'quest_study_lesson',
        title: 'Hoàn thành lý thuyết 1 bài học',
        description: 'Đọc lý thuyết và nhấn "Đã hiểu lý thuyết" trong hôm nay',
        rewardPoints: 10,
        current: Math.min(completedTheoryToday, 1),
        target: 1,
        isCompleted: completedTheoryToday >= 1,
      },
      {
        id: 'quest_flashcard',
        title: 'Luyện 5 thẻ ghi nhớ',
        description: 'Củng cố định nghĩa và công thức với Flashcards hôm nay',
        rewardPoints: 15,
        current: Math.min(learnedFlashcardsToday, 5),
        target: 5,
        isCompleted: learnedFlashcardsToday >= 5,
      },
      {
        id: 'quest_exam',
        title: 'Hoàn thành 1 bài thi trắc nghiệm',
        description: 'Kiểm tra mức độ hiểu bài và tích lũy XP trong phòng thi',
        rewardPoints: 15,
        current: Math.min(examsTodayCount, 1),
        target: 1,
        isCompleted: examsTodayCount >= 1,
      },
    ];

    return {
      date: startOfToday.toISOString().split('T')[0],
      totalPointsReward: quests.reduce((sum, q) => sum + q.rewardPoints, 0),
      quests,
    };
  }

  /**
   * Điểm danh hàng ngày tăng chuỗi Streak và cộng điểm sét
   */
  async checkInToday(userId: number) {
    let stats = await this.userStatsRepository.findOne({
      where: { userId },
    });

    if (!stats) {
      stats = this.userStatsRepository.create({
        userId,
        streakDays: 0,
        lightningPoints: 0,
        rankTier: 'Đồng',
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let streakChanged = false;
    let pointsAdded = 0;

    if (!stats.lastActiveDate) {
      stats.streakDays = 1;
      stats.lightningPoints += 15;
      stats.lastActiveDate = today;
      streakChanged = true;
      pointsAdded = 15;
    } else {
      const lastActive = new Date(stats.lastActiveDate);
      lastActive.setHours(0, 0, 0, 0);

      const diffTime = today.getTime() - lastActive.getTime();
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 0) {
        // Đã điểm danh hôm nay rồi
        return {
          message: 'Bạn đã điểm danh học tập hôm nay rồi! Tiếp tục duy trì nhé!',
          alreadyCheckedIn: true,
          stats,
        };
      } else if (diffDays === 1) {
        // Học liên tiếp các ngày
        stats.streakDays += 1;
        stats.lightningPoints += 15;
        stats.lastActiveDate = today;
        streakChanged = true;
        pointsAdded = 15;
      } else {
        // Bị đứt chuỗi streak
        stats.streakDays = 1;
        stats.lightningPoints += 10;
        stats.lastActiveDate = today;
        streakChanged = true;
        pointsAdded = 10;
      }
    }

    // Cập nhật hạng học viên
    stats.rankTier = computeRankTier(stats.lightningPoints);

    await this.userStatsRepository.save(stats);
    await this.cacheService.delByPrefix('gamification:leaderboard:');

    return {
      message: `Điểm danh thành công! +${pointsAdded} Điểm tia sét ⚡`,
      alreadyCheckedIn: false,
      streakChanged,
      pointsAdded,
      stats,
    };
  }
}
