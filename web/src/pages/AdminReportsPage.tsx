import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiDownloadCsv, apiFetch } from '../api/client';
import { AttendanceRecord, EmployeeReportSummary } from '../types';

export function AdminReportsPage() {
  const [startDate, setStartDate] = useState(
    new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [department, setDepartment] = useState('');
  const [summary, setSummary] = useState<EmployeeReportSummary[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadReport = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ startDate, endDate });
      if (department) params.set('department', department);
      const res = await apiFetch<{
        summary: EmployeeReportSummary[];
        records: AttendanceRecord[];
      }>(`/api/reports/attendance?${params.toString()}`);
      setSummary(res.summary);
      setRecords(res.records);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, []);

  const handleExport = () => {
    const params = new URLSearchParams({ startDate, endDate });
    if (department) params.set('department', department);
    apiDownloadCsv(
      `/api/reports/attendance/csv?${params.toString()}`,
      `attendance-report-${startDate}-to-${endDate}.csv`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">HR Attendance Reports</h1>
          <p className="text-sm text-slate-500">Organization-wide attendance summary, leave totals & CSV export</p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">From</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">To</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Department</label>
            <input
              type="text"
              placeholder="All"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm w-36"
            />
          </div>
          <button
            onClick={loadReport}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
          >
            Apply
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 font-semibold text-slate-900">
          Employee Summary ({summary.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Present Days</th>
                <th className="px-4 py-3">Late</th>
                <th className="px-4 py-3">Total Hours</th>
                <th className="px-4 py-3">Approved Leave Days</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Generating report...
                  </td>
                </tr>
              ) : (
                summary.map((s) => (
                  <tr key={s.userId}>
                    <td className="px-4 py-3 font-mono text-xs">{s.employeeCode}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                    <td className="px-4 py-3">{s.department}</td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-600">{s.roleName}</td>
                    <td className="px-4 py-3">{s.presentDays}</td>
                    <td className="px-4 py-3">{s.lateCount}</td>
                    <td className="px-4 py-3">{s.totalHours} hrs</td>
                    <td className="px-4 py-3">{s.approvedLeaveDays}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 font-semibold text-slate-900">
          Detailed Logs ({records.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Office</th>
                <th className="px-4 py-3">Clock In</th>
                <th className="px-4 py-3">Clock Out</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">{r.date}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{r.user?.name}</td>
                  <td className="px-4 py-3">{r.office?.name}</td>
                  <td className="px-4 py-3">
                    {new Date(r.clockInAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="px-4 py-3">
                    {r.clockOutAt
                      ? new Date(r.clockOutAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Active'}
                  </td>
                  <td className="px-4 py-3">{r.status}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        r.verificationStatus === 'VERIFIED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.verificationStatus === 'FLAGGED'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {r.verificationStatus ?? 'UNVERIFIED'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
