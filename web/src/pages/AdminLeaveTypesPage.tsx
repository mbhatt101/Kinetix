import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { LeaveTypeItem } from '../types';

export function AdminLeaveTypesPage() {
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [defaultAnnualDays, setDefaultAnnualDays] = useState(10);
  const [isPaid, setIsPaid] = useState(true);
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [allocateToExistingEmployees, setAllocateToExistingEmployees] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    const res = await apiFetch<{ leaveTypes: LeaveTypeItem[] }>(
      '/api/leave-types?includeInactive=true'
    );
    setLeaveTypes(res.leaveTypes);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/leave-types', {
        method: 'POST',
        body: JSON.stringify({
          code,
          name,
          defaultAnnualDays: Number(defaultAnnualDays),
          isPaid,
          requiresApproval,
          allocateToExistingEmployees,
        }),
      });
      setCode('');
      setName('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create leave type');
    }
  };

  const toggleActive = async (lt: LeaveTypeItem) => {
    await apiFetch(`/api/leave-types/${lt.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !lt.isActive }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Leave Types</h1>
        <p className="text-sm text-slate-500">Add and configure leave categories on the fly</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Add New Leave Type</h2>
        {error && <div className="mb-3 p-3 rounded-lg bg-red-50 text-sm text-red-700">{error}</div>}
        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            required
            placeholder="Code (e.g. WFH, PATERNITY)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Display Name (e.g. Work From Home)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="number"
            min={0}
            max={365}
            value={defaultAnnualDays}
            onChange={(e) => setDefaultAnnualDays(Number(e.target.value))}
            placeholder="Default Days/Year"
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={isPaid} onChange={(e) => setIsPaid(e.target.checked)} />
            Paid Leave
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={requiresApproval}
              onChange={(e) => setRequiresApproval(e.target.checked)}
            />
            Requires Manager Approval
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={allocateToExistingEmployees}
              onChange={(e) => setAllocateToExistingEmployees(e.target.checked)}
            />
            Allocate to active employees now
          </label>
          <div className="md:col-span-3">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
            >
              Add Leave Type
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Default Days</th>
              <th className="px-4 py-3">Paid</th>
              <th className="px-4 py-3">Approval</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {leaveTypes.map((lt) => (
              <tr key={lt.id}>
                <td className="px-4 py-3 font-mono text-xs">{lt.code}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{lt.name}</td>
                <td className="px-4 py-3">{lt.defaultAnnualDays}</td>
                <td className="px-4 py-3">{lt.isPaid ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3">{lt.requiresApproval ? 'Required' : 'Auto'}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      lt.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {lt.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => toggleActive(lt)}
                    className="text-xs text-indigo-600 hover:underline cursor-pointer"
                  >
                    {lt.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
