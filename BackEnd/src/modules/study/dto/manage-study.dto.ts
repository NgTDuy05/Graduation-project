import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateCourseDto {
  @ApiProperty({ example: 'Toán 11 - Lượng Giác & Dãy Số' })
  @IsString()
  @IsNotEmpty({ message: 'Tên khoá học không được để trống' })
  title: string;

  @ApiProperty({ example: 'Toán' })
  @IsString()
  @IsNotEmpty({ message: 'Môn học không được để trống' })
  subject: string;

  @ApiProperty({ example: 11 })
  @IsInt()
  @Min(6)
  @Max(12)
  grade: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  thumbnail?: string;

  @ApiProperty({ example: 'Chương 1: Hàm số lượng giác', required: false })
  @IsOptional()
  @IsString()
  chapterTitle?: string;
}

export class LessonFlashcardInputDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  term: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  definition: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  example?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  difficulty?: string;
}

export class LessonQuestionInputDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  question: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(2)
  @IsString({ each: true })
  options: string[];

  @ApiProperty()
  @IsInt()
  @Min(0)
  correctIndex: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  explanation: string;
}

export class CreateLessonDto {
  @ApiProperty({ example: 'toan-12-giai-tich' })
  @IsString()
  @IsNotEmpty()
  courseSlug: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  chapterId?: string;

  @ApiProperty({ example: 'Bài 3: Giá trị lớn nhất, nhỏ nhất' })
  @IsString()
  @IsNotEmpty({ message: 'Tiêu đề bài học không được để trống' })
  title: string;

  @ApiProperty({ example: 25, required: false })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(180)
  durationMinutes?: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Nội dung lý thuyết không được để trống' })
  theoryContent: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  videoUrl?: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  summary?: string[];

  @ApiProperty({ type: [LessonFlashcardInputDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LessonFlashcardInputDto)
  flashcards?: LessonFlashcardInputDto[];

  @ApiProperty({ type: [LessonQuestionInputDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LessonQuestionInputDto)
  practiceQuestions?: LessonQuestionInputDto[];
}

export class UpdateLessonDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  title?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(180)
  durationMinutes?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  theoryContent?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  videoUrl?: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  summary?: string[];

  @ApiProperty({ type: [LessonFlashcardInputDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LessonFlashcardInputDto)
  flashcards?: LessonFlashcardInputDto[];

  @ApiProperty({ type: [LessonQuestionInputDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LessonQuestionInputDto)
  practiceQuestions?: LessonQuestionInputDto[];
}
