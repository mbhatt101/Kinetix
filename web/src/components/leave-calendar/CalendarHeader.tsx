import { CalendarDays, ChevronLeft, ChevronRight, Clock, Users } from 'lucide-react';
import { MONTH_NAMES, PeriodKpis } from '../../utils/leaveCalendar';

export type CalendarViewMode = 'month' | 'year';

interface CalendarHeaderProps {
  viewMode: CalendarViewMode;
  onViewModeChange: (mode: CalendarViewMode) => void;
  year: number;
  monthIndex: number;
  onYearChange: (year: number) => void;
  onMonthChange: (monthIndex: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  kpis: PeriodKpis;
  loading?: boolean;
}

export function CalendarHeader({
  viewMode,
  onViewModeChange,
  year,
  monthIndex,
  onYearChange,
  onMonthChange,
  onPrev,
  onNext,
  onToday,
  kpis,
  loading = false,
}: CalendarHeaderProps) {
  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 7 }, (_, i) => currentYear - 3 + i);

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Leave Management Calendar</h1>
          <p className="text-sm text-slate-500">
            Visualize approved, pending, and historical team leaves across Month and Year views
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200"
            role="group"
            aria-label="Calendar view mode"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('month')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'month'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Month View
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('year')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'year'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Year View
            </button>
          </div>

          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1">
            <button
              type="button"
              onClick={onPrev}
              aria-label={viewMode === 'month' ? 'Previous month' : 'Previous year'}
              className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToday}
              className="px-2.5 py-1 rounded-md text-xs font-semibold text-indigo-600 hover:bg-indigo-50 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label={viewMode === 'month' ? 'Next month' : 'Next year'}
              className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {viewMode === 'month' && (
            <select
              aria-label="Select month"
              value={monthIndex}
              onChange={(e) => onMonthChange(Number(e.target.value))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Select year"
            value={year}
            onChange={(e) => onYearChange(Number(e.target.value))}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">
              Total Leave Days ({viewMode === 'month' ? MONTH_NAMES[monthIndex] : year})
            </div>
            <div className="text-lg font-bold text-slate-900">
              {loading ? '—' : kpis.totalLeaveDays}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Pending Approvals</div>
            <div className="text-lg font-bold text-slate-900">
              {loading ? '—' : kpis.pendingCount}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">
              Employees on Leave Today ({kpis.employeesOnLeaveInPeriod} in period)
            </div>
            <div className="text-lg font-bold text-slate-900">
              {loading ? '—' : kpis.employeesOnLeaveToday}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
