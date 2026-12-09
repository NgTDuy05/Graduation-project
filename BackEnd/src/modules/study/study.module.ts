import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Course, CourseSchema } from './schemas/course.schema';
import { Lesson, LessonSchema } from './schemas/lesson.schema';
import { UserProgress, UserProgressSchema } from './schemas/user-progress.schema';
import { TutorMessage, TutorMessageSchema } from './schemas/tutor-message.schema';
import { UserStats } from '../users/entities/user-stats.entity';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { StudyService } from './study.service';
import { StudyController } from './study.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Course.name, schema: CourseSchema },
      { name: Lesson.name, schema: LessonSchema },
      { name: UserProgress.name, schema: UserProgressSchema },
      { name: TutorMessage.name, schema: TutorMessageSchema },
    ]),
    TypeOrmModule.forFeature([UserStats]),
    SubscriptionsModule,
  ],
  controllers: [StudyController],
  providers: [StudyService],
  exports: [StudyService],
})
export class StudyModule {}
