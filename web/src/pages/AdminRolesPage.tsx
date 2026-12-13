import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { PermissionCatalogItem, PermissionKey, RoleItem } from '../types';

export function AdminRolesPage() {
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [catalog, setCatalog] = useState<PermissionCatalogItem[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<PermissionKey[]>(['canClockAttendance']);
  const [error, setError] = useState('');

  const load = async () => {
    const res = await apiFetch<{ roles: RoleItem[]; permissionsCatalog: PermissionCatalogItem[] }>(
      '/api/roles'
    );
    setRoles(res.roles);
    setCatalog(res.permissionsCatalog);
  };

  useEffect(() => {
    load();
  }, []);

  const togglePerm = (perm: PermissionKey) => {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/roles', {
        method: 'POST',
        body: JSON.stringify({ name, description, permissions: selectedPerms }),
      });
      setName('');
      setDescription('');
      setSelectedPerms(['canClockAttendance']);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create role');
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    try {
      await apiFetch(`/api/roles/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete role');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Roles & Permissions</h1>
        <p className="text-sm text-slate-500">Create custom roles on the fly and assign granular capabilities</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Create Custom Role</h2>
        {error && <div className="mb-3 p-3 rounded-lg bg-red-50 text-sm text-red-700">{error}</div>}
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              placeholder="Role Name (e.g. HR_COORDINATOR)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="text"
              placeholder="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <div className="text-xs font-semibold uppercase text-slate-500 mb-2">Permissions</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {catalog.map((p) => (
                <label
                  key={p.key}
                  className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedPerms.includes(p.key)}
                    onChange={() => togglePerm(p.key)}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="text-sm font-medium text-slate-800">{p.label}</div>
                    <div className="text-xs text-slate-500">{p.description}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
          >
            Create Role
          </button>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Users</th>
              <th className="px-4 py-3">Permissions</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {roles.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{r.name}</div>
                  <div className="text-xs text-slate-500">{r.description}</div>
                </td>
                <td className="px-4 py-3">{r.userCount}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {r.permissions.map((p) => (
                      <span
                        key={p}
                        className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-mono"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {!r.isSystem && r.userCount === 0 ? (
                    <button
                      onClick={() => handleDelete(r.id)}
                      className="text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">
                      {r.isSystem ? 'System' : 'In use'}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
