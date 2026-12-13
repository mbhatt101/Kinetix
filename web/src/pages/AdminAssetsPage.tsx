import React, { useEffect, useState } from 'react';
import { AlertTriangle, Download, Package, QrCode, Wrench } from 'lucide-react';
import { apiDownloadCsv, apiFetch } from '../api/client';
import { AssetAuditItem, AssetItem, ConsumableItem, EmployeeItem, OfficeLocation } from '../types';

type TabKey = 'equipment' | 'audit' | 'consumables';

export function AdminAssetsPage() {
  const [tab, setTab] = useState<TabKey>('equipment');
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [audits, setAudits] = useState<AssetAuditItem[]>([]);
  const [consumables, setConsumables] = useState<ConsumableItem[]>([]);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [offices, setOffices] = useState<OfficeLocation[]>([]);
  const [error, setError] = useState('');

  // Equipment filters & create form
  const [search, setSearch] = useState('');
  const [assetTag, setAssetTag] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AssetItem['category']>('LAPTOP');
  const [brandModel, setBrandModel] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [checkoutTarget, setCheckoutTarget] = useState<Record<string, string>>({});

  // Audit state
  const [scanCode, setScanCode] = useState('');
  const [foundAsset, setFoundAsset] = useState<AssetItem | null>(null);
  const [auditStatus, setAuditStatus] = useState<AssetAuditItem['auditStatus']>('VERIFIED');
  const [auditNotes, setAuditNotes] = useState('');

  // Consumable create state
  const [sku, setSku] = useState('');
  const [conName, setConName] = useState('');
  const [conCategory, setConCategory] = useState<ConsumableItem['category']>('CABLES');
  const [qty, setQty] = useState(10);
  const [minThreshold, setMinThreshold] = useState(5);
  const [unit, setUnit] = useState('pcs');

  const loadAll = async () => {
    const [assetRes, auditRes, conRes, empRes, offRes] = await Promise.all([
      apiFetch<{ assets: AssetItem[] }>(
        `/api/assets${search ? `?search=${encodeURIComponent(search)}` : ''}`
      ),
      apiFetch<{ audits: AssetAuditItem[] }>('/api/assets/audits'),
      apiFetch<{ items: ConsumableItem[]; lowStockCount: number }>('/api/assets/consumables'),
      apiFetch<{ employees: EmployeeItem[] }>('/api/employees'),
      apiFetch<{ offices: OfficeLocation[] }>('/api/offices'),
    ]);
    setAssets(assetRes.assets);
    setAudits(auditRes.audits);
    setConsumables(conRes.items);
    setLowStockCount(conRes.lowStockCount);
    setEmployees(empRes.employees.filter((e) => e.isActive));
    setOffices(offRes.offices);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/assets', {
        method: 'POST',
        body: JSON.stringify({
          assetTag,
          serialNumber,
          name,
          category,
          brandModel,
          officeId: officeId || null,
        }),
      });
      setAssetTag('');
      setSerialNumber('');
      setName('');
      setBrandModel('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register asset');
    }
  };

  const handleCheckout = async (id: string) => {
    const userId = checkoutTarget[id];
    if (!userId) {
      setError('Please select an employee to check out to.');
      return;
    }
    setError('');
    try {
      await apiFetch(`/api/assets/${id}/checkout`, {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    }
  };

  const handleReturn = async (id: string, nextStatus: 'AVAILABLE' | 'MAINTENANCE' = 'AVAILABLE') => {
    setError('');
    try {
      await apiFetch(`/api/assets/${id}/return`, {
        method: 'POST',
        body: JSON.stringify({
          condition: nextStatus === 'MAINTENANCE' ? 'DAMAGED' : 'GOOD',
          nextStatus,
        }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Return failed');
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFoundAsset(null);
    try {
      const res = await apiFetch<{ asset: AssetItem }>(
        `/api/assets/lookup/${encodeURIComponent(scanCode.trim())}`
      );
      setFoundAsset(res.asset);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Asset lookup failed');
    }
  };

  const handleAuditSubmit = async () => {
    if (!foundAsset) return;
    setError('');
    try {
      await apiFetch(`/api/assets/${foundAsset.id}/audit`, {
        method: 'POST',
        body: JSON.stringify({
          scannedCode: scanCode.trim(),
          auditStatus,
          notes: auditNotes || undefined,
        }),
      });
      setAuditNotes('');
      setFoundAsset(null);
      setScanCode('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audit failed');
    }
  };

  const handleCreateConsumable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/assets/consumables', {
        method: 'POST',
        body: JSON.stringify({
          sku,
          name: conName,
          category: conCategory,
          quantityOnHand: Number(qty),
          minThreshold: Number(minThreshold),
          unit,
        }),
      });
      setSku('');
      setConName('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add consumable');
    }
  };

  const handleAdjustStock = async (id: string, delta: number) => {
    setError('');
    try {
      await apiFetch(`/api/assets/consumables/${id}/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          delta,
          reason: delta > 0 ? 'Restocked inventory' : 'Issued from stock',
        }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock adjustment failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">IT & Office Asset Tracking</h1>
          <p className="text-sm text-slate-500">
            Equipment checkout/return workflows, serial/QR tag audits, and consumable alerts
          </p>
        </div>
        <button
          onClick={() => apiDownloadCsv('/api/assets/reports/csv', 'it-assets-inventory.csv')}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Export Inventory CSV
        </button>
      </div>

      {lowStockCount > 0 && (
        <div className="flex items-center justify-between p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div className="text-sm">
              <span className="font-semibold">{lowStockCount} consumable item(s)</span> are at or below
              minimum stock threshold.
            </div>
          </div>
          <button
            onClick={() => setTab('consumables')}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Review Alerts
          </button>
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        {[
          { key: 'equipment', label: 'Equipment & Checkout', icon: <Wrench className="w-4 h-4" /> },
          { key: 'audit', label: 'Serial / QR Audits', icon: <QrCode className="w-4 h-4" /> },
          {
            key: 'consumables',
            label: `Consumables${lowStockCount > 0 ? ` (${lowStockCount} Low)` : ''}`,
            icon: <Package className="w-4 h-4" />,
          },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as TabKey)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              tab === t.key
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 text-sm text-red-700">{error}</div>}

      {tab === 'equipment' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Register New Equipment</h2>
            <form onSubmit={handleCreateAsset} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input
                type="text"
                required
                placeholder="Asset Tag / QR (e.g. IT-LAP-010)"
                value={assetTag}
                onChange={(e) => setAssetTag(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Serial Number"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Asset Name (e.g. MacBook Pro 14)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AssetItem['category'])}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {['LAPTOP', 'MONITOR', 'PHONE', 'ACCESSORY', 'FURNITURE', 'OTHER'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Brand / Model"
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <select
                value={officeId}
                onChange={(e) => setOfficeId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">All / Unassigned Office</option>
                {offices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <div className="md:col-span-3">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
                >
                  Register Equipment
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="font-semibold text-slate-900">Inventory ({assets.length})</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Search tag, serial, name..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                />
                <button
                  onClick={loadAll}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-sm font-medium cursor-pointer"
                >
                  Search
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Tag / Serial</th>
                    <th className="px-4 py-3">Equipment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Assigned To</th>
                    <th className="px-4 py-3">Workflow Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assets.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-indigo-700">
                          {a.assetTag}
                        </div>
                        <div className="font-mono text-xs text-slate-500">{a.serialNumber}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{a.name}</div>
                        <div className="text-xs text-slate-500">
                          {a.category} · {a.condition}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            a.status === 'AVAILABLE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : a.status === 'CHECKED_OUT'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {a.assignedTo ? `${a.assignedTo.name} (${a.assignedTo.employeeCode})` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {a.status === 'AVAILABLE' && (
                          <div className="flex items-center gap-2">
                            <select
                              value={checkoutTarget[a.id] ?? ''}
                              onChange={(e) =>
                                setCheckoutTarget((prev) => ({ ...prev, [a.id]: e.target.value }))
                              }
                              className="px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                            >
                              <option value="">Select Employee...</option>
                              {employees.map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                  {emp.name}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => handleCheckout(a.id)}
                              className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                            >
                              Check Out
                            </button>
                          </div>
                        )}
                        {a.status === 'CHECKED_OUT' && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleReturn(a.id, 'AVAILABLE')}
                              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                            >
                              Return
                            </button>
                            <button
                              onClick={() => handleReturn(a.id, 'MAINTENANCE')}
                              className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium cursor-pointer"
                            >
                              Needs Repair
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Serial / QR Tag Lookup & Audit</h2>
            <form onSubmit={handleLookup} className="flex flex-wrap gap-3">
              <input
                type="text"
                required
                placeholder="Scan QR Asset Tag or enter Serial Number (e.g. IT-LAP-001)"
                value={scanCode}
                onChange={(e) => setScanCode(e.target.value)}
                className="flex-1 min-w-64 px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
              >
                Look Up Asset
              </button>
            </form>

            {foundAsset && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-900">{foundAsset.name}</div>
                    <div className="text-xs text-slate-500 font-mono">
                      Tag: {foundAsset.assetTag} · Serial: {foundAsset.serialNumber}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-semibold">
                    {foundAsset.status}
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  Expected Assignee:{' '}
                  <span className="font-semibold">
                    {foundAsset.assignedTo ? foundAsset.assignedTo.name : 'In Stock (Unassigned)'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <select
                    value={auditStatus}
                    onChange={(e) =>
                      setAuditStatus(e.target.value as AssetAuditItem['auditStatus'])
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="VERIFIED">VERIFIED (Present & Matches)</option>
                    <option value="MISSING">MISSING</option>
                    <option value="MISMATCH">MISMATCH (Wrong Holder/Location)</option>
                    <option value="DAMAGED">DAMAGED</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Audit notes..."
                    value={auditNotes}
                    onChange={(e) => setAuditNotes(e.target.value)}
                    className="flex-1 min-w-48 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <button
                    onClick={handleAuditSubmit}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
                  >
                    Record Audit
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 font-semibold text-slate-900">
              Recent Audits ({audits.length})
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Asset</th>
                  <th className="px-4 py-3">Scanned Code</th>
                  <th className="px-4 py-3">Result</th>
                  <th className="px-4 py-3">Auditor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audits.map((au) => (
                  <tr key={au.id}>
                    <td className="px-4 py-3 text-slate-600">
                      {new Date(au.auditedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{au.asset.name}</td>
                    <td className="px-4 py-3 font-mono text-xs">{au.scannedCode}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          au.auditStatus === 'VERIFIED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {au.auditStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{au.auditedBy.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'consumables' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Add Consumable Item</h2>
            <form onSubmit={handleCreateConsumable} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input
                type="text"
                required
                placeholder="SKU (e.g. CON-USBC-05)"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Item Name"
                value={conName}
                onChange={(e) => setConName(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <select
                value={conCategory}
                onChange={(e) => setConCategory(e.target.value as ConsumableItem['category'])}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {['CABLES', 'PERIPHERALS', 'STATIONERY', 'TONER', 'OTHER'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                placeholder="Initial Quantity"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="number"
                min={0}
                value={minThreshold}
                onChange={(e) => setMinThreshold(Number(e.target.value))}
                placeholder="Alert Threshold"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="text"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Unit (pcs, boxes)"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <div className="md:col-span-3">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
                >
                  Add Consumable
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">On Hand</th>
                  <th className="px-4 py-3">Min Threshold</th>
                  <th className="px-4 py-3">Alert</th>
                  <th className="px-4 py-3">Adjust Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {consumables.map((c) => (
                  <tr key={c.id} className={c.isLowStock ? 'bg-red-50/40' : undefined}>
                    <td className="px-4 py-3 font-mono text-xs">{c.sku}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.category}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {c.quantityOnHand} {c.unit}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {c.minThreshold} {c.unit}
                    </td>
                    <td className="px-4 py-3">
                      {c.isLowStock ? (
                        <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-xs font-semibold">
                          LOW STOCK
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-medium">
                          OK
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleAdjustStock(c.id, 1)}
                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                        >
                          +1 Restock
                        </button>
                        <button
                          onClick={() => handleAdjustStock(c.id, -1)}
                          className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                        >
                          -1 Issue
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
