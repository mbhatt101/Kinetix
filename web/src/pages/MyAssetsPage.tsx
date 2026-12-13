import { useEffect, useState } from 'react';
import { Laptop } from 'lucide-react';
import { apiFetch } from '../api/client';
import { AssetItem } from '../types';

export function MyAssetsPage() {
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ assets: AssetItem[] }>('/api/assets/me')
      .then((res) => setAssets(res.assets))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Assigned Equipment</h1>
        <p className="text-sm text-slate-500">IT & office hardware currently checked out to you</p>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Loading assigned assets...</div>
      ) : assets.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No IT or office assets are currently assigned to you.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {assets.map((a) => (
            <div key={a.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                    <Laptop className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">{a.name}</div>
                    <div className="text-xs text-slate-500">{a.brandModel || a.category}</div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-xs font-medium">
                  {a.assetTag}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                <div>Serial: <span className="font-mono">{a.serialNumber}</span></div>
                <div>Condition: <span className="font-medium">{a.condition}</span></div>
                <div>
                  Checked Out:{' '}
                  {a.checkedOutAt ? new Date(a.checkedOutAt).toLocaleDateString() : '—'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
