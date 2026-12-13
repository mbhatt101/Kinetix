import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { OfficeLocation } from '../types';

export function AdminOfficesPage() {
  const [offices, setOffices] = useState<OfficeLocation[]>([]);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('37.7749');
  const [longitude, setLongitude] = useState('-122.4194');
  const [radiusMeters, setRadiusMeters] = useState(150);
  const [error, setError] = useState('');

  const load = async () => {
    const res = await apiFetch<{ offices: OfficeLocation[] }>('/api/offices?includeInactive=true');
    setOffices(res.offices);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/offices', {
        method: 'POST',
        body: JSON.stringify({
          name,
          address,
          latitude: Number(latitude),
          longitude: Number(longitude),
          radiusMeters: Number(radiusMeters),
        }),
      });
      setName('');
      setAddress('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create office');
    }
  };

  const toggleActive = async (office: OfficeLocation) => {
    await apiFetch(`/api/offices/${office.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !office.isActive }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Office Geofences</h1>
        <p className="text-sm text-slate-500">Manage office coordinates and allowed check-in radii</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Add Office Location</h2>
        {error && <div className="mb-3 p-3 rounded-lg bg-red-50 text-sm text-red-700">{error}</div>}
        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <input
            type="text"
            required
            placeholder="Office Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="text"
            placeholder="Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="number"
            step="any"
            required
            placeholder="Latitude"
            value={latitude}
            onChange={(e) => setLatitude(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="number"
            step="any"
            required
            placeholder="Longitude"
            value={longitude}
            onChange={(e) => setLongitude(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="number"
            min={10}
            max={10000}
            required
            placeholder="Radius (m)"
            value={radiusMeters}
            onChange={(e) => setRadiusMeters(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <div className="md:col-span-5">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
            >
              Add Office
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Coordinates</th>
              <th className="px-4 py-3">Radius</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {offices.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900">{o.name}</div>
                  <div className="text-xs text-slate-500">{o.address}</div>
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  {o.latitude.toFixed(5)}, {o.longitude.toFixed(5)}
                </td>
                <td className="px-4 py-3">{o.radiusMeters} m</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      o.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {o.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => toggleActive(o)}
                    className="text-xs text-indigo-600 hover:underline cursor-pointer"
                  >
                    {o.isActive ? 'Disable' : 'Enable'}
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
