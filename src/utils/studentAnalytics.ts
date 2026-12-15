import { SheetTabInfo } from '../services/googleSheets';
import {
  extractNumericGrades,
  extractStudentSubjectSummary,
  isDoneHwMark,
  isMissedHwMark,
  parseSheetLayout,
  StudentGradeEntry,
  StudentMarkCounts,
  summarizeMarks,
} from './gradebookParser';

export interface SubjectSummaryRecord {
  subject: string;
  sheetId?: number;
  quarterLabel: string;
  average: number | null;
  counts: StudentMarkCounts;
  entries: StudentGradeEntry[];
  teacherLine?: string;
}

export interface AttentionSubjectItem {
  subject: string;
  sheetId?: number;
  average: number | null;
  hwMissed: number;
  nearFiveThreshold: boolean; // [4.50, 4.65]
  nearFourThreshold: boolean; // [3.50, 3.65]
  reasons: string[];
  severity: 'high' | 'medium';
}

export function computeAttentionSubjects(
  records: SubjectSummaryRecord[]
): AttentionSubjectItem[] {
  const alerts: AttentionSubjectItem[] = [];

  for (const rec of records) {
    const rAvg =
      rec.average !== null ? Math.round(rec.average * 100) / 100 : null;
    const nearFourThreshold =
      rAvg !== null && rAvg >= 3.5 && rAvg <= 3.65;
    const nearFiveThreshold =
      rAvg !== null && rAvg >= 4.5 && rAvg <= 4.65;
    const hwMissed = rec.counts.hwMissed;

    if (!nearFourThreshold && !nearFiveThreshold && hwMissed <= 0) {
      continue;
    }

    const reasons: string[] = [];
    if (nearFourThreshold && rAvg !== null) {
      reasons.push(
        `Средний балл ${rAvg.toFixed(2)} — близко к порогу «4» (3.50–3.65)`
      );
    }
    if (nearFiveThreshold && rAvg !== null) {
      reasons.push(
        `Средний балл ${rAvg.toFixed(2)} — близко к порогу «5» (4.50–4.65)`
      );
    }
    if (hwMissed > 0) {
      reasons.push(
        hwMissed === 1
          ? 'Есть 1 невыполненное ДЗ («Х»)'
          : `Есть невыполненные ДЗ («Х»): ${hwMissed}`
      );
    }

    alerts.push({
      subject: rec.subject,
      sheetId: rec.sheetId,
      average: rec.average,
      hwMissed,
      nearFiveThreshold,
      nearFourThreshold,
      reasons,
      severity: nearFourThreshold || hwMissed >= 2 ? 'high' : 'medium',
    });
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'high' ? -1 : 1;
    if (b.hwMissed !== a.hwMissed) return b.hwMissed - a.hwMissed;
    return (a.average ?? 99) - (b.average ?? 99);
  });
}

export interface StudentAchievement {
  id: 'no-debts' | 'five-streak' | 'stability';
  title: string;
  stampText: string;
  description: string;
  earned: boolean;
  progressLabel: string;
  accentHex: string;
}

export function computeMaxFiveStreak(entries: StudentGradeEntry[]): number {
  let maxStreak = 0;
  let currentStreak = 0;

  for (const entry of entries) {
    if (entry.kind !== 'grade') continue;
    const nums = extractNumericGrades([entry.value]);
    for (const n of nums) {
      if (Math.round(n) >= 5) {
        currentStreak++;
        if (currentStreak > maxStreak) maxStreak = currentStreak;
      } else {
        currentStreak = 0;
      }
    }
  }

  return maxStreak;
}

export function computeStudentAchievements(
  records: SubjectSummaryRecord[]
): StudentAchievement[] {
  let totalHwDone = 0;
  let totalHwMissed = 0;
  let totalTwos = 0;
  let totalGrades = 0;
  let bestFiveStreak = 0;
  let streakSubject = '';
  const gradedAvgs: number[] = [];

  for (const rec of records) {
    totalHwDone += rec.counts.hwDone;
    totalHwMissed += rec.counts.hwMissed;
    totalTwos += rec.counts['2'];
    totalGrades +=
      rec.counts['5'] + rec.counts['4'] + rec.counts['3'] + rec.counts['2'];

    if (rec.average !== null) {
      gradedAvgs.push(rec.average);
    }

    const streak = computeMaxFiveStreak(rec.entries);
    if (streak > bestFiveStreak) {
      bestFiveStreak = streak;
      streakSubject = rec.subject;
    }
  }

  const overallAvg =
    gradedAvgs.length > 0
      ? gradedAvgs.reduce((a, b) => a + b, 0) / gradedAvgs.length
      : null;

  // 1. «Без долгов»
  const noDebtsEarned =
    totalHwMissed === 0 && (totalHwDone > 0 || totalGrades > 0);
  const noDebtsProgress =
    totalHwMissed === 0
      ? totalHwDone > 0
        ? `Выполнено ДЗ: ${totalHwDone} · Долгов: 0`
        : 'Нет пропусков ДЗ («Х»)'
      : `Осталось закрыть ДЗ («Х»): ${totalHwMissed}`;

  // 2. «Серия пятёрок» (3+ пятёрок подряд по любому предмету)
  const fiveStreakEarned = bestFiveStreak >= 3;
  const fiveStreakProgress =
    bestFiveStreak >= 3
      ? `Рекорд: ${bestFiveStreak} «5» подряд (${streakSubject})`
      : bestFiveStreak > 0
      ? `Сейчас подряд: ${bestFiveStreak} из 3 пятёрок`
      : 'Нужно 3 пятёрки подряд по предмету';

  // 3. «Стабильность» (минимум 3 предмета с оценками, 0 двоек, все предметы >= 3.80 или общий >= 4.00)
  const minSubjAvg =
    gradedAvgs.length > 0 ? Math.min(...gradedAvgs) : 0;
  const stabilityEarned =
    gradedAvgs.length >= 3 &&
    totalTwos === 0 &&
    overallAvg !== null &&
    overallAvg >= 4.0 &&
    minSubjAvg >= 3.8;
  const stabilityProgress =
    gradedAvgs.length < 3
      ? `Оценок пока по ${gradedAvgs.length} из 3 предметов`
      : totalTwos > 0
      ? `Есть двойки (${totalTwos}) — нужно исправить`
      : stabilityEarned
      ? `Все ${gradedAvgs.length} предм. ≥ 3.80 · Общий ${overallAvg?.toFixed(2)}`
      : `Мин. предмет ${minSubjAvg.toFixed(2)} (цель ≥ 3.80)`;

  return [
    {
      id: 'no-debts',
      title: 'Без долгов',
      stampText: 'ДЗ В ПОРЯДКЕ!',
      description: 'Все домашние задания сданы без единого «Х».',
      earned: noDebtsEarned,
      progressLabel: noDebtsProgress,
      accentHex: '#15803D',
    },
    {
      id: 'five-streak',
      title: 'Серия пятёрок',
      stampText: 'ОТЛИЧНАЯ СЕРИЯ!',
      description: 'Три и более «5» подряд по предмету.',
      earned: fiveStreakEarned,
      progressLabel: fiveStreakProgress,
      accentHex: '#B45309',
    },
    {
      id: 'stability',
      title: 'Стабильность',
      stampText: 'РОВНЫЙ ХОД!',
      description: 'От 3 предметов с оценками, без «2» и провалов (< 3.80).',
      earned: stabilityEarned,
      progressLabel: stabilityProgress,
      accentHex: '#1D4ED8',
    },
  ];
}

export interface ClassLeaderboardRow {
  name: string;
  avgGrade: number | null;
  gradesCount: number;
  fivesCount: number;
  foursCount: number;
  hwDone: number;
  hwMissed: number;
  hwTotal: number;
  hwCompletionPct: number | null;
  disciplineScore: number;
}

export function maskStudentName(
  fullName: string,
  rankIndex: number,
  isMe: boolean
): string {
  if (isMe) return `${fullName} (Вы)`;
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return `Ученик #${rankIndex + 1}`;
  if (parts.length === 1) {
    return `${parts[0].slice(0, 1)}. ••• (#${rankIndex + 1})`;
  }
  const surnameInitial = `${parts[0].slice(0, 1)}.`;
  const firstName = parts[1];
  return `${firstName} ${surnameInitial}`;
}

export function computeClassLeaderboard(
  subjectSheets: SheetTabInfo[],
  rowsBySheetId: Record<string, string[][]>,
  quarterLabelFilter?: string
): ClassLeaderboardRow[] {
  const agg = new Map<
    string,
    {
      displayName: string;
      gradeSum: number;
      gradesCount: number;
      fivesCount: number;
      foursCount: number;
      hwDone: number;
      hwMissed: number;
    }
  >();

  for (const sheet of subjectSheets) {
    const rows = rowsBySheetId[String(sheet.sheetId)];
    if (!rows || rows.length === 0) continue;

    const layout = parseSheetLayout(rows);
    if (layout.sections.length === 0) continue;

    let targetSection = layout.sections[0];
    if (layout.isSubjectQuarterSheet) {
      if (quarterLabelFilter) {
        const match = layout.sections.find(
          (s) => s.label.toLowerCase() === quarterLabelFilter.toLowerCase()
        );
        if (!match) continue;
        targetSection = match;
      } else {
        const latest = [...layout.sections].reverse().find((s) => s.hasGrades);
        targetSection = latest || layout.sections[0];
      }
    }

    const headerRow = rows[targetSection.headerRowIdx] || [];
    let nameColIndex = headerRow.findIndex((h) =>
      /фио|ученик|имя|фамилия|student|name/i.test(h || '')
    );
    if (nameColIndex === -1) {
      nameColIndex = headerRow[0]?.trim() === '№' ? 1 : 0;
    }

    let cutAtCol = headerRow.length;
    for (let c = nameColIndex + 1; c < rows[targetSection.headerRowIdx]?.length; c++) {
      const hVal = (headerRow[c] || '').trim();
      const dVal = (rows[targetSection.dateHeaderRowIdx ?? -1]?.[c] || '').trim();
      if (/фио\s*учащ/i.test(hVal) || /^уроки$/i.test(dVal)) {
        cutAtCol = Math.min(cutAtCol, c - 1);
        break;
      }
    }

    const maxR = Math.min(targetSection.endRowIdx, rows.length - 1);
    for (let r = targetSection.startRowIdx; r <= maxR; r++) {
      const row = rows[r] || [];
      const rawName = (row[nameColIndex] || '').trim();
      if (!rawName || /^(итого|средний|всего)/i.test(rawName)) continue;

      const normKey = rawName.toLowerCase();
      let stu = agg.get(normKey);
      if (!stu) {
        stu = {
          displayName: rawName,
          gradeSum: 0,
          gradesCount: 0,
          fivesCount: 0,
          foursCount: 0,
          hwDone: 0,
          hwMissed: 0,
        };
        agg.set(normKey, stu);
      }

      const rowLimit = Math.min(cutAtCol || row.length, row.length);
      for (let c = nameColIndex + 1; c < rowLimit; c++) {
        const val = (row[c] ?? '').trim();
        if (!val) continue;

        if (isDoneHwMark(val)) {
          stu.hwDone++;
        } else if (isMissedHwMark(val)) {
          stu.hwMissed++;
        }

        const nums = extractNumericGrades([val]);
        for (const n of nums) {
          stu.gradeSum += n;
          stu.gradesCount++;
          const rounded = Math.round(n);
          if (rounded >= 5) stu.fivesCount++;
          else if (rounded === 4) stu.foursCount++;
        }
      }
    }
  }

  const list: ClassLeaderboardRow[] = [];
  for (const stu of agg.values()) {
    const avgGrade =
      stu.gradesCount > 0 ? stu.gradeSum / stu.gradesCount : null;
    const hwTotal = stu.hwDone + stu.hwMissed;
    const hwCompletionPct =
      hwTotal > 0 ? Math.round((stu.hwDone / hwTotal) * 100) : null;

    // Combined score for "Общий рейтинг": weighted GPA (0..100 scale) + HW completion (0..100)
    const gpaScore = avgGrade !== null ? (avgGrade / 5) * 100 : 0;
    const hwScore = hwCompletionPct !== null ? hwCompletionPct : 50;
    const disciplineScore =
      avgGrade !== null || hwTotal > 0
        ? Math.round((gpaScore * 0.65 + hwScore * 0.35) * 10) / 10
        : 0;

    list.push({
      name: stu.displayName,
      avgGrade,
      gradesCount: stu.gradesCount,
      fivesCount: stu.fivesCount,
      foursCount: stu.foursCount,
      hwDone: stu.hwDone,
      hwMissed: stu.hwMissed,
      hwTotal,
      hwCompletionPct,
      disciplineScore,
    });
  }

  return list.sort((a, b) => {
    if (b.disciplineScore !== a.disciplineScore) {
      return b.disciplineScore - a.disciplineScore;
    }
    return (b.avgGrade ?? 0) - (a.avgGrade ?? 0);
  });
}

export function buildStudentSubjectRecords(
  subjectSheets: SheetTabInfo[],
  rowsBySheetId: Record<string, string[][]>,
  studentName: string,
  quarterLabelFilter?: string
): SubjectSummaryRecord[] {
  if (!studentName.trim()) return [];
  const records: SubjectSummaryRecord[] = [];

  for (const sheet of subjectSheets) {
    const rows = rowsBySheetId[String(sheet.sheetId)];
    if (!rows) continue;
    const summary = extractStudentSubjectSummary(
      rows,
      studentName,
      quarterLabelFilter
    );
    if (!summary) continue;

    records.push({
      subject: sheet.title,
      sheetId: sheet.sheetId,
      quarterLabel: summary.sectionLabel,
      average: summary.average,
      counts: summary.counts,
      entries: summary.entries,
      teacherLine: summary.teacherLine,
    });
  }

  return records;
}

export function summarizeStudentRecords(records: SubjectSummaryRecord[]): {
  overallAvg: number | null;
  counts: StudentMarkCounts;
  hwPct: number | null;
} {
  const counts: StudentMarkCounts = {
    '5': 0,
    '4': 0,
    '3': 0,
    '2': 0,
    hwDone: 0,
    hwMissed: 0,
    absent: 0,
  };
  let avgSum = 0;
  let gradedCount = 0;

  for (const r of records) {
    counts['5'] += r.counts['5'];
    counts['4'] += r.counts['4'];
    counts['3'] += r.counts['3'];
    counts['2'] += r.counts['2'];
    counts.hwDone += r.counts.hwDone;
    counts.hwMissed += r.counts.hwMissed;
    counts.absent += r.counts.absent;
    if (r.average !== null) {
      avgSum += r.average;
      gradedCount++;
    }
  }

  const hwTotal = counts.hwDone + counts.hwMissed;
  return {
    overallAvg: gradedCount > 0 ? avgSum / gradedCount : null,
    counts,
    hwPct: hwTotal > 0 ? Math.round((counts.hwDone / hwTotal) * 100) : null,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export interface ReportCardPayload {
  studentName: string;
  quarterLabel: string;
  records: SubjectSummaryRecord[];
  achievements: StudentAchievement[];
  generatedAt?: Date;
}

export function renderReportCardPng(payload: ReportCardPayload): string {
  const {
    studentName,
    quarterLabel,
    records,
    achievements,
    generatedAt = new Date(),
  } = payload;

  const totals = summarizeStudentRecords(records);
  const displayRecords = records.slice(0, 8);
  const rowsHeight = Math.max(displayRecords.length, 4) * 78;
  const width = 1200;
  const height = Math.max(1520, 860 + rowsHeight);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Warm cream poster background with sunny sky wash
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#FFFDF2');
  bgGrad.addColorStop(0.55, '#F4FAFF');
  bgGrad.addColorStop(1, '#FFF8DA');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle squared notebook grid across entire canvas
  ctx.strokeStyle = 'rgba(29, 78, 216, 0.065)';
  ctx.lineWidth = 1;
  const gridStep = 32;
  for (let gx = 0; gx <= width; gx += gridStep) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 0; gy <= height; gy += gridStep) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Notebook red vertical margin line on left
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.25)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(96, 0);
  ctx.lineTo(96, height);
  ctx.stroke();

  // 2. Poster Double Frame (Gold + Royal Blue + Navy)
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 44);
  ctx.fillStyle = '#FFE135';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#1D4ED8';
  ctx.stroke();

  drawRoundedRect(ctx, 52, 52, width - 104, height - 104, 34);
  ctx.fillStyle = 'rgba(255, 253, 245, 0.96)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#0E2954';
  ctx.stroke();

  // Red notebook margin inside card
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(112, 56);
  ctx.lineTo(112, height - 56);
  ctx.stroke();

  const dateText = generatedAt.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // 3. Header Banner
  drawRoundedRect(ctx, 90, 92, width - 180, 178, 28);
  const bannerGrad = ctx.createLinearGradient(90, 92, 90, 270);
  bannerGrad.addColorStop(0, '#BCE8FC');
  bannerGrad.addColorStop(1, '#E8F7FE');
  ctx.fillStyle = bannerGrad;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#1D4ED8';
  ctx.stroke();

  // Class 5M pill
  drawRoundedRect(ctx, 122, 118, 170, 42, 21);
  ctx.fillStyle = '#FFE135';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#0E2954';
  ctx.stroke();
  ctx.fillStyle = '#0E2954';
  ctx.font = '800 20px Nunito, Manrope, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('КЛАСС 5М', 207, 146);

  // Date pill on right
  ctx.textAlign = 'right';
  ctx.fillStyle = '#334E7B';
  ctx.font = '700 20px Manrope, sans-serif';
  ctx.fillText(`Отчёт от ${dateText}`, width - 122, 145);

  // Student Name & School Title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0E2954';
  ctx.font = '900 40px Nunito, Manrope, sans-serif';
  const safeName = studentName || 'Ученик 5М класса';
  ctx.fillText(
    safeName.length > 32 ? `${safeName.slice(0, 31)}…` : safeName,
    122,
    210
  );

  ctx.fillStyle = '#1D4ED8';
  ctx.font = '700 22px Manrope, sans-serif';
  ctx.fillText(
    `Онлайн-школа Atfal School · ${quarterLabel || 'Текущая четверть'}`,
    122,
    246
  );

  // 4. 4 Big KPI Summary Boxes
  const kpiY = 304;
  const kpiGap = 20;
  const kpiW = (width - 180 - kpiGap * 3) / 4;
  const kpiH = 148;

  const kpis = [
    {
      label: 'ОБЩИЙ СР. БАЛЛ',
      value: totals.overallAvg !== null ? totals.overallAvg.toFixed(2) : '—',
      sub: totals.overallAvg !== null && totals.overallAvg >= 4.5 ? 'Идёт на 5!' : 'Средняя оценка',
      bg: '#DCFCE7',
      border: '#2BB656',
      color: '#166534',
    },
    {
      label: 'ПЯТЁРОК («5»)',
      value: String(totals.counts['5']),
      sub: 'Отличных отметок',
      bg: '#FFF4C2',
      border: '#D97706',
      color: '#92400E',
    },
    {
      label: 'ЧЕТВЁРОК («4»)',
      value: String(totals.counts['4']),
      sub: 'Хороших отметок',
      bg: '#E0F2FE',
      border: '#0284C7',
      color: '#075985',
    },
    {
      label: 'ДИСЦИПЛИНА ДЗ',
      value: totals.hwPct !== null ? `${totals.hwPct}%` : `${totals.counts.hwDone}`,
      sub:
        totals.counts.hwMissed > 0
          ? `Долгов «Х»: ${totals.counts.hwMissed}`
          : 'Без долгов по ДЗ',
      bg: totals.counts.hwMissed > 0 ? '#FEF2F2' : '#ECFDF5',
      border: totals.counts.hwMissed > 0 ? '#EF4444' : '#10B981',
      color: totals.counts.hwMissed > 0 ? '#B91C1C' : '#047857',
    },
  ];

  kpis.forEach((kpi, idx) => {
    const kx = 90 + idx * (kpiW + kpiGap);
    drawRoundedRect(ctx, kx, kpiY, kpiW, kpiH, 24);
    ctx.fillStyle = kpi.bg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = kpi.border;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#334E7B';
    ctx.font = '800 15px Manrope, sans-serif';
    ctx.fillText(kpi.label, kx + 20, kpiY + 36);

    ctx.fillStyle = kpi.color;
    ctx.font = '900 46px "JetBrains Mono", monospace';
    ctx.fillText(kpi.value, kx + 20, kpiY + 95);

    ctx.fillStyle = '#475569';
    ctx.font = '600 16px Manrope, sans-serif';
    ctx.fillText(kpi.sub, kx + 20, kpiY + 128);
  });

  // 5. Subjects Table Header
  const tableY = 490;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0E2954';
  ctx.font = '900 28px Nunito, Manrope, sans-serif';
  ctx.fillText('Успеваемость по предметам класса 5М', 90, tableY);

  const listTop = tableY + 26;
  drawRoundedRect(ctx, 90, listTop, width - 180, 52, 16);
  ctx.fillStyle = '#0E2954';
  ctx.fill();

  ctx.fillStyle = '#FFE135';
  ctx.font = '800 18px Manrope, sans-serif';
  ctx.fillText('Предмет', 116, listTop + 33);
  ctx.textAlign = 'center';
  ctx.fillText('Пятёрок (5)', 590, listTop + 33);
  ctx.fillText('Четвёрок (4)', 760, listTop + 33);
  ctx.fillText('ДЗ (✅ / Х)', 920, listTop + 33);
  ctx.fillText('Ср. балл', 1055, listTop + 33);

  displayRecords.forEach((rec, idx) => {
    const ry = listTop + 62 + idx * 74;
    drawRoundedRect(ctx, 90, ry, width - 180, 64, 18);
    ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#F8FBFE';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#DCE8F5';
    ctx.stroke();

    // Subject name
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0E2954';
    ctx.font = '800 22px Nunito, Manrope, sans-serif';
    const subjTitle =
      rec.subject.length > 26 ? `${rec.subject.slice(0, 25)}…` : rec.subject;
    ctx.fillText(subjTitle, 116, ry + 40);

    // 5s
    ctx.textAlign = 'center';
    ctx.fillStyle = '#166534';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText(String(rec.counts['5']), 590, ry + 40);

    // 4s
    ctx.fillStyle = '#075985';
    ctx.fillText(String(rec.counts['4']), 760, ry + 40);

    // HW
    ctx.fillStyle = rec.counts.hwMissed > 0 ? '#B91C1C' : '#047857';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(
      `${rec.counts.hwDone} / ${rec.counts.hwMissed}`,
      920,
      ry + 40
    );

    // Avg pill
    const avg = rec.average;
    const avgPillX = 1005;
    const avgPillY = ry + 11;
    drawRoundedRect(ctx, avgPillX, avgPillY, 96, 42, 12);
    if (avg === null) {
      ctx.fillStyle = '#F1F5F9';
    } else if (avg >= 4.5) {
      ctx.fillStyle = '#DCFCE7';
    } else if (avg >= 3.5) {
      ctx.fillStyle = '#E0F2FE';
    } else {
      ctx.fillStyle = '#FEF3C7';
    }
    ctx.fill();

    ctx.fillStyle =
      avg === null
        ? '#64748B'
        : avg >= 4.5
        ? '#166534'
        : avg >= 3.5
        ? '#075985'
        : '#92400E';
    ctx.font = '900 22px "JetBrains Mono", monospace';
    ctx.fillText(avg !== null ? avg.toFixed(2) : '—', 1053, ry + 40);
  });

  // 6. Notebook Achievement Stamps Strip
  const achY = listTop + 66 + displayRecords.length * 74 + 28;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0E2954';
  ctx.font = '900 26px Nunito, Manrope, sans-serif';
  ctx.fillText('Достижения в тетради', 90, achY);

  const achW = (width - 180 - 32) / 3;
  achievements.slice(0, 3).forEach((ach, idx) => {
    const ax = 90 + idx * (achW + 16);
    const ay = achY + 20;
    drawRoundedRect(ctx, ax, ay, achW, 130, 20);
    ctx.fillStyle = ach.earned ? '#FFFDF5' : '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = ach.earned ? 3 : 2;
    ctx.setLineDash(ach.earned ? [] : [8, 6]);
    ctx.strokeStyle = ach.earned ? ach.accentHex : '#CBD5E1';
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = ach.earned ? ach.accentHex : '#94A3B8';
    ctx.font = '800 14px "JetBrains Mono", monospace';
    ctx.fillText(
      ach.earned ? `★ ${ach.stampText}` : 'В ПРОЦЕССЕ',
      ax + 18,
      ay + 34
    );

    ctx.fillStyle = ach.earned ? '#0E2954' : '#64748B';
    ctx.font = '900 22px Nunito, Manrope, sans-serif';
    ctx.fillText(ach.title, ax + 18, ay + 70);

    ctx.fillStyle = '#475569';
    ctx.font = '600 15px Manrope, sans-serif';
    const desc =
      ach.progressLabel.length > 34
        ? `${ach.progressLabel.slice(0, 33)}…`
        : ach.progressLabel;
    ctx.fillText(desc, ax + 18, ay + 104);
  });

  // 7. Bottom Dua Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#38761D';
  ctx.font = '800 24px serif';
  ctx.fillText('رَبِّ زِدْنِي عِلْمًا  ·  «Господи, прибавь мне знаний!»', width / 2, height - 92);

  return canvas.toDataURL('image/png');
}

export function getRawGradeCellCounts(rows: string[][], rowIdx: number, cols: number[]) {
  const row = rows[rowIdx] || [];
  return summarizeMarks(cols.map((c) => row[c] ?? ''));
}
