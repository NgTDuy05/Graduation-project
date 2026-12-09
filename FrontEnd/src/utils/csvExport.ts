import { AssignmentSubmission } from '../types/class';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const STATUS_LABELS: Record<string, string> = {
  DA_NOP: 'Đã nộp đúng hạn',
  QUA_HAN: 'Nộp muộn',
  CHUA_LAM: 'Chưa nộp',
  DANG_LAM: 'Đang làm',
};

export function exportAssignmentGradesCsv(
  assignmentTitle: string,
  submissions: AssignmentSubmission[],
): void {
  const headers = [
    'STT',
    'Họ và tên',
    'Mã học sinh',
    'Trạng thái',
    'Thời gian nộp',
    'Điểm số',
    'Nhận xét giáo viên',
  ];

  const rows = submissions.map((sub, idx) => [
    idx + 1,
    sub.student?.fullName || `Học sinh #${sub.studentId}`,
    sub.student?.studentCode || '',
    STATUS_LABELS[sub.status] || sub.status,
    sub.submittedAt ? new Date(sub.submittedAt).toLocaleString('vi-VN') : '',
    sub.score !== null && sub.score !== undefined ? sub.score : '',
    sub.feedback || '',
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = assignmentTitle
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 48);

  link.href = url;
  link.download = `${safeName || 'bang-diem'}-bang-diem.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
