import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { EmployeeItem, RoleItem } from '../types';

export function AdminEmployeesPage() {
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [employeeCode, setEmployeeCode] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [roleId, setRoleId] = useState('');
  const [managerId, setManagerId] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const [empRes, roleRes] = await Promise.all([
      apiFetch<{ employees: EmployeeItem[] }>('/api/employees'),
      apiFetch<{ roles: RoleItem[] }>('/api/roles'),
    ]);
    setEmployees(empRes.employees);
    setRoles(roleRes.roles);
    if (!roleId && roleRes.roles.length > 0) {
      const defaultRole = roleRes.roles.find((r) => r.name === 'EMPLOYEE') ?? roleRes.roles[0];
      setRoleId(defaultRole.id);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/employees', {
        method: 'POST',
        body: JSON.stringify({
          employeeCode,
          name,
          email,
          department,
          roleId,
          managerId: managerId || null,
        }),
      });
      setEmployeeCode('');
      setName('');
      setEmail('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create employee');
    }
  };

  const toggleActive = async (emp: EmployeeItem) => {
    await apiFetch(`/api/employees/${emp.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !emp.isActive }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Employee Directory</h1>
        <p className="text-sm text-slate-500">Add employees, assign roles, and configure reporting managers</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Add New Employee</h2>
        {error && <div className="mb-3 p-3 rounded-lg bg-red-50 text-sm text-red-700">{error}</div>}
        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            required
            placeholder="Code (e.g. EMP-005)"
            value={employeeCode}
            onChange={(e) => setEmployeeCode(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Work Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <select
            value={roleId}
            onChange={(e) => setRoleId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                Role: {r.name}
              </option>
            ))}
          </select>
          <select
            value={managerId}
            onChange={(e) => setManagerId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="">No Manager</option>
            {employees.map((m) => (
              <option key={m.id} value={m.id}>
                Manager: {m.name}
              </option>
            ))}
          </select>
          <div className="md:col-span-3">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
            >
              Create Employee (Default Password: Password123!)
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
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Manager</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {employees.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-3 font-mono text-xs">{e.employeeCode}</td>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900">{e.name}</div>
                  <div className="text-xs text-slate-500">{e.email}</div>
                </td>
                <td className="px-4 py-3">{e.department}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs font-medium">
                    {e.role.name}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-600">{e.manager?.name ?? '—'}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      e.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {e.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => toggleActive(e)}
                    className="text-xs text-indigo-600 hover:underline cursor-pointer"
                  >
                    {e.isActive ? 'Deactivate' : 'Activate'}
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
