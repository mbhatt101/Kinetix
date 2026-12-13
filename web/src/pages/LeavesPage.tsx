import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { LeaveBalanceItem, LeaveRequestItem, LeaveTypeItem } from '../types';

export function LeavesPage() {
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [balances, setBalances] = useState<LeaveBalanceItem[]>([]);
  const [requests, setRequests] = useState<LeaveRequestItem[]>([]);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    const [ltRes, balRes, reqRes] = await Promise.all([
      apiFetch<{ leaveTypes: LeaveTypeItem[] }>('/api/leave-types'),
      apiFetch<{ balances: LeaveBalanceItem[] }>('/api/leaves/balances/me'),
      apiFetch<{ requests: LeaveRequestItem[] }>('/api/leaves/me'),
    ]);
    setLeaveTypes(ltRes.leaveTypes);
    if (!leaveTypeId && ltRes.leaveTypes.length > 0) {
      setLeaveTypeId(ltRes.leaveTypes[0].id);
    }
    setBalances(balRes.balances);
    setRequests(reqRes.requests);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await apiFetch('/api/leaves', {
        method: 'POST',
        body: JSON.stringify({ leaveTypeId, startDate, endDate, reason }),
      });
      setReason('');
      setSuccess('Leave request submitted.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit leave request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    await apiFetch(`/api/leaves/${id}/cancel`, { method: 'PATCH' });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Leaves</h1>
        <p className="text-sm text-slate-500">View your balances and submit leave requests</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {balances.map((b) => (
          <div key={b.leaveTypeId} className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-500 uppercase">{b.name}</div>
            <div className="mt-2 text-2xl font-bold text-indigo-700">
              {b.remainingDays}{' '}
              <span className="text-xs font-normal text-slate-500">
                / {b.allocatedDays} days left
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Apply for Leave</h2>
        {error && <div className="mb-3 p-3 rounded-lg bg-red-50 text-sm text-red-700">{error}</div>}
        {success && (
          <div className="mb-3 p-3 rounded-lg bg-emerald-50 text-sm text-emerald-700">{success}</div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Leave Type</label>
            <select
              value={leaveTypeId}
              onChange={(e) => setLeaveTypeId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {leaveTypes.map((lt) => (
                <option key={lt.id} value={lt.id}>
                  {lt.name} ({lt.code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Start Date</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker?.();
                } catch {
                  // Ignore if browser blocks showPicker outside user gesture
                }
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">End Date</label>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker?.();
                } catch {
                  // Ignore if browser blocks showPicker outside user gesture
                }
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm cursor-pointer"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1">Reason</label>
            <textarea
              rows={3}
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Brief reason for your leave..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm resize-y"
            />
          </div>
          <div className="md:col-span-4">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Leave Request'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 font-semibold text-slate-900">
          Request History
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{r.leaveType.name}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {r.startDate} → {r.endDate}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{r.daysCount}</td>
                  <td className="px-4 py-3 text-slate-600">{r.reason}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        r.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.status === 'REJECTED'
                          ? 'bg-red-100 text-red-800'
                          : r.status === 'CANCELLED'
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {r.status === 'PENDING' && (
                      <button
                        onClick={() => handleCancel(r.id)}
                        className="text-xs text-red-600 hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {requests.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    No leave requests yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
