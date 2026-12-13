import { LeaveRequestItem } from '../types';

export interface LeaveColorStyle {
  bg: string;
  border: string;
  text: string;
  dot: string;
  accentBar: string;
  hex: string;
}

const KNOWN_TYPE_PALETTES: Record<string, LeaveColorStyle> = {
  ANNUAL: {
    bg: 'bg-indigo-50',
    border: 'border-indigo-300',
    text: 'text-indigo-900',
    dot: 'bg-indigo-600',
    accentBar: 'bg-indigo-600',
    hex: '#4f46e5',
  },
  SICK: {
    bg: 'bg-rose-50',
    border: 'border-rose-300',
    text: 'text-rose-900',
    dot: 'bg-rose-600',
    accentBar: 'bg-rose-600',
    hex: '#e11d48',
  },
  CASUAL: {
    bg: 'bg-amber-50',
    border: 'border-amber-300',
    text: 'text-amber-900',
    dot: 'bg-amber-500',
    accentBar: 'bg-amber-500',
    hex: '#f59e0b',
  },
  WFH: {
    bg: 'bg-teal-50',
    border: 'border-teal-300',
    text: 'text-teal-900',
    dot: 'bg-teal-600',
    accentBar: 'bg-teal-600',
    hex: '#0d9488',
  },
  UNPAID: {
    bg: 'bg-slate-100',
    border: 'border-slate-300',
    text: 'text-slate-800',
    dot: 'bg-slate-500',
    accentBar: 'bg-slate-500',
    hex: '#64748b',
  },
  COMP_OFF: {
    bg: 'bg-violet-50',
    border: 'border-violet-300',
    text: 'text-violet-900',
    dot: 'bg-violet-600',
    accentBar: 'bg-violet-600',
    hex: '#7c3aed',
  },
};

const FALLBACK_PALETTES: LeaveColorStyle[] = [
  {
    bg: 'bg-sky-50',
    border: 'border-sky-300',
    text: 'text-sky-900',
    dot: 'bg-sky-600',
    accentBar: 'bg-sky-600',
    hex: '#0284c7',
  },
  {
    bg: 'bg-emerald-50',
    border: 'border-emerald-300',
    text: 'text-emerald-900',
    dot: 'bg-emerald-600',
    accentBar: 'bg-emerald-600',
    hex: '#059669',
  },
  {
    bg: 'bg-fuchsia-50',
    border: 'border-fuchsia-300',
    text: 'text-fuchsia-900',
    dot: 'bg-fuchsia-600',
    accentBar: 'bg-fuchsia-600',
    hex: '#c026d3',
  },
  {
    bg: 'bg-orange-50',
    border: 'border-orange-300',
    text: 'text-orange-900',
    dot: 'bg-orange-500',
    accentBar: 'bg-orange-500',
    hex: '#f97316',
  },
];

export function getLeaveTypeColor(code: string): LeaveColorStyle {
  const normalized = code.toUpperCase();
  if (KNOWN_TYPE_PALETTES[normalized]) {
    return KNOWN_TYPE_PALETTES[normalized];
  }
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length];
}

export function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysIso(iso: string, delta: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + delta);
  return toIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
}

export interface CalendarDayCell {
  isoDate: string;
  dayOfMonth: number;
  monthIndex: number;
  year: number;
  isCurrentMonth: boolean;
  isWeekend: boolean;
  isToday: boolean;
}

/**
 * Builds a Monday-first 7-column grid of weeks for the given year & 0-based monthIndex.
 */
export function getMonthGrid(year: number, monthIndex: number): CalendarDayCell[][] {
  const todayIso = getTodayIso();
  const firstOfMonth = new Date(year, monthIndex, 1);
  // Convert JS getDay() (0=Sun..6=Sat) to Monday-first index (0=Mon..6=Sun)
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const gridStart = new Date(year, monthIndex, 1 - startOffset);
  const weeks: CalendarDayCell[][] = [];

  for (let i = 0; i < totalCells; i += 7) {
    const week: CalendarDayCell[] = [];
    for (let col = 0; col < 7; col += 1) {
      const cellDate = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i + col
      );
      const cellIso = toIsoDate(
        cellDate.getFullYear(),
        cellDate.getMonth(),
        cellDate.getDate()
      );
      const jsDay = cellDate.getDay();
      week.push({
        isoDate: cellIso,
        dayOfMonth: cellDate.getDate(),
        monthIndex: cellDate.getMonth(),
        year: cellDate.getFullYear(),
        isCurrentMonth:
          cellDate.getFullYear() === year && cellDate.getMonth() === monthIndex,
        isWeekend: jsDay === 0 || jsDay === 6,
        isToday: cellIso === todayIso,
      });
    }
    weeks.push(week);
  }

  return weeks;
}

export interface YearMonthGrid {
  monthIndex: number;
  label: string;
  weeks: CalendarDayCell[][];
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function getYearMonths(year: number): YearMonthGrid[] {
  return MONTH_NAMES.map((label, monthIndex) => ({
    monthIndex,
    label,
    weeks: getMonthGrid(year, monthIndex),
  }));
}

export interface WeekLeaveSegment {
  leave: LeaveRequestItem;
  startCol: number; // 0..6
  span: number; // 1..7
  lane: number; // 0-based vertical lane
  isClippedStart: boolean;
  isClippedEnd: boolean;
}

export interface WeekLayoutResult {
  segments: WeekLeaveSegment[];
  visibleSegments: WeekLeaveSegment[];
  overflowByCol: number[];
  maxVisibleLanesUsed: number;
}

/**
 * Clips leaves to a 7-day week row, assigns non-overlapping vertical lanes,
 * and computes per-column overflow counts beyond maxVisibleLanes.
 */
export function layoutWeekSegments(
  weekDays: CalendarDayCell[],
  leaves: LeaveRequestItem[],
  maxVisibleLanes = 3
): WeekLayoutResult {
  const weekStart = weekDays[0].isoDate;
  const weekEnd = weekDays[6].isoDate;

  const overlapping = leaves
    .filter((l) => l.startDate <= weekEnd && l.endDate >= weekStart)
    .sort((a, b) => {
      if (a.startDate !== b.startDate) return a.startDate.localeCompare(b.startDate);
      if (a.endDate !== b.endDate) return b.endDate.localeCompare(a.endDate);
      return a.id.localeCompare(b.id);
    });

  const laneOccupiedEndCol: number[] = [];
  const segments: WeekLeaveSegment[] = [];

  for (const leave of overlapping) {
    const clippedStart = leave.startDate < weekStart ? weekStart : leave.startDate;
    const clippedEnd = leave.endDate > weekEnd ? weekEnd : leave.endDate;

    const startCol = weekDays.findIndex((d) => d.isoDate === clippedStart);
    const endCol = weekDays.findIndex((d) => d.isoDate === clippedEnd);
    if (startCol === -1 || endCol === -1 || endCol < startCol) continue;

    let lane = laneOccupiedEndCol.findIndex((lastEnd) => lastEnd < startCol);
    if (lane === -1) {
      lane = laneOccupiedEndCol.length;
      laneOccupiedEndCol.push(endCol);
    } else {
      laneOccupiedEndCol[lane] = endCol;
    }

    segments.push({
      leave,
      startCol,
      span: endCol - startCol + 1,
      lane,
      isClippedStart: leave.startDate < weekStart,
      isClippedEnd: leave.endDate > weekEnd,
    });
  }

  const visibleSegments = segments.filter((s) => s.lane < maxVisibleLanes);
  const overflowByCol = Array(7).fill(0);
  for (const seg of segments) {
    if (seg.lane >= maxVisibleLanes) {
      for (let c = seg.startCol; c < seg.startCol + seg.span; c += 1) {
        overflowByCol[c] += 1;
      }
    }
  }

  const maxVisibleLanesUsed = visibleSegments.reduce(
    (max, seg) => Math.max(max, seg.lane + 1),
    0
  );

  return {
    segments,
    visibleSegments,
    overflowByCol,
    maxVisibleLanesUsed,
  };
}

export function buildDayLeaveMap(
  leaves: LeaveRequestItem[],
  rangeStart: string,
  rangeEnd: string
): Map<string, LeaveRequestItem[]> {
  const map = new Map<string, LeaveRequestItem[]>();

  for (const leave of leaves) {
    if (leave.endDate < rangeStart || leave.startDate > rangeEnd) continue;
    const start = leave.startDate < rangeStart ? rangeStart : leave.startDate;
    const end = leave.endDate > rangeEnd ? rangeEnd : leave.endDate;

    let cursor = start;
    while (cursor <= end) {
      const existing = map.get(cursor);
      if (existing) {
        existing.push(leave);
      } else {
        map.set(cursor, [leave]);
      }
      cursor = addDaysIso(cursor, 1);
    }
  }

  return map;
}

export interface PeriodKpis {
  totalLeaveDays: number;
  pendingCount: number;
  employeesOnLeaveToday: number;
  employeesOnLeaveInPeriod: number;
}

export function computePeriodKpis(
  leaves: LeaveRequestItem[],
  periodStart: string,
  periodEnd: string
): PeriodKpis {
  const todayIso = getTodayIso();
  const inPeriod = leaves.filter(
    (l) => l.startDate <= periodEnd && l.endDate >= periodStart
  );

  let totalLeaveDays = 0;
  let pendingCount = 0;
  const employeesInPeriod = new Set<string>();
  const employeesToday = new Set<string>();

  for (const leave of inPeriod) {
    if (leave.status === 'PENDING') {
      pendingCount += 1;
    }
    if (leave.status === 'APPROVED' || leave.status === 'PENDING') {
      employeesInPeriod.add(leave.userId);
      if (leave.startDate <= todayIso && leave.endDate >= todayIso) {
        employeesToday.add(leave.userId);
      }

      // Count overlapping days inside [periodStart, periodEnd]
      const clippedStart = leave.startDate < periodStart ? periodStart : leave.startDate;
      const clippedEnd = leave.endDate > periodEnd ? periodEnd : leave.endDate;
      const startMs = parseIsoDate(clippedStart).getTime();
      const endMs = parseIsoDate(clippedEnd).getTime();
      const overlapDays = Math.floor((endMs - startMs) / 86400000) + 1;
      if (leave.daysCount % 1 !== 0 && leave.startDate === leave.endDate) {
        totalLeaveDays += leave.daysCount;
      } else {
        totalLeaveDays += Math.max(0, overlapDays);
      }
    }
  }

  return {
    totalLeaveDays,
    pendingCount,
    employeesOnLeaveToday: employeesToday.size,
    employeesOnLeaveInPeriod: employeesInPeriod.size,
  };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
