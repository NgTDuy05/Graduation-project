import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MongooseModule } from '@nestjs/mongoose';
import { UserStats } from '../users/entities/user-stats.entity';
import { User } from '../users/entities/user.entity';
import {
  UserProgress,
  UserProgressSchema,
} from '../study/schemas/user-progress.schema';
import {
  ExamAttempt,
  ExamAttemptSchema,
} from '../practice/schemas/exam-attempt.schema';
import { GamificationService } from './gamification.service';
import { GamificationController } from './gamification.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserStats, User]),
    MongooseModule.forFeature([
      { name: UserProgress.name, schema: UserProgressSchema },
      { name: ExamAttempt.name, schema: ExamAttemptSchema },
    ]),
  ],
  controllers: [GamificationController],
  providers: [GamificationService],
  exports: [GamificationService],
})
export class GamificationModule {}
