import { useState, useEffect } from 'react';
import { fetchInventory } from '../api';

export default function InventoryV2() {
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInventory().then((d) => { setInventory(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-gray-500 text-sm text-center py-12">Loading inventory...</div>;

  // Group by location
  const byLocation = {};
  inventory.forEach((r) => {
    const loc = r.location_type === 'pump' ? r.pump_name : 'Yard';
    if (!byLocation[loc]) byLocation[loc] = [];
    byLocation[loc].push({ item: r.item, qty: r.qty });
  });

  const locationOrder = ['A1', 'A2', 'A3', 'A4', 'S1', 'Yard'];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {locationOrder.filter((loc) => byLocation[loc]).map((loc) => {
          const items = byLocation[loc] || [];
          const locTotal = items.reduce((s, i) => s + i.qty, 0);
          const isYard = loc === 'Yard';

          return (
            <div key={loc} className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 hover:border-white/10 transition-all">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold text-white ${isYard ? 'bg-amber-500/20 border border-amber-500/20' : 'bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-white/10'}`}>
                    {isYard ? 'Y' : loc}
                  </span>
                  <div>
                    <p className="text-white font-medium text-sm">{isYard ? 'Yard' : `Pump ${loc}`}</p>
                    <p className="text-[10px] text-gray-500">{isYard ? 'Spare stock' : 'On pump'}</p>
                  </div>
                </div>
                <span className="text-lg font-bold text-white">{locTotal}</span>
              </div>
              <div className="space-y-2">
                {items.sort((a, b) => a.item.localeCompare(b.item)).map((i) => (
                  <div key={i.item} className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">{i.item}</span>
                    <span className={`text-sm font-medium ${i.qty === 0 ? 'text-gray-600' : 'text-white'}`}>{i.qty}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
