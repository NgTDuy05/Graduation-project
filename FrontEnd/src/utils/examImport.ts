export interface ImportedExamQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function normalizeCorrectIndex(raw: unknown, optionsCount: number): number {
  if (typeof raw === 'number' && Number.isInteger(raw)) {
    if (raw >= 0 && raw < optionsCount) return raw;
  }
  const str = String(raw ?? '').trim().toUpperCase();
  if (['A', 'B', 'C', 'D'].includes(str)) {
    const idx = str.charCodeAt(0) - 65;
    if (idx < optionsCount) return idx;
  }
  const num = Number(str);
  if (Number.isInteger(num) && num >= 0 && num < optionsCount) {
    return num;
  }
  return -1;
}

export function parseExamQuestionsInput(rawText: string): {
  title?: string;
  subject?: string;
  grade?: number;
  durationMinutes?: number;
  description?: string;
  questions: ImportedExamQuestion[];
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Vui lòng chọn tệp JSON/CSV hoặc dán nội dung cần import');
  }

  // 1. Try JSON first if starts with [ or {
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    const list: unknown[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.questions)
      ? parsed.questions
      : [];

    if (list.length === 0) {
      throw new Error('File JSON không chứa mảng câu hỏi hợp lệ');
    }

    const questions: ImportedExamQuestion[] = list.map((item: unknown, idx) => {
      const q = item as Record<string, unknown>;
      const questionText = String(q.question || '').trim();
      const options = Array.isArray(q.options)
        ? q.options.map((o) => String(o).trim()).filter(Boolean)
        : [];
      const correctIndex = normalizeCorrectIndex(q.correctIndex, options.length);
      const explanation = String(q.explanation || 'Xem lại kiến thức trọng tâm của chuyên đề.').trim();
      const diffRaw = String(q.difficulty || 'medium').toLowerCase();
      const difficulty: 'easy' | 'medium' | 'hard' =
        diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';

      if (!questionText || options.length < 2 || correctIndex < 0) {
        throw new Error(
          `Dòng/câu ${idx + 1} trong JSON thiếu nội dung, đáp án (<2 lựa chọn) hoặc correctIndex không hợp lệ`,
        );
      }

      return { question: questionText, options, correctIndex, explanation, difficulty };
    });

    return {
      title: !Array.isArray(parsed) && parsed.title ? String(parsed.title) : undefined,
      subject: !Array.isArray(parsed) && parsed.subject ? String(parsed.subject) : undefined,
      grade: !Array.isArray(parsed) && parsed.grade ? Number(parsed.grade) : undefined,
      durationMinutes:
        !Array.isArray(parsed) && parsed.durationMinutes
          ? Number(parsed.durationMinutes)
          : undefined,
      description:
        !Array.isArray(parsed) && parsed.description ? String(parsed.description) : undefined,
      questions,
    };
  }

  // 2. Parse CSV: question,optionA,optionB,optionC,optionD,correctIndex,explanation,difficulty
  const rows = parseCsvRows(trimmed);
  if (rows.length === 0) {
    throw new Error('Nội dung CSV trống');
  }

  const firstLower = rows[0][0]?.toLowerCase() || '';
  const dataRows =
    firstLower === 'question' || firstLower.includes('câu hỏi') ? rows.slice(1) : rows;

  if (dataRows.length === 0) {
    throw new Error('Không tìm thấy dòng câu hỏi nào sau dòng tiêu đề CSV');
  }

  const questions: ImportedExamQuestion[] = dataRows.map((cols, idx) => {
    const questionText = (cols[0] || '').trim();
    const options = [cols[1], cols[2], cols[3], cols[4]]
      .map((c) => (c || '').trim())
      .filter(Boolean);
    const correctIndex = normalizeCorrectIndex(cols[5], options.length);
    const explanation = (cols[6] || 'Xem lại kiến thức trọng tâm của chuyên đề.').trim();
    const diffRaw = (cols[7] || 'medium').trim().toLowerCase();
    const difficulty: 'easy' | 'medium' | 'hard' =
      diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';

    if (!questionText || options.length < 2 || correctIndex < 0) {
      throw new Error(
        `CSV dòng ${idx + 1}: cần đủ cột question, tối thiểu 2 option và correctIndex (0..3 hoặc A..D)`,
      );
    }

    return { question: questionText, options, correctIndex, explanation, difficulty };
  });

  return { questions };
}
