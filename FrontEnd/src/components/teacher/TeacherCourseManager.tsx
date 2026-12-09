'use client';

import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  PlusCircle,
  Trash2,
  Pencil,
  Clock,
  Layers,
  Sparkles,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { studyService } from '../../services/study.service';
import { Course, Lesson } from '../../types/study';

interface DraftQuestion {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

interface DraftFlashcard {
  term: string;
  definition: string;
  example: string;
}

export const TeacherCourseManager: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Create Course Modal
  const [isCreateCourseOpen, setIsCreateCourseOpen] = useState(false);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseSubject, setCourseSubject] = useState('Toán');
  const [courseGrade, setCourseGrade] = useState<number>(12);
  const [courseChapter, setCourseChapter] = useState('Chương 1: Kiến thức trọng tâm');
  const [courseDesc, setCourseDesc] = useState('');
  const [isSavingCourse, setIsSavingCourse] = useState(false);

  // Create/Edit Lesson Modal
  const [isLessonModalOpen, setIsLessonModalOpen] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonDuration, setLessonDuration] = useState(25);
  const [lessonVideoUrl, setLessonVideoUrl] = useState('');
  const [lessonTheory, setLessonTheory] = useState('');
  const [lessonSummaryText, setLessonSummaryText] = useState('');
  const [lessonFlashcards, setLessonFlashcards] = useState<DraftFlashcard[]>([]);
  const [lessonQuestions, setLessonQuestions] = useState<DraftQuestion[]>([]);
  const [isSavingLesson, setIsSavingLesson] = useState(false);

  const loadCourses = async (preserveSlug?: string) => {
    setIsLoading(true);
    try {
      const list = await studyService.getCourses();
      setCourses(list);
      const targetSlug = preserveSlug || selectedCourse?.slug || list[0]?.slug;
      const found = list.find((c) => c.slug === targetSlug) || list[0] || null;
      setSelectedCourse(found);
    } catch {
      //
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim()) return;
    setIsSavingCourse(true);
    setStatusMsg(null);
    try {
      const res = await studyService.createCourse({
        title: courseTitle.trim(),
        subject: courseSubject,
        grade: courseGrade,
        chapterTitle: courseChapter.trim() || undefined,
        description: courseDesc.trim() || undefined,
      });
      setIsCreateCourseOpen(false);
      setCourseTitle('');
      setCourseDesc('');
      setStatusMsg({ type: 'success', text: res.message });
      await loadCourses(res.course.slug);
    } catch {
      setStatusMsg({ type: 'error', text: 'Không thể tạo khoá học mới.' });
    } finally {
      setIsSavingCourse(false);
    }
  };

  const handleDeleteCourse = async (course: Course) => {
    if (!confirm(`Xoá khoá học "${course.title}" và toàn bộ bài giảng bên trong?`)) return;
    try {
      await studyService.deleteCourse(course.slug);
      setStatusMsg({ type: 'success', text: `Đã xoá khoá học "${course.title}"` });
      await loadCourses();
    } catch {
      setStatusMsg({ type: 'error', text: 'Xoá khoá học thất bại.' });
    }
  };

  const openAddLessonModal = () => {
    setEditingLessonId(null);
    setLessonTitle('');
    setLessonDuration(25);
    setLessonVideoUrl('');
    setLessonTheory('## 1. Trọng tâm kiến thức\nNhập nội dung bài giảng hỗ trợ Markdown & LaTeX ($...$) tại đây.');
    setLessonSummaryText('');
    setLessonFlashcards([{ term: '', definition: '', example: '' }]);
    setLessonQuestions([]);
    setIsLessonModalOpen(true);
  };

  const openEditLessonModal = async (lessonId: string, durationMinutes = 25) => {
    setStatusMsg(null);
    try {
      const detail = await studyService.getLessonById(lessonId);
      const l: Lesson = detail.lesson;
      setEditingLessonId(l.lessonId);
      setLessonTitle(l.title);
      setLessonDuration(durationMinutes);
      setLessonVideoUrl(l.videoUrl || '');
      setLessonTheory(l.theoryContent || '');
      setLessonSummaryText((l.summary || []).join('\n'));
      setLessonFlashcards(
        (l.flashcards || []).map((fc) => ({
          term: fc.term,
          definition: fc.definition,
          example: fc.example || '',
        })),
      );
      setLessonQuestions(
        (l.practiceQuestions || []).map((q) => ({
          question: q.question,
          options: [
            q.options[0] || '',
            q.options[1] || '',
            q.options[2] || '',
            q.options[3] || '',
          ],
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        })),
      );
      setIsLessonModalOpen(true);
    } catch {
      setStatusMsg({ type: 'error', text: 'Không thể tải chi tiết bài giảng để chỉnh sửa.' });
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !lessonTitle.trim() || !lessonTheory.trim()) return;

    setIsSavingLesson(true);
    setStatusMsg(null);
    try {
      const summary = lessonSummaryText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const flashcards = lessonFlashcards
        .filter((f) => f.term.trim() && f.definition.trim())
        .map((f) => ({
          term: f.term.trim(),
          definition: f.definition.trim(),
          example: f.example.trim(),
        }));

      const practiceQuestions = lessonQuestions
        .filter((q) => q.question.trim() && q.options.filter((o) => o.trim()).length >= 2)
        .map((q) => ({
          question: q.question.trim(),
          options: q.options.map((o) => o.trim() || 'Đáp án'),
          correctIndex: q.correctIndex,
          explanation: q.explanation.trim() || 'Xem lại phần lý thuyết bài học.',
        }));

      if (editingLessonId) {
        const res = await studyService.updateLesson(editingLessonId, {
          title: lessonTitle.trim(),
          durationMinutes: lessonDuration,
          videoUrl: lessonVideoUrl.trim(),
          theoryContent: lessonTheory,
          summary,
          flashcards,
          practiceQuestions,
        });
        setStatusMsg({ type: 'success', text: res.message });
      } else {
        const res = await studyService.createLesson({
          courseSlug: selectedCourse.slug,
          title: lessonTitle.trim(),
          durationMinutes: lessonDuration,
          videoUrl: lessonVideoUrl.trim(),
          theoryContent: lessonTheory,
          summary,
          flashcards,
          practiceQuestions,
        });
        setStatusMsg({ type: 'success', text: res.message });
      }

      setIsLessonModalOpen(false);
      await loadCourses(selectedCourse.slug);
    } catch {
      setStatusMsg({ type: 'error', text: 'Lưu bài giảng thất bại. Vui lòng kiểm tra dữ liệu!' });
    } finally {
      setIsSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (lessonId: string, title: string) => {
    if (!confirm(`Xoá bài giảng "${title}"?`)) return;
    try {
      const res = await studyService.deleteLesson(lessonId);
      setStatusMsg({ type: 'success', text: res.message });
      await loadCourses(selectedCourse?.slug);
    } catch {
      setStatusMsg({ type: 'error', text: 'Xoá bài giảng thất bại.' });
    }
  };

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Quản lý Khoá học &amp; Bài giảng Tự học
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Biên soạn lý thuyết Markdown + LaTeX, đính kèm video bài giảng, thẻ ghi nhớ và bài tập củng cố
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateCourseOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-md cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Tạo khoá học mới</span>
        </button>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2 ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border border-rose-200 text-rose-700'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {isLoading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
          <span>Đang tải danh sách khoá học...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Course List */}
          <div className="lg:col-span-4 bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-3 h-fit">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              <span>Khoá học ({courses.length})</span>
            </h2>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {courses.map((c) => {
                const isSelected = selectedCourse?.slug === c.slug;
                return (
                  <div
                    key={c.slug}
                    className={`p-3.5 rounded-2xl border transition-all flex items-start justify-between gap-2 ${
                      isSelected
                        ? 'bg-indigo-50 border-indigo-300 ring-2 ring-indigo-500/15'
                        : 'bg-slate-50/70 border-slate-200/70 hover:bg-slate-100/80'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCourse(c)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <p className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1">
                        {c.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Lớp {c.grade} • {c.subject} • {c.totalLessons} bài
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCourse(c)}
                      title="Xoá khoá học"
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Lessons inside selected course */}
          <div className="lg:col-span-8 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-5">
            {selectedCourse ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <span className="text-xs font-bold text-indigo-600">
                      Lớp {selectedCourse.grade} • {selectedCourse.subject}
                    </span>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      {selectedCourse.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={openAddLessonModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Thêm bài giảng</span>
                  </button>
                </div>

                {selectedCourse.chapters?.map((ch) => (
                  <div key={ch.chapterId} className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {ch.title}
                    </h3>

                    {ch.lessons?.length > 0 ? (
                      <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                        {ch.lessons.map((l) => (
                          <div
                            key={l.lessonId}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-slate-50/60"
                          >
                            <div className="space-y-1 min-w-0">
                              <h4 className="font-bold text-sm text-slate-900 truncate">
                                {l.title}
                              </h4>
                              <div className="flex items-center gap-3 text-xs text-slate-400">
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>{l.durationMinutes} phút</span>
                                </span>
                                <span>•</span>
                                <span className="font-mono text-[11px]">{l.lessonId}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditLessonModal(l.lessonId, l.durationMinutes)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Sửa</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLesson(l.lessonId, l.title)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Xoá</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-6 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                        Chưa có bài giảng nào trong chương này. Bấm &quot;Thêm bài giảng&quot; để bắt đầu!
                      </div>
                    )}
                  </div>
                ))}
              </>
            ) : (
              <div className="py-16 text-center text-xs text-slate-400">
                Chọn hoặc tạo khoá học để thêm bài giảng.
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL CREATE COURSE */}
      {isCreateCourseOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Tạo khoá học mới</h3>
              <button
                type="button"
                onClick={() => setIsCreateCourseOpen(false)}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCourse} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Tên khoá học</label>
                <input
                  type="text"
                  required
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  placeholder="VD: Toán 11 - Lượng Giác & Dãy Số"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Khối</label>
                  <select
                    value={courseGrade}
                    onChange={(e) => setCourseGrade(Number(e.target.value))}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm"
                  >
                    {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                      <option key={g} value={g}>
                        Lớp {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Môn học</label>
                  <select
                    value={courseSubject}
                    onChange={(e) => setCourseSubject(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm"
                  >
                    {['Toán', 'Vật lý', 'Hóa học', 'Sinh học', 'Tiếng Anh', 'Ngữ văn'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Tên chương đầu tiên</label>
                <input
                  type="text"
                  value={courseChapter}
                  onChange={(e) => setCourseChapter(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Mô tả</label>
                <textarea
                  rows={2}
                  value={courseDesc}
                  onChange={(e) => setCourseDesc(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={isSavingCourse}
                className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50"
              >
                {isSavingCourse ? 'Đang tạo...' : 'Tạo khoá học'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CREATE / EDIT LESSON */}
      {isLessonModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-3xl w-full shadow-2xl border border-slate-100 space-y-5 my-8 animate-scaleUp max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-base text-slate-900">
                  {editingLessonId ? 'Chỉnh sửa bài giảng' : 'Thêm bài giảng mới'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsLessonModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveLesson} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Tiêu đề bài học</label>
                  <input
                    type="text"
                    required
                    value={lessonTitle}
                    onChange={(e) => setLessonTitle(e.target.value)}
                    placeholder="VD: Bài 2: Cực trị của hàm số"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Thời lượng (phút)</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={lessonDuration}
                    onChange={(e) => setLessonDuration(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Link Video bài giảng (YouTube hoặc MP4, tuỳ chọn)
                </label>
                <input
                  type="url"
                  value={lessonVideoUrl}
                  onChange={(e) => setLessonVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Nội dung Lý thuyết (Hỗ trợ Markdown &amp; công thức LaTeX $...$)</span>
                </label>
                <textarea
                  rows={6}
                  required
                  value={lessonTheory}
                  onChange={(e) => setLessonTheory(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Tóm tắt điểm cốt lõi (mỗi dòng 1 ý)
                </label>
                <textarea
                  rows={3}
                  value={lessonSummaryText}
                  onChange={(e) => setLessonSummaryText(e.target.value)}
                  placeholder={"Ý 1...\nÝ 2..."}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs"
                />
              </div>

              {/* Flashcards builder */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Thẻ ghi nhớ Flashcards ({lessonFlashcards.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLessonFlashcards((prev) => [
                        ...prev,
                        { term: '', definition: '', example: '' },
                      ])
                    }
                    className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                  >
                    + Thêm thẻ
                  </button>
                </div>
                {lessonFlashcards.map((fc, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    <input
                      type="text"
                      placeholder="Thuật ngữ"
                      value={fc.term}
                      onChange={(e) => {
                        const copy = [...lessonFlashcards];
                        copy[idx].term = e.target.value;
                        setLessonFlashcards(copy);
                      }}
                      className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Định nghĩa"
                      value={fc.definition}
                      onChange={(e) => {
                        const copy = [...lessonFlashcards];
                        copy[idx].definition = e.target.value;
                        setLessonFlashcards(copy);
                      }}
                      className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="Ví dụ"
                        value={fc.example}
                        onChange={(e) => {
                          const copy = [...lessonFlashcards];
                          copy[idx].example = e.target.value;
                          setLessonFlashcards(copy);
                        }}
                        className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setLessonFlashcards((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-xs text-rose-600 px-1.5 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Practice Questions builder */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Câu hỏi củng cố ({lessonQuestions.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLessonQuestions((prev) => [
                        ...prev,
                        {
                          question: '',
                          options: ['', '', '', ''],
                          correctIndex: 0,
                          explanation: '',
                        },
                      ])
                    }
                    className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                  >
                    + Thêm câu hỏi
                  </button>
                </div>

                {lessonQuestions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-700">Câu {qIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setLessonQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                        }
                        className="text-xs text-rose-600 hover:underline cursor-pointer"
                      >
                        Xoá
                      </button>
                    </div>
                    <input
                      type="text"
                      placeholder="Nội dung câu hỏi..."
                      value={q.question}
                      onChange={(e) => {
                        const copy = [...lessonQuestions];
                        copy[qIdx].question = e.target.value;
                        setLessonQuestions(copy);
                      }}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-1.5">
                          <input
                            type="radio"
                            name={`lesson-q-${qIdx}`}
                            checked={q.correctIndex === optIdx}
                            onChange={() => {
                              const copy = [...lessonQuestions];
                              copy[qIdx].correctIndex = optIdx;
                              setLessonQuestions(copy);
                            }}
                          />
                          <input
                            type="text"
                            placeholder={`Đáp án ${String.fromCharCode(65 + optIdx)}`}
                            value={opt}
                            onChange={(e) => {
                              const copy = [...lessonQuestions];
                              copy[qIdx].options[optIdx] = e.target.value;
                              setLessonQuestions(copy);
                            }}
                            className="flex-1 px-2.5 py-1 bg-white border border-slate-200 rounded-xl text-xs"
                          />
                        </div>
                      ))}
                    </div>
                    <input
                      type="text"
                      placeholder="Giải thích..."
                      value={q.explanation}
                      onChange={(e) => {
                        const copy = [...lessonQuestions];
                        copy[qIdx].explanation = e.target.value;
                        setLessonQuestions(copy);
                      }}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={isSavingLesson}
                className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50"
              >
                {isSavingLesson
                  ? 'Đang lưu bài giảng...'
                  : editingLessonId
                  ? 'Cập nhật bài giảng'
                  : 'Xuất bản bài giảng'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
