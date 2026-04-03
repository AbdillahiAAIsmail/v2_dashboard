import { useState, useEffect } from 'react';
import { fetchInventory } from '../api';

export default function InventoryV1() {
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(new Set());

  const toggle = (item) => setExpanded((prev) => {
    const next = new Set(prev);
    next.has(item) ? next.delete(item) : next.add(item);
    return next;
  });

  useEffect(() => {
    fetchInventory().then((d) => { setInventory(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-gray-500 text-sm text-center py-12">Loading inventory...</div>;

  // Group by item
  const itemTotals = {};
  const breakdown = {};
  inventory.forEach((r) => {
    const loc = r.location_type === 'pump' ? r.pump_name : 'Yard';
    if (!itemTotals[r.item]) itemTotals[r.item] = 0;
    itemTotals[r.item] += r.qty;
    if (!breakdown[r.item]) breakdown[r.item] = {};
    breakdown[r.item][loc] = r.qty;
  });

  const grandTotal = Object.values(itemTotals).reduce((s, v) => s + v, 0);
  const locationOrder = ['A1', 'A2', 'A3', 'A4', 'S1', 'Yard'];

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 text-center">
          <p className="text-gray-500 text-[10px] uppercase tracking-wide">Total Items</p>
          <p className="text-2xl font-bold text-white mt-1">{grandTotal}</p>
        </div>
        <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 text-center">
          <p className="text-gray-500 text-[10px] uppercase tracking-wide">Item Types</p>
          <p className="text-2xl font-bold text-white mt-1">{Object.keys(itemTotals).length}</p>
        </div>
      </div>

      {/* Item cards */}
      <div className="space-y-2">
        {Object.entries(itemTotals).sort((a, b) => a[0].localeCompare(b[0])).map(([item, total]) => (
          <div key={item} className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl overflow-hidden">
            <button
              onClick={() => toggle(item)}
              className="w-full flex items-center justify-between p-4 cursor-pointer active:scale-[0.99] transition-transform"
            >
              <span className="text-sm text-white font-medium">{item}</span>
              <div className="flex items-center gap-3">
                <span className="text-lg font-bold text-white">{total}</span>
                <svg className={`w-4 h-4 text-gray-500 transition-transform ${expanded.has(item) ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </div>
            </button>
            {expanded.has(item) && (
              <div className="px-4 pb-4 border-t border-white/5 pt-3 space-y-2">
                {locationOrder.filter((loc) => breakdown[item]?.[loc] !== undefined).map((loc) => {
                  const qty = breakdown[item][loc];
                  const pct = total > 0 ? (qty / total) * 100 : 0;
                  return (
                    <div key={loc} className="flex items-center gap-3">
                      <span className="text-xs text-gray-400 w-12">{loc}</span>
                      <div className="flex-1 h-2.5 bg-white/5 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${loc === 'Yard' ? 'bg-amber-400' : 'bg-blue-400'}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs text-white font-medium w-8 text-right">{qty}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
