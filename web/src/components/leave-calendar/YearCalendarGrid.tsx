import { LeaveRequestItem, LeaveTypeItem } from '../../types';
import {
  buildDayLeaveMap,
  getLeaveTypeColor,
  getYearMonths,
} from '../../utils/leaveCalendar';

const MINI_WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

interface YearCalendarGridProps {
  year: number;
  leaves: LeaveRequestItem[];
  leaveTypes: LeaveTypeItem[];
  isSingleEmployee: boolean;
  singleSelectedLeaveTypeId?: string;
  onSelectDay: (isoDate: string, dayLeaves: LeaveRequestItem[]) => void;
  onSelectMonth: (monthIndex: number) => void;
}

export function YearCalendarGrid({
  year,
  leaves,
  leaveTypes,
  isSingleEmployee,
  singleSelectedLeaveTypeId,
  onSelectDay,
  onSelectMonth,
}: YearCalendarGridProps) {
  const months = getYearMonths(year);
  const dayLeaveMap = buildDayLeaveMap(leaves, `${year}-01-01`, `${year}-12-31`);

  const getHeatmapClass = (count: number) => {
    if (count === 0) return '';
    if (count === 1) return 'bg-indigo-100 text-indigo-900 font-semibold';
    if (count === 2) return 'bg-indigo-300 text-indigo-950 font-semibold';
    return 'bg-indigo-600 text-white font-bold';
  };

  return (
    <div className="space-y-4">
      {/* Compact Legend */}
      <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        {isSingleEmployee ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-700">Leave Types:</span>
            {leaveTypes.map((lt) => {
              const palette = getLeaveTypeColor(lt.code);
              return (
                <span key={lt.id} className="inline-flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-sm ${palette.dot}`} />
                  {lt.name}
                </span>
              );
            })}
            <span className="inline-flex items-center gap-1.5 ml-2 pl-2 border-l border-slate-200">
              <span className="w-2.5 h-2.5 rounded-sm border border-dashed border-amber-500 bg-amber-50" />
              Pending (dashed)
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-700">Team Availability Heatmap:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-100 border border-indigo-200" />
              1 on leave
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-300" />
              2 on leave
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-600" />
              3+ on leave
            </span>
          </div>
        )}
        <span className="text-slate-400">Click a month title to open Month View, or a date for details</span>
      </div>

      {/* 12-Month Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {months.map((m) => (
          <div
            key={m.monthIndex}
            className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col"
          >
            <button
              type="button"
              onClick={() => onSelectMonth(m.monthIndex)}
              className="text-left text-sm font-bold text-slate-900 hover:text-indigo-600 mb-2.5 cursor-pointer"
            >
              {m.label} {year}
            </button>

            <div className="grid grid-cols-7 gap-1 mb-1">
              {MINI_WEEKDAYS.map((wd, idx) => (
                <div
                  key={`${m.monthIndex}-${wd}-${idx}`}
                  className={`text-center text-[10px] font-semibold ${
                    idx >= 5 ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="space-y-1">
              {m.weeks.map((week) => (
                <div key={`${m.monthIndex}-${week[0].isoDate}`} className="grid grid-cols-7 gap-1">
                  {week.map((day) => {
                    if (!day.isCurrentMonth) {
                      return <div key={day.isoDate} className="h-7" />;
                    }

                    const dayLeaves = dayLeaveMap.get(day.isoDate) ?? [];
                    const count = dayLeaves.length;
                    const primaryLeave = dayLeaves[0];
                    const singlePalette = primaryLeave
                      ? getLeaveTypeColor(primaryLeave.leaveType.code)
                      : null;

                    const tooltipText =
                      count > 0
                        ? dayLeaves
                            .map(
                              (l) =>
                                `${l.user?.name ?? 'Employee'} (${l.leaveType.code} · ${l.status})`
                            )
                            .join('\n')
                        : day.isoDate;

                    let cellClass = day.isWeekend
                      ? 'bg-slate-50 text-slate-400 hover:bg-slate-100'
                      : 'text-slate-700 hover:bg-slate-100';

                    if (count > 0) {
                      if (isSingleEmployee && singlePalette) {
                        const isPending = primaryLeave.status === 'PENDING';
                        cellClass = `${singlePalette.bg} ${singlePalette.text} border ${
                          singlePalette.border
                        } ${isPending ? 'border-dashed' : ''} font-semibold`;
                      } else if (singleSelectedLeaveTypeId && singlePalette) {
                        cellClass = `${singlePalette.bg} ${singlePalette.text} font-semibold`;
                      } else {
                        cellClass = getHeatmapClass(count);
                      }
                    }

                    return (
                      <button
                        key={day.isoDate}
                        type="button"
                        title={tooltipText}
                        onClick={() =>
                          count > 0 ? onSelectDay(day.isoDate, dayLeaves) : onSelectMonth(m.monthIndex)
                        }
                        className={`relative h-7 rounded-md text-[11px] flex items-center justify-center transition-colors cursor-pointer ${cellClass} ${
                          day.isToday ? 'ring-2 ring-indigo-600 ring-offset-1' : ''
                        }`}
                      >
                        <span>{day.dayOfMonth}</span>
                        {count > 0 && !isSingleEmployee && singleSelectedLeaveTypeId && singlePalette && (
                          <span
                            className={`absolute bottom-0.5 w-1 h-1 rounded-full ${singlePalette.dot}`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
