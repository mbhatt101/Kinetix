import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarOff } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { EmployeeItem, LeaveRequestItem, LeaveTypeItem } from '../types';
import {
  CalendarHeader,
  CalendarViewMode,
} from '../components/leave-calendar/CalendarHeader';
import {
  CalendarFilters,
  DEFAULT_STATUS_FILTER,
  LeaveStatus,
} from '../components/leave-calendar/CalendarFilters';
import { MonthCalendarGrid } from '../components/leave-calendar/MonthCalendarGrid';
import { YearCalendarGrid } from '../components/leave-calendar/YearCalendarGrid';
import {
  DrawerState,
  LeaveDetailDrawer,
} from '../components/leave-calendar/LeaveDetailDrawer';
import { computePeriodKpis, toIsoDate } from '../utils/leaveCalendar';

export function LeaveCalendarPage() {
  const { user, hasPermission } = useAuth();
  const canApprove = hasPermission('canApproveLeaves');
  const canViewTeam =
    canApprove || hasPermission('canViewAllReports') || hasPermission('canManageEmployees');

  const now = new Date();
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());

  const [requests, setRequests] = useState<LeaveRequestItem[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);

  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [selectedLeaveTypeIds, setSelectedLeaveTypeIds] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] =
    useState<LeaveStatus[]>(DEFAULT_STATUS_FILTER);

  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { periodStart, periodEnd, fetchStart, fetchEnd } = useMemo(() => {
    if (viewMode === 'year') {
      const start = `${year}-01-01`;
      const end = `${year}-12-31`;
      return { periodStart: start, periodEnd: end, fetchStart: start, fetchEnd: end };
    }
    const lastDay = new Date(year, monthIndex + 1, 0).getDate();
    const start = toIsoDate(year, monthIndex, 1);
    const end = toIsoDate(year, monthIndex, lastDay);
    // Pad fetch range by 7 days on each side so month-edge week rows show adjacent days cleanly
    const padStartDate = new Date(year, monthIndex, 1 - 7);
    const padEndDate = new Date(year, monthIndex, lastDay + 7);
    return {
      periodStart: start,
      periodEnd: end,
      fetchStart: toIsoDate(
        padStartDate.getFullYear(),
        padStartDate.getMonth(),
        padStartDate.getDate()
      ),
      fetchEnd: toIsoDate(
        padEndDate.getFullYear(),
        padEndDate.getMonth(),
        padEndDate.getDate()
      ),
    };
  }, [viewMode, year, monthIndex]);

  const loadMetadata = useCallback(async () => {
    try {
      const [ltRes, empRes] = await Promise.all([
        apiFetch<{ leaveTypes: LeaveTypeItem[] }>('/api/leave-types'),
        canViewTeam
          ? apiFetch<{ employees: EmployeeItem[] }>('/api/employees')
          : Promise.resolve({ employees: [] as EmployeeItem[] }),
      ]);
      setLeaveTypes(ltRes.leaveTypes);
      if (canViewTeam) {
        const list = [...empRes.employees];
        if (user && !list.some((e) => e.id === user.id)) {
          list.unshift({
            id: user.id,
            employeeCode: user.employeeCode,
            name: user.name,
            email: user.email,
            department: user.department,
            roleId: user.roleId,
            managerId: user.managerId,
            isActive: true,
            role: { id: user.roleId, name: user.roleName },
            manager: null,
          });
        }
        setEmployees(list);
      }
    } catch {
      // Metadata errors will be surfaced if main calendar load fails
    }
  }, [canViewTeam, user]);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        startDate: fetchStart,
        endDate: fetchEnd,
      });
      const res = await apiFetch<{ requests: LeaveRequestItem[] }>(
        `/api/leaves/calendar?${params.toString()}`
      );
      setRequests(res.requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leave calendar');
    } finally {
      setLoading(false);
    }
  }, [fetchStart, fetchEnd]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const filteredLeaves = useMemo(() => {
    return requests.filter((req) => {
      if (selectedEmployeeIds.length > 0 && !selectedEmployeeIds.includes(req.userId)) {
        return false;
      }
      if (
        selectedLeaveTypeIds.length > 0 &&
        !selectedLeaveTypeIds.includes(req.leaveTypeId)
      ) {
        return false;
      }
      if (!selectedStatuses.includes(req.status)) {
        return false;
      }
      return true;
    });
  }, [requests, selectedEmployeeIds, selectedLeaveTypeIds, selectedStatuses]);

  const kpis = useMemo(
    () => computePeriodKpis(filteredLeaves, periodStart, periodEnd),
    [filteredLeaves, periodStart, periodEnd]
  );

  const handlePrev = () => {
    if (viewMode === 'year') {
      setYear((y) => y - 1);
    } else if (monthIndex === 0) {
      setMonthIndex(11);
      setYear((y) => y - 1);
    } else {
      setMonthIndex((m) => m - 1);
    }
  };

  const handleNext = () => {
    if (viewMode === 'year') {
      setYear((y) => y + 1);
    } else if (monthIndex === 11) {
      setMonthIndex(0);
      setYear((y) => y + 1);
    } else {
      setMonthIndex((m) => m + 1);
    }
  };

  const handleToday = () => {
    const today = new Date();
    setYear(today.getFullYear());
    setMonthIndex(today.getMonth());
  };

  const handleClearFilters = () => {
    setSelectedEmployeeIds([]);
    setSelectedLeaveTypeIds([]);
    setSelectedStatuses(DEFAULT_STATUS_FILTER);
  };

  const handleReview = async (
    id: string,
    decision: 'APPROVED' | 'REJECTED',
    reviewComment?: string
  ) => {
    await apiFetch(`/api/leaves/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, reviewComment }),
    });
    await loadCalendar();
  };

  const isSingleEmployee = !canViewTeam || selectedEmployeeIds.length === 1;
  const singleSelectedLeaveTypeId =
    selectedLeaveTypeIds.length === 1 ? selectedLeaveTypeIds[0] : undefined;

  return (
    <div className="space-y-5">
      <CalendarHeader
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        year={year}
        monthIndex={monthIndex}
        onYearChange={setYear}
        onMonthChange={setMonthIndex}
        onPrev={handlePrev}
        onNext={handleNext}
        onToday={handleToday}
        kpis={kpis}
        loading={loading}
      />

      <CalendarFilters
        canViewTeam={canViewTeam}
        currentUserId={user?.id ?? ''}
        employees={employees}
        selectedEmployeeIds={selectedEmployeeIds}
        onSelectedEmployeeIdsChange={setSelectedEmployeeIds}
        leaveTypes={leaveTypes}
        selectedLeaveTypeIds={selectedLeaveTypeIds}
        onSelectedLeaveTypeIdsChange={setSelectedLeaveTypeIds}
        selectedStatuses={selectedStatuses}
        onSelectedStatusesChange={setSelectedStatuses}
        onClearFilters={handleClearFilters}
      />

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadCalendar}
            className="px-3 py-1 rounded-md bg-red-100 hover:bg-red-200 text-xs font-semibold text-red-800 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3 animate-pulse">
          <div className="h-6 bg-slate-100 rounded w-1/3" />
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 35 }).map((_, i) => (
              <div key={i} className="h-20 bg-slate-100 rounded-lg" />
            ))}
          </div>
        </div>
      ) : (
        <>
          {filteredLeaves.length === 0 && (
            <div className="bg-white rounded-xl border border-slate-200 px-6 py-4 flex items-center gap-3 text-sm text-slate-600">
              <CalendarOff className="w-4 h-4 text-slate-400 shrink-0" />
              <span>No leave requests match the current period and filters.</span>
            </div>
          )}

          {viewMode === 'month' ? (
            <MonthCalendarGrid
              year={year}
              monthIndex={monthIndex}
              leaves={filteredLeaves}
              showEmployeeName={canViewTeam && selectedEmployeeIds.length !== 1}
              onSelectLeave={(leave) => setDrawer({ type: 'leave', leave })}
              onSelectDayOverflow={(isoDate, dayLeaves) =>
                setDrawer({ type: 'day', isoDate, leaves: dayLeaves })
              }
            />
          ) : (
            <YearCalendarGrid
              year={year}
              leaves={filteredLeaves}
              leaveTypes={leaveTypes}
              isSingleEmployee={isSingleEmployee}
              singleSelectedLeaveTypeId={singleSelectedLeaveTypeId}
              onSelectDay={(isoDate, dayLeaves) =>
                setDrawer({ type: 'day', isoDate, leaves: dayLeaves })
              }
              onSelectMonth={(mIdx) => {
                setMonthIndex(mIdx);
                setViewMode('month');
              }}
            />
          )}
        </>
      )}

      <LeaveDetailDrawer
        drawer={drawer}
        canApprove={canApprove}
        onClose={() => setDrawer(null)}
        onSelectLeave={(leave) => setDrawer({ type: 'leave', leave })}
        onReview={handleReview}
      />
    </div>
  );
}
