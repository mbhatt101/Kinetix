import { useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../api/client';
import { AttendanceRecord } from '../types';

export function AttendanceVerificationPage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const query = filterStatus ? `?verificationStatus=${filterStatus}` : '';
      const res = await apiFetch<{ records: AttendanceRecord[] }>(`/api/attendance/team${query}`);
      setRecords(res.records);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load team attendance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filterStatus]);

  const handleVerify = async (id: string, status: 'VERIFIED' | 'FLAGGED' | 'UNVERIFIED') => {
    setError('');
    try {
      await apiFetch(`/api/attendance/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          verificationNote: notes[id] || undefined,
        }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Attendance Verification</h1>
          <p className="text-sm text-slate-500">
            Second-step verification: confirm or flag employee attendance records
          </p>
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
        >
          <option value="">All Statuses</option>
          <option value="UNVERIFIED">Unverified</option>
          <option value="VERIFIED">Verified</option>
          <option value="FLAGGED">Flagged</option>
        </select>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 text-sm text-red-700">{error}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Date & Office</th>
                <th className="px-4 py-3">Times</th>
                <th className="px-4 py-3">GPS Distance</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3">Note</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading records...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No attendance records found.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{r.user?.name}</div>
                      <div className="text-xs text-slate-500">
                        {r.user?.employeeCode} · {r.user?.department}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{r.date}</div>
                      <div className="text-xs text-slate-500">
                        {r.office?.name ?? (r.workMode === 'WFH' ? 'Remote (WFH)' : '—')}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {new Date(r.clockInAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      →{' '}
                      {r.clockOutAt
                        ? new Date(r.clockOutAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Active'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-slate-700">{Math.round(r.clockInDistanceMeters)} m</span>
                      {r.isMocked && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-xs font-semibold">
                          MOCKED GPS
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                          r.verificationStatus === 'VERIFIED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.verificationStatus === 'FLAGGED'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {r.verificationStatus === 'VERIFIED' && <ShieldCheck className="w-3.5 h-3.5" />}
                        {r.verificationStatus === 'FLAGGED' && <ShieldAlert className="w-3.5 h-3.5" />}
                        {r.verificationStatus ?? 'UNVERIFIED'}
                      </span>
                      {r.verifiedBy && (
                        <div className="text-xs text-slate-500 mt-0.5">By {r.verifiedBy.name}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        placeholder={r.verificationNote || 'Optional note...'}
                        value={notes[r.id] ?? ''}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                        className="px-2 py-1 rounded border border-slate-300 text-xs w-36"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handleVerify(r.id, 'VERIFIED')}
                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => handleVerify(r.id, 'FLAGGED')}
                          className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-xs font-medium cursor-pointer"
                        >
                          Flag
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
