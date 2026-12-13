import { LeaveRequestItem } from '../../types';
import {
  getInitials,
  getLeaveTypeColor,
  getMonthGrid,
  layoutWeekSegments,
} from '../../utils/leaveCalendar';

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MAX_VISIBLE_LANES = 3;

interface MonthCalendarGridProps {
  year: number;
  monthIndex: number;
  leaves: LeaveRequestItem[];
  showEmployeeName: boolean;
  onSelectLeave: (leave: LeaveRequestItem) => void;
  onSelectDayOverflow: (isoDate: string, dayLeaves: LeaveRequestItem[]) => void;
}

export function MonthCalendarGrid({
  year,
  monthIndex,
  leaves,
  showEmployeeName,
  onSelectLeave,
  onSelectDayOverflow,
}: MonthCalendarGridProps) {
  const weeks = getMonthGrid(year, monthIndex);

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
        {WEEKDAY_HEADERS.map((day, idx) => (
          <div
            key={day}
            className={`px-2 py-2.5 text-center text-xs font-semibold uppercase tracking-wide ${
              idx >= 5 ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            {day}
          </div>
        ))}
      </div>

      <div className="divide-y divide-slate-200">
        {weeks.map((week) => {
          const weekKey = week[0].isoDate;
          const { visibleSegments, overflowByCol, maxVisibleLanesUsed } = layoutWeekSegments(
            week,
            leaves,
            MAX_VISIBLE_LANES
          );
          const hasAnyOverflow = overflowByCol.some((count) => count > 0);
          const lanesAreaMinHeight = Math.max(
            68,
            maxVisibleLanesUsed * 28 + (hasAnyOverflow ? 24 : 8)
          );

          return (
            <div key={weekKey} className="relative">
              {/* Background 7-column day cells */}
              <div className="grid grid-cols-7 divide-x divide-slate-200">
                {week.map((day, colIdx) => {
                  const overflowCount = overflowByCol[colIdx];
                  const dayLeaves = leaves.filter(
                    (l) => l.startDate <= day.isoDate && l.endDate >= day.isoDate
                  );

                  return (
                    <div
                      key={day.isoDate}
                      className={`min-h-[104px] p-1.5 flex flex-col justify-between ${
                        day.isWeekend ? 'bg-slate-50/80' : 'bg-white'
                      } ${!day.isCurrentMonth ? 'opacity-55' : ''}`}
                      style={{ minHeight: `${lanesAreaMinHeight + 34}px` }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 text-xs font-semibold rounded-full ${
                            day.isToday
                              ? 'bg-indigo-600 text-white ring-2 ring-indigo-200'
                              : day.isCurrentMonth
                              ? 'text-slate-800'
                              : 'text-slate-400'
                          }`}
                        >
                          {day.dayOfMonth}
                        </span>
                      </div>

                      {overflowCount > 0 && (
                        <button
                          type="button"
                          onClick={() => onSelectDayOverflow(day.isoDate, dayLeaves)}
                          className="mt-auto text-left px-1.5 py-0.5 rounded text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 cursor-pointer z-10"
                        >
                          +{overflowCount} more
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Spanning multi-day leave bars overlay */}
              <div className="absolute inset-x-0 top-8 px-0.5 pointer-events-none">
                {visibleSegments.map((seg) => {
                  const { leave, startCol, span, lane, isClippedStart, isClippedEnd } = seg;
                  const palette = getLeaveTypeColor(leave.leaveType.code);
                  const isPending = leave.status === 'PENDING';
                  const isRejectedOrCancelled =
                    leave.status === 'REJECTED' || leave.status === 'CANCELLED';
                  const employeeName = leave.user?.name ?? 'My Leave';
                  const isHalfDay = leave.daysCount % 1 !== 0;

                  const leftPct = (startCol / 7) * 100;
                  const widthPct = (span / 7) * 100;
                  const topPx = lane * 26;

                  return (
                    <button
                      key={`${leave.id}-${weekKey}`}
                      type="button"
                      onClick={() => onSelectLeave(leave)}
                      title={`${employeeName} · ${leave.leaveType.name} (${leave.status})`}
                      style={{
                        left: `calc(${leftPct}% + 2px)`,
                        width: `calc(${widthPct}% - 4px)`,
                        top: `${topPx}px`,
                        ...(isPending
                          ? {
                              backgroundImage:
                                'repeating-linear-gradient(-45deg, transparent, transparent 4px, rgba(15, 23, 42, 0.045) 4px, rgba(15, 23, 42, 0.045) 8px)',
                            }
                          : {}),
                      }}
                      className={`pointer-events-auto absolute h-6 px-1.5 flex items-center gap-1.5 text-[11px] font-medium border transition-shadow hover:shadow-sm cursor-pointer overflow-hidden ${
                        isClippedStart ? 'rounded-l-none border-l-0' : 'rounded-l-md'
                      } ${isClippedEnd ? 'rounded-r-none border-r-0' : 'rounded-r-md'} ${
                        isRejectedOrCancelled
                          ? 'bg-slate-100 border-slate-300 text-slate-500 opacity-70'
                          : isPending
                          ? `${palette.bg} ${palette.border} ${palette.text} border-dashed`
                          : `${palette.bg} ${palette.border} ${palette.text}`
                      }`}
                    >
                      {!isClippedStart && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isPending ? 'bg-amber-500' : palette.dot
                          }`}
                        />
                      )}

                      {showEmployeeName && leave.user && (
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-white/80 text-[9px] font-bold text-slate-700 shrink-0">
                          {getInitials(leave.user.name)}
                        </span>
                      )}

                      <span
                        className={`truncate ${
                          isRejectedOrCancelled ? 'line-through' : ''
                        }`}
                      >
                        {showEmployeeName ? employeeName : leave.leaveType.name}
                        {showEmployeeName ? ` · ${leave.leaveType.code}` : ''}
                        {isHalfDay ? ' (0.5d)' : ''}
                        {isPending ? ' · Pending' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
