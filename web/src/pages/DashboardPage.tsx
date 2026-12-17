import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Calendar, CheckCircle2, AlertCircle, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AttendanceRecord, LeaveBalanceItem, LeaveRequestItem } from '../types';

export function DashboardPage() {
  const { user, hasPermission } = useAuth();
  const [todayRecords, setTodayRecords] = useState<AttendanceRecord[]>([]);
  const [balances, setBalances] = useState<LeaveBalanceItem[]>([]);
  const [pendingTeamCount, setPendingTeamCount] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [todayRes, balRes] = await Promise.all([
          apiFetch<{ records: AttendanceRecord[] }>('/api/attendance/today'),
          apiFetch<{ balances: LeaveBalanceItem[] }>('/api/leaves/balances/me'),
        ]);
        setTodayRecords(todayRes.records);
        setBalances(balRes.balances);

        if (hasPermission('canApproveLeaves')) {
          const teamRes = await apiFetch<{ requests: LeaveRequestItem[] }>(
            '/api/leaves/team?status=PENDING'
          );
          setPendingTeamCount(teamRes.requests.length);
        }
        if (hasPermission('canManageAssets')) {
          const conRes = await apiFetch<{ lowStockCount: number }>('/api/assets/consumables');
          setLowStockCount(conRes.lowStockCount);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [hasPermission]);

  const latestToday = todayRecords[0];
  const firstToday = todayRecords[todayRecords.length - 1];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Welcome back, {user?.name}</h1>
        <p className="text-sm text-slate-500 mt-1">
          {user?.employeeCode} · {user?.department} · Role: {user?.roleName}
        </p>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Loading dashboard...</div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Today&apos;s Attendance
                </span>
                <Clock className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="mt-3 text-lg font-semibold text-slate-900">
                {latestToday ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    {latestToday.clockOutAt ? 'Shift Completed' : 'Clocked In'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <AlertCircle className="w-4 h-4" />
                    Not Clocked In
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {latestToday && firstToday
                  ? `${latestToday.office?.name ?? (latestToday.workMode === 'WFH' ? 'Remote (WFH)' : 'Office')} · In at ${new Date(
                      firstToday.clockInAt
                    ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${
                      latestToday.clockOutAt
                        ? ` · Out at ${new Date(latestToday.clockOutAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : ''
                    }`
                  : 'Use the Kinetix mobile app at your office, or sign in on desktop from home for WFH.'}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Remaining Leave
                </span>
                <Calendar className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="mt-3 text-2xl font-bold text-slate-900">
                {balances.reduce((acc, b) => acc + b.remainingDays, 0)} days
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Across {balances.length} active leave type(s)
              </p>
            </div>

            {hasPermission('canApproveLeaves') && (
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Pending Approvals
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-amber-600" />
                </div>
                <div className="mt-3 text-2xl font-bold text-slate-900">{pendingTeamCount}</div>
                <p className="text-xs text-slate-500 mt-1">Team leave requests awaiting review</p>
              </div>
            )}

            {hasPermission('canManageAssets') && (
              <Link
                to="/admin/assets"
                className="bg-white rounded-xl border border-slate-200 p-5 hover:border-indigo-300 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Consumable Alerts
                  </span>
                  <AlertTriangle
                    className={`w-4 h-4 ${lowStockCount > 0 ? 'text-red-600' : 'text-emerald-600'}`}
                  />
                </div>
                <div className="mt-3 text-2xl font-bold text-slate-900">{lowStockCount}</div>
                <p className="text-xs text-slate-500 mt-1">
                  {lowStockCount > 0 ? 'Items below minimum threshold' : 'All stock levels healthy'}
                </p>
              </Link>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Your Leave Balances</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {balances.map((b) => (
                <div key={b.leaveTypeId} className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-900">{b.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-mono">
                      {b.code}
                    </span>
                  </div>
                  <div className="mt-2 text-xl font-bold text-indigo-700">
                    {b.remainingDays}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      / {b.allocatedDays} days left
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
