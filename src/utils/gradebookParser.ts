export interface SheetSection {
  id: string;
  label: string;
  dateHeaderRowIdx: number | null;
  headerRowIdx: number;
  startRowIdx: number;
  endRowIdx: number; // inclusive
  hasGrades: boolean;
  isSummaryTable?: boolean;
}

export interface ParsedSheetLayout {
  metaLines: string[];
  sections: SheetSection[];
  isSubjectQuarterSheet: boolean;
}

export type FinalQuarterKey = 'q1' | 'q2' | 'q3' | 'q4' | 'year';

export interface FinalQuarterValues {
  q1: string;
  q2: string;
  q3: string;
  q4: string;
  year: string;
}

export interface FinalSubjectInfo {
  name: string;
  hasAnyGrade: boolean;
}

export interface FinalStudentRecord {
  name: string;
  rowIdx: number;
  bySubject: Record<string, FinalQuarterValues>;
}

export interface ParsedFinalGrades {
  metaLines: string[];
  subjects: FinalSubjectInfo[];
  gradedSubjects: FinalSubjectInfo[];
  quarterAvailability: Record<FinalQuarterKey, boolean>;
  students: FinalStudentRecord[];
}

export interface StudentMarkCounts {
  '5': number;
  '4': number;
  '3': number;
  '2': number;
  hwDone: number;
  hwMissed: number;
  absent: number;
}

export interface StudentGradeEntry {
  colIdx: number;
  label: string;
  dateLabel: string;
  subLabel: string;
  value: string;
  kind: 'grade' | 'hw' | 'absent' | 'other';
}

export interface TargetAdvice {
  status: 'excellent' | 'to-five' | 'to-four' | 'empty';
  message: string;
}

export const FINAL_QUARTER_META: Array<{
  key: FinalQuarterKey;
  label: string;
  shortLabel: string;
}> = [
  { key: 'q1', label: '1 четверть', shortLabel: '1ч' },
  { key: 'q2', label: '2 четверть', shortLabel: '2ч' },
  { key: 'q3', label: '3 четверть', shortLabel: '3ч' },
  { key: 'q4', label: '4 четверть', shortLabel: '4ч' },
  { key: 'year', label: 'Годовая', shortLabel: 'Год' },
];

const CLASS_5M_SUBJECT_ROOTS = [
  'русск',
  'литерат',
  'математ',
  'алгебр',
  'геометр',
  'английс',
  'англ',
  'географ',
  'биолог',
  'истор',
];

const CLASS_5M_EXCLUDED_ROOTS = [
  'араб',
  'коран',
  'информат',
  'таджвид',
  'ислам',
  'физкульт',
  'физра',
  'музык',
  'изо',
  'рисован',
  'труд',
  'технолог',
  'обж',
  'обществ',
  'физик',
  'хими',
];

export function isClass5MSubject(title: string): boolean {
  const norm = title.trim().toLowerCase();
  if (!norm) return false;
  if (CLASS_5M_EXCLUDED_ROOTS.some((ex) => norm.includes(ex))) {
    return false;
  }
  return CLASS_5M_SUBJECT_ROOTS.some((root) => norm.includes(root));
}

export function filterClass5MSubjects<T extends { title: string }>(
  sheets: T[]
): T[] {
  const nonMeta = sheets.filter(
    (s) => !/итогов/i.test(s.title) && !/шаблон|инструкц/i.test(s.title)
  );
  const matched = nonMeta.filter((s) => isClass5MSubject(s.title));
  return matched.length > 0
    ? matched
    : nonMeta.filter(
        (s) => !CLASS_5M_EXCLUDED_ROOTS.some((ex) => s.title.toLowerCase().includes(ex))
      );
}

export function colIndexToLetterShort(colIndex: number): string {
  let n = colIndex;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function extractNumericGrades(cells: string[]): number[] {
  const nums: number[] = [];
  for (const raw of cells) {
    const trimmed = raw.trim().replace(',', '.');
    if (!trimmed) continue;
    const slashParts = trimmed.split('/');
    if (slashParts.length > 1) {
      for (const part of slashParts) {
        const m = part.trim().match(/^([1-5](?:\.\d+)?)[+-]?$/);
        if (m) {
          const val = Number(m[1]);
          if (val >= 1 && val <= 5) nums.push(val);
        }
      }
      continue;
    }
    const match = trimmed.match(/^([1-5](?:\.\d+)?)[+-]?$/);
    if (match) {
      const val = Number(match[1]);
      if (val >= 1 && val <= 5) nums.push(val);
    }
  }
  return nums;
}

export function hasAbsenceMark(value: string): boolean {
  const v = value.trim().toUpperCase();
  if (!v || v === 'Н/А') return false;
  if (v === 'Н') return true;
  return v.split('/').some((part) => part.trim() === 'Н');
}

export function isDoneHwMark(raw: string): boolean {
  const v = raw.trim();
  if (!v) return false;
  return (
    v.includes('✅') ||
    v === '✓' ||
    v === '✔️' ||
    v.toUpperCase() === 'ДЗ+'
  );
}

export function isMissedHwMark(raw: string): boolean {
  const v = raw.trim();
  if (!v) return false;
  if (v.includes('❌')) return true;
  const upper = v.toUpperCase();
  if (upper === 'Х' || upper === 'X' || upper === 'ДЗ-') return true;
  return v
    .split('/')
    .some((part) => {
      const p = part.trim().toUpperCase();
      return p === 'Х' || p === 'X' || p.includes('❌');
    });
}

export function classifyCellKind(
  value: string
): 'grade' | 'hw' | 'absent' | 'other' {
  const raw = value.trim();
  if (!raw) return 'other';
  if (extractNumericGrades([raw]).length > 0) return 'grade';
  if (isDoneHwMark(raw) || isMissedHwMark(raw)) {
    return 'hw';
  }
  if (hasAbsenceMark(raw)) return 'absent';
  return 'other';
}

export function getGradeChipStyle(value: string): string {
  const raw = value.trim();
  const v = raw.toUpperCase();
  if (!v) return 'text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-slate-800';
  if (isDoneHwMark(raw)) {
    return 'bg-[#ECFDF5] text-[#047857] border border-[#6EE7B7] font-bold';
  }
  if (isMissedHwMark(raw)) {
    return 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] font-bold';
  }
  const nums = extractNumericGrades([raw]);
  if (nums.length > 0) {
    const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
    if (avg >= 4.5) {
      return 'bg-[#DCFCE7] text-[#166534] border border-[#86EFAC] font-bold';
    }
    if (avg >= 3.5) {
      return 'bg-[#E0F2FE] text-[#075985] border border-[#7DD3FC] font-bold';
    }
    if (avg >= 2.5) {
      return 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] font-bold';
    }
    return 'bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5] font-bold';
  }
  if (v === 'Н' || v === 'Н/А') {
    return 'bg-[#F3E8FF] text-[#6B21A8] border border-[#D8B4FE] font-bold';
  }
  if (v.includes('НЕ ОТВ') || v === '—' || v === '-') {
    return 'bg-[#F1F5F9] dark:bg-slate-800 text-[#64748B] dark:text-slate-400 border border-[#CBD5E1] dark:border-slate-700 font-medium';
  }
  return 'bg-[#F8FAFC] dark:bg-slate-800 text-[#112A56] dark:text-slate-100 border border-[#CBD5E1] dark:border-slate-700 font-semibold';
}

export function parseNumericAverage(cells: string[]): number | null {
  const nums = extractNumericGrades(cells);
  if (nums.length === 0) return null;
  const sum = nums.reduce((acc, n) => acc + n, 0);
  return sum / nums.length;
}

export function summarizeMarks(cells: string[]): StudentMarkCounts {
  const counts: StudentMarkCounts = {
    '5': 0,
    '4': 0,
    '3': 0,
    '2': 0,
    hwDone: 0,
    hwMissed: 0,
    absent: 0,
  };
  for (const raw of cells) {
    const val = raw.trim();
    if (!val) continue;
    if (isDoneHwMark(val)) {
      counts.hwDone++;
    } else if (isMissedHwMark(val)) {
      counts.hwMissed++;
    }
    if (hasAbsenceMark(val)) {
      counts.absent++;
    }
    const nums = extractNumericGrades([val]);
    for (const n of nums) {
      const rounded = Math.round(n);
      if (rounded >= 5) counts['5']++;
      else if (rounded === 4) counts['4']++;
      else if (rounded === 3) counts['3']++;
      else counts['2']++;
    }
  }
  return counts;
}

function pluralizeFives(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} пятёрка`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} пятёрки`;
  }
  return `${count} пятёрок`;
}

function pluralizeFours(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} четвёрка`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} четвёрки`;
  }
  return `${count} четвёрок`;
}

export function calculateTargetAdvice(cells: string[]): TargetAdvice {
  const nums = extractNumericGrades(cells);
  if (nums.length === 0) {
    return { status: 'empty', message: 'Оценок пока нет' };
  }
  const sum = nums.reduce((a, b) => a + b, 0);
  const n = nums.length;
  const avg = sum / n;

  if (avg >= 4.5) {
    return { status: 'excellent', message: 'Идёт на 5' };
  }
  if (avg >= 3.5) {
    // Solve (sum + 5*x) / (n + x) >= 4.5  =>  0.5*x >= 4.5*n - sum
    const neededFives = Math.max(1, Math.ceil((4.5 * n - sum) / 0.5));
    return {
      status: 'to-five',
      message: `До 5 (4.50): ${pluralizeFives(neededFives)}`,
    };
  }
  // Below 3.5 -> how many 4s or 5s to reach 3.50
  const neededFours = Math.max(1, Math.ceil((3.5 * n - sum) / 0.5));
  const neededFives = Math.max(1, Math.ceil((3.5 * n - sum) / 1.5));
  return {
    status: 'to-four',
    message: `До 4 (3.50): ${pluralizeFives(neededFives)} или ${pluralizeFours(neededFours)}`,
  };
}

export function detectGenericHeaderRow(rows: string[][]): number {
  if (rows.length === 0) return 0;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const row = rows[i] || [];
    if (row.some((c) => /фио|ученик|фамилия|student/i.test(c || ''))) {
      return i;
    }
  }
  for (let i = 0; i < Math.min(rows.length, 8); i++) {
    const nonEmpty = (rows[i] || []).filter((c) => c && c.trim().length > 0).length;
    if (nonEmpty >= 3) return i;
  }
  return 0;
}

export function parseSheetLayout(rows: string[][]): ParsedSheetLayout {
  if (rows.length === 0) {
    return { metaLines: [], sections: [], isSubjectQuarterSheet: false };
  }

  const quarterMarkers: Array<{ rowIdx: number; label: string }> = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || [];
    const firstNonEmpty = row.find((c) => c && c.trim().length > 0)?.trim() || '';
    const m = firstNonEmpty.match(/^([1-4]\s*четверть)/i);
    if (m) {
      quarterMarkers.push({ rowIdx: r, label: m[1].toLowerCase() });
    }
  }

  if (quarterMarkers.length > 0) {
    const metaLines: string[] = [];
    for (let r = 0; r < quarterMarkers[0].rowIdx; r++) {
      const cells = (rows[r] || []).map((c) => c.trim()).filter(Boolean);
      if (cells.length > 0) {
        const joined = cells.join(' · ');
        if (/преподавател|модератор|учитель|класс/i.test(joined)) {
          metaLines.push(joined);
        }
      }
    }

    const sections: SheetSection[] = [];
    for (let q = 0; q < quarterMarkers.length; q++) {
      const startMarker = quarterMarkers[q];
      const nextMarkerRow =
        q + 1 < quarterMarkers.length ? quarterMarkers[q + 1].rowIdx : rows.length;

      let headerIdx = -1;
      for (
        let r = startMarker.rowIdx + 1;
        r < Math.min(nextMarkerRow, startMarker.rowIdx + 8);
        r++
      ) {
        const row = rows[r] || [];
        if (row.some((c) => /фио|ученик|фамилия/i.test(c || ''))) {
          headerIdx = r;
          break;
        }
      }
      if (headerIdx === -1) {
        headerIdx = Math.min(startMarker.rowIdx + 1, nextMarkerRow - 1);
      }

      let dateHeaderRowIdx: number | null = null;
      if (headerIdx - 1 > startMarker.rowIdx) {
        const candidate = (rows[headerIdx - 1] || []).some(
          (c) => c && c.trim().length > 0
        );
        if (candidate) {
          dateHeaderRowIdx = headerIdx - 1;
        }
      }

      const startRowIdx = headerIdx + 1;
      const endRowIdx = nextMarkerRow - 1;

      let hasGrades = false;
      for (let r = startRowIdx; r <= endRowIdx; r++) {
        const row = rows[r] || [];
        if (row.slice(2, 37).some((c) => c && c.trim().length > 0)) {
          hasGrades = true;
          break;
        }
      }

      sections.push({
        id: `q-${q}-${startMarker.rowIdx}`,
        label: startMarker.label,
        dateHeaderRowIdx,
        headerRowIdx: headerIdx,
        startRowIdx,
        endRowIdx,
        hasGrades,
      });
    }

    return {
      metaLines,
      sections,
      isSubjectQuarterSheet: true,
    };
  }

  const fioHeaderRows: number[] = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || [];
    if (row.some((c) => /фио\s*учащ/i.test(c || ''))) {
      fioHeaderRows.push(r);
    }
  }

  if (fioHeaderRows.length > 1) {
    const metaLines: string[] = [];
    for (let r = 0; r < Math.max(0, fioHeaderRows[0] - 1); r++) {
      const cells = (rows[r] || []).map((c) => c.trim()).filter(Boolean);
      if (
        cells.length > 0 &&
        /класс|модератор|руководител/i.test(cells.join(' '))
      ) {
        metaLines.push(cells.join(' · '));
      }
    }

    const sections: SheetSection[] = fioHeaderRows.map((hIdx, i) => {
      const nextH =
        i + 1 < fioHeaderRows.length ? fioHeaderRows[i + 1] - 1 : rows.length;
      const dateHeaderRowIdx = hIdx > 0 ? hIdx - 1 : null;
      const groupNames =
        dateHeaderRowIdx !== null
          ? (rows[dateHeaderRowIdx] || [])
              .map((c) => c.trim())
              .filter(Boolean)
              .slice(0, 3)
          : [];
      const label =
        groupNames.length > 0
          ? `${groupNames.join(', ')}...`
          : `Блок ${i + 1}`;
      return {
        id: `summary-${i}-${hIdx}`,
        label,
        dateHeaderRowIdx,
        headerRowIdx: hIdx,
        startRowIdx: hIdx + 1,
        endRowIdx: nextH - 1,
        hasGrades: true,
        isSummaryTable: true,
      };
    });

    return {
      metaLines,
      sections,
      isSubjectQuarterSheet: false,
    };
  }

  const headerIdx = detectGenericHeaderRow(rows);
  const metaLines: string[] = [];
  for (let r = 0; r < Math.max(0, headerIdx - 1); r++) {
    const cells = (rows[r] || []).map((c) => c.trim()).filter(Boolean);
    if (cells.length > 0) metaLines.push(cells.join(' · '));
  }

  let dateHeaderRowIdx: number | null = null;
  if (headerIdx > 0) {
    const prevCells = (rows[headerIdx - 1] || []).filter(
      (c) => c && c.trim().length > 0
    );
    if (prevCells.length >= 2) {
      dateHeaderRowIdx = headerIdx - 1;
    }
  }

  const isSummary = (rows[headerIdx] || []).some((c) =>
    /^(1ч|2ч|3ч|4ч)$/i.test((c || '').trim())
  );

  return {
    metaLines,
    sections: [
      {
        id: 'main',
        label: 'Таблица',
        dateHeaderRowIdx,
        headerRowIdx: headerIdx,
        startRowIdx: headerIdx + 1,
        endRowIdx: rows.length - 1,
        hasGrades: true,
        isSummaryTable: isSummary,
      },
    ],
    isSubjectQuarterSheet: false,
  };
}

export function parseFinalGradesData(
  rows: string[][],
  sheetTitle: string
): ParsedFinalGrades | null {
  if (rows.length === 0) return null;

  const fioHeaderRows: number[] = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || [];
    if (row.some((c) => /фио\s*учащ/i.test(c || ''))) {
      fioHeaderRows.push(r);
    }
  }

  const isSummarySheet =
    /итогов/i.test(sheetTitle) ||
    (fioHeaderRows.length > 1 &&
      fioHeaderRows.some((r) =>
        (rows[r] || []).some((c) => /^(1ч|2ч|3ч|4ч)$/i.test((c || '').trim()))
      ));

  if (!isSummarySheet || fioHeaderRows.length === 0) return null;

  const metaLines: string[] = [];
  for (let r = 0; r < Math.max(0, fioHeaderRows[0] - 1); r++) {
    const cells = (rows[r] || []).map((c) => c.trim()).filter(Boolean);
    if (cells.length > 0 && /класс|модератор|руководител/i.test(cells.join(' '))) {
      metaLines.push(cells.join(' · '));
    }
  }

  const subjectOrder: string[] = [];
  const subjectHasGradeMap = new Map<string, boolean>();
  const studentMap = new Map<string, FinalStudentRecord>();
  const studentOrder: string[] = [];
  const quarterAvailability: Record<FinalQuarterKey, boolean> = {
    q1: false,
    q2: false,
    q3: false,
    q4: false,
    year: false,
  };

  for (let b = 0; b < fioHeaderRows.length; b++) {
    const hIdx = fioHeaderRows[b];
    const nextEnd =
      b + 1 < fioHeaderRows.length ? fioHeaderRows[b + 1] - 1 : rows.length;
    const headerRow = rows[hIdx] || [];
    const nameCol = headerRow.findIndex((c) => /фио|ученик|фамилия/i.test(c || ''));
    const actualNameCol = nameCol !== -1 ? nameCol : 2;
    const subjectRow = hIdx > 0 ? rows[hIdx - 1] || [] : [];

    const blockSubjects: Array<{ name: string; startCol: number; width: number }> = [];
    for (let c = actualNameCol + 1; c < subjectRow.length; c++) {
      const sName = (subjectRow[c] || '').trim();
      if (sName) {
        blockSubjects.push({ name: sName, startCol: c, width: 5 });
      }
    }
    for (let i = 0; i < blockSubjects.length; i++) {
      const nextStart =
        i + 1 < blockSubjects.length
          ? blockSubjects[i + 1].startCol
          : blockSubjects[i].startCol + 5;
      blockSubjects[i].width = Math.min(
        5,
        Math.max(1, nextStart - blockSubjects[i].startCol)
      );
      if (!subjectHasGradeMap.has(blockSubjects[i].name)) {
        subjectHasGradeMap.set(blockSubjects[i].name, false);
        subjectOrder.push(blockSubjects[i].name);
      }
    }

    for (let r = hIdx + 1; r < nextEnd; r++) {
      const row = rows[r] || [];
      const rawName = (row[actualNameCol] || '').trim();
      if (!rawName || /^(итого|средний|всего)/i.test(rawName)) continue;

      const normKey = rawName.toLowerCase();
      let record = studentMap.get(normKey);
      if (!record) {
        record = { name: rawName, rowIdx: r, bySubject: {} };
        studentMap.set(normKey, record);
        studentOrder.push(normKey);
      }

      for (const subj of blockSubjects) {
        const getVal = (offset: number) =>
          offset < subj.width ? (row[subj.startCol + offset] || '').trim() : '';
        const q1 = getVal(0);
        const q2 = getVal(1);
        const q3 = getVal(2);
        const q4 = getVal(3);
        const year = getVal(4);

        if (q1 || q2 || q3 || q4 || year) {
          subjectHasGradeMap.set(subj.name, true);
        }
        if (q1) quarterAvailability.q1 = true;
        if (q2) quarterAvailability.q2 = true;
        if (q3) quarterAvailability.q3 = true;
        if (q4) quarterAvailability.q4 = true;
        if (year) quarterAvailability.year = true;

        record.bySubject[subj.name] = { q1, q2, q3, q4, year };
      }
    }
  }

  const subjects: FinalSubjectInfo[] = subjectOrder.map((name) => ({
    name,
    hasAnyGrade: Boolean(subjectHasGradeMap.get(name)),
  }));
  const gradedSubjects = subjects.filter((s) => s.hasAnyGrade);

  return {
    metaLines,
    subjects,
    gradedSubjects: gradedSubjects.length > 0 ? gradedSubjects : subjects,
    quarterAvailability,
    students: studentOrder.map((k) => studentMap.get(k)!),
  };
}

export interface SheetSectionExtracted {
  sectionLabel: string;
  hasSectionGrades: boolean;
  teacherLine: string;
  entries: StudentGradeEntry[];
  counts: StudentMarkCounts;
  average: number | null;
  advice: TargetAdvice;
}

export function extractStudentSubjectSummary(
  rows: string[][],
  studentName: string,
  quarterLabelFilter?: string // e.g. '2 четверть' or undefined for latest open quarter
): SheetSectionExtracted | null {
  const layout = parseSheetLayout(rows);
  if (layout.sections.length === 0) return null;

  let targetSection = layout.sections[0];
  if (layout.isSubjectQuarterSheet) {
    if (quarterLabelFilter) {
      const exact = layout.sections.find(
        (s) => s.label.toLowerCase() === quarterLabelFilter.toLowerCase()
      );
      if (exact) {
        targetSection = exact;
      } else {
        return {
          sectionLabel: quarterLabelFilter,
          hasSectionGrades: false,
          teacherLine: layout.metaLines[0] || '',
          entries: [],
          counts: summarizeMarks([]),
          average: null,
          advice: { status: 'empty', message: 'Раздел не найден' },
        };
      }
    } else {
      const latest = [...layout.sections].reverse().find((s) => s.hasGrades);
      targetSection = latest || layout.sections[0];
    }
  }

  const maxR = Math.min(targetSection.endRowIdx, rows.length - 1);
  let rawMaxCol = 0;
  const fromRow =
    targetSection.dateHeaderRowIdx !== null
      ? targetSection.dateHeaderRowIdx
      : targetSection.headerRowIdx;
  for (let r = fromRow; r <= maxR; r++) {
    const len = (rows[r] || []).length;
    if (len > rawMaxCol) rawMaxCol = len;
  }
  rawMaxCol = Math.max(rawMaxCol, 4);

  const rawHeaderRow = Array.from(
    { length: rawMaxCol },
    (_, i) => rows[targetSection.headerRowIdx]?.[i] ?? ''
  );

  let nameColIndex = rawHeaderRow.findIndex((h) =>
    /фио|ученик|имя|фамилия|student|name/i.test(h)
  );
  if (nameColIndex === -1) {
    if (rawHeaderRow[0]?.trim() === '№' && rawMaxCol > 1) nameColIndex = 1;
    else nameColIndex = 0;
  }

  // Cut duplicate side-by-side template block
  let cutAtCol = rawMaxCol;
  for (let c = nameColIndex + 1; c < rawMaxCol; c++) {
    const hVal = (rawHeaderRow[c] || '').trim();
    const dVal = (rows[targetSection.dateHeaderRowIdx ?? -1]?.[c] || '').trim();
    if (/фио\s*учащ/i.test(hVal) || /^уроки$/i.test(dVal)) {
      cutAtCol = Math.min(cutAtCol, c - 1);
      break;
    }
  }

  const rawDateHeaderRow: string[] | null =
    targetSection.dateHeaderRowIdx !== null
      ? (() => {
          const raw = rows[targetSection.dateHeaderRowIdx] || [];
          const filled: string[] = [];
          let current = '';
          for (let c = 0; c < rawMaxCol; c++) {
            const cell = (raw[c] ?? '').trim();
            if (cell) {
              current = cell;
              filled.push(cell);
            } else if (c > nameColIndex && current) {
              filled.push(current);
            } else {
              filled.push('');
            }
          }
          return filled;
        })()
      : null;

  // Match student row
  let matchedRow: string[] | null = null;
  const targetNorm = studentName.trim().toLowerCase();
  for (let r = targetSection.startRowIdx; r <= maxR; r++) {
    const row = rows[r] || [];
    const cellName = (row[nameColIndex] || '').trim().toLowerCase();
    if (cellName && cellName === targetNorm) {
      matchedRow = row;
      break;
    }
  }

  if (!matchedRow) {
    return {
      sectionLabel: targetSection.label,
      hasSectionGrades: targetSection.hasGrades,
      teacherLine: layout.metaLines[0] || '',
      entries: [],
      counts: summarizeMarks([]),
      average: null,
      advice: { status: 'empty', message: 'Ученик не найден на листе' },
    };
  }

  const entries: StudentGradeEntry[] = [];
  const rawCells: string[] = [];

  for (let c = nameColIndex + 1; c < cutAtCol; c++) {
    const val = (matchedRow[c] ?? '').trim();
    if (!val) continue;
    rawCells.push(val);

    const dateStr = rawDateHeaderRow?.[c]?.trim() || '';
    const subStr = rawHeaderRow[c]?.trim() || '';
    const label =
      dateStr && subStr && dateStr !== subStr
        ? `${dateStr} · ${subStr}`
        : subStr || dateStr || colIndexToLetterShort(c);

    entries.push({
      colIdx: c,
      label,
      dateLabel: dateStr,
      subLabel: subStr,
      value: val,
      kind: classifyCellKind(val),
    });
  }

  return {
    sectionLabel: targetSection.label,
    hasSectionGrades: targetSection.hasGrades,
    teacherLine: layout.metaLines[0] || '',
    entries,
    counts: summarizeMarks(rawCells),
    average: parseNumericAverage(rawCells),
    advice: calculateTargetAdvice(rawCells),
  };
}
