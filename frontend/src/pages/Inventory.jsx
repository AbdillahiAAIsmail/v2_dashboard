import { useState, useEffect } from 'react';
import { fetchInventory, fetchMovements, moveInventory } from '../api';

const allLocations = ['A1', 'A2', 'A3', 'A4', 'S1', 'Yard'];
const inputClass = "w-full px-2.5 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500/40";
const selectClass = "w-full px-2.5 py-2 bg-white/5 border border-white/10 rounded-lg text-gray-300 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500/40 cursor-pointer";

export default function Inventory() {
  const [inventory, setInventory] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summaryView, setSummaryView] = useState('item'); // item | pump
  const [expanded, setExpanded] = useState(new Set());
  const [showAction, setShowAction] = useState(false);
  const [action, setAction] = useState({ type: '', item: '', qty: '', from: '', to: '', reason: '' });
  const [error, setError] = useState('');

  const load = () => {
    Promise.all([fetchInventory(), fetchMovements()])
      .then(([inv, mov]) => { setInventory(inv); setMovements(mov); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(load, []);

  const toggle = (key) => setExpanded((prev) => {
    const next = new Set(prev);
    next.has(key) ? next.delete(key) : next.add(key);
    return next;
  });

  // Computed data
  const items = [...new Set(inventory.map((r) => r.item))].sort();
  const itemTotals = {};
  const breakdown = {};
  const byLocation = {};
  const grid = {};

  inventory.forEach((r) => {
    const loc = r.location_type === 'pump' ? r.pump_name : 'Yard';
    if (!itemTotals[r.item]) itemTotals[r.item] = 0;
    itemTotals[r.item] += r.qty;
    if (!breakdown[r.item]) breakdown[r.item] = {};
    breakdown[r.item][loc] = r.qty;
    if (!byLocation[loc]) byLocation[loc] = [];
    byLocation[loc].push({ item: r.item, qty: r.qty });
    if (!grid[r.item]) grid[r.item] = {};
    grid[r.item][loc] = r.qty;
  });

  const grandTotal = Object.values(itemTotals).reduce((s, v) => s + v, 0);

  const handleMove = async () => {
    setError('');
    try {
      const data = {
        item: action.item,
        qty: parseInt(action.qty),
        movement_type: action.type,
        date: new Date().toISOString().split('T')[0],
        reason: action.reason || null,
      };
      if (action.type === 'transfer') {
        data.from_location_type = action.from === 'Yard' ? 'yard' : 'pump';
        data.from_location_id = action.from === 'Yard' ? null : action.from;
        data.to_location_type = action.to === 'Yard' ? 'yard' : 'pump';
        data.to_location_id = action.to === 'Yard' ? null : action.to;
      } else if (action.type === 'purchase') {
        data.to_location_type = action.to === 'Yard' ? 'yard' : 'pump';
        data.to_location_id = action.to === 'Yard' ? null : action.to;
      } else {
        data.from_location_type = action.from === 'Yard' ? 'yard' : 'pump';
        data.from_location_id = action.from === 'Yard' ? null : action.from;
      }
      await moveInventory(data);
      setShowAction(false);
      setAction({ type: '', item: '', qty: '', from: '', to: '', reason: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <div className="text-gray-500 text-sm text-center py-12">Loading inventory...</div>;

  return (
    <div className="space-y-5">

      {/* ===== SUMMARY VIEW (toggle) ===== */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1 bg-white/5 rounded-lg p-0.5">
          <button onClick={() => setSummaryView('item')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-all ${summaryView === 'item' ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-gray-300'}`}>
            By Item
          </button>
          <button onClick={() => setSummaryView('pump')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-all ${summaryView === 'pump' ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-gray-300'}`}>
            By Pump
          </button>
        </div>
        <span className="text-xs text-gray-500">{grandTotal} total items</span>
      </div>

      {summaryView === 'item' ? (
        /* BY ITEM — expandable cards */
        <div className="space-y-2">
          {Object.entries(itemTotals).sort((a, b) => a[0].localeCompare(b[0])).map(([item, total]) => (
            <div key={item} className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl overflow-hidden">
              <button onClick={() => toggle(item)} className="w-full flex items-center justify-between p-3 cursor-pointer active:scale-[0.99]">
                <span className="text-sm text-white font-medium">{item}</span>
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold text-white">{total}</span>
                  <svg className={`w-4 h-4 text-gray-500 transition-transform ${expanded.has(item) ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                  </svg>
                </div>
              </button>
              {expanded.has(item) && (
                <div className="px-3 pb-3 border-t border-white/5 pt-2 space-y-1.5">
                  {allLocations.filter((loc) => breakdown[item]?.[loc] !== undefined).map((loc) => {
                    const qty = breakdown[item][loc];
                    const pct = total > 0 ? (qty / total) * 100 : 0;
                    return (
                      <div key={loc} className="flex items-center gap-3">
                        <span className="text-xs text-gray-400 w-12">{loc}</span>
                        <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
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
      ) : (
        /* BY PUMP — grid cards */
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {allLocations.filter((loc) => byLocation[loc]).map((loc) => {
            const locItems = byLocation[loc] || [];
            const locTotal = locItems.reduce((s, i) => s + i.qty, 0);
            const isYard = loc === 'Yard';
            return (
              <div key={loc} className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-3 hover:border-white/10 transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white ${isYard ? 'bg-amber-500/20 border border-amber-500/20' : 'bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-white/10'}`}>
                      {isYard ? 'Y' : loc}
                    </span>
                    <span className="text-white font-medium text-xs">{isYard ? 'Yard' : loc}</span>
                  </div>
                  <span className="text-sm font-bold text-white">{locTotal}</span>
                </div>
                <div className="space-y-1">
                  {locItems.sort((a, b) => a.item.localeCompare(b.item)).map((i) => (
                    <div key={i.item} className="flex justify-between text-[11px]">
                      <span className="text-gray-400">{i.item}</span>
                      <span className={i.qty === 0 ? 'text-gray-600' : 'text-white'}>{i.qty}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ===== ACTION BUTTONS ===== */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => { setShowAction(true); setAction({ ...action, type: 'transfer' }); setError(''); }}
          className="px-3 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-95">🔄 Transfer</button>
        <button onClick={() => { setShowAction(true); setAction({ ...action, type: 'purchase' }); setError(''); }}
          className="px-3 py-2 bg-emerald-600/20 border border-emerald-500/20 text-emerald-400 text-xs font-medium rounded-lg cursor-pointer active:scale-95">➕ Purchase</button>
        <button onClick={() => { setShowAction(true); setAction({ ...action, type: 'broken' }); setError(''); }}
          className="px-3 py-2 bg-red-600/10 border border-red-500/20 text-red-400 text-xs font-medium rounded-lg cursor-pointer active:scale-95">⚠️ Report Issue</button>
      </div>

      {/* ===== ACTION FORM ===== */}
      {showAction && (
        <div className="bg-white/[0.02] border border-white/10 rounded-xl p-3 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-blue-400 font-medium">
              {action.type === 'transfer' ? '🔄 Transfer' : action.type === 'purchase' ? '➕ Purchase' : '⚠️ Report Issue'}
            </p>
            <button onClick={() => { setShowAction(false); setError(''); }} className="text-[10px] text-gray-500 cursor-pointer">Cancel</button>
          </div>

          {action.type !== 'transfer' && action.type !== 'purchase' && (
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Issue Type</label>
              <select value={action.type} onChange={(e) => setAction({ ...action, type: e.target.value })} className={selectClass}>
                <option value="broken">Broken</option>
                <option value="lost">Lost</option>
                <option value="stolen">Stolen</option>
                <option value="sold">Sold</option>
                <option value="decommissioned">Decommissioned</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Item</label>
              <select value={action.item} onChange={(e) => setAction({ ...action, item: e.target.value })} className={selectClass}>
                <option value="">Select item</option>
                {items.map((i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Quantity</label>
              <input type="number" value={action.qty} onChange={(e) => setAction({ ...action, qty: e.target.value })} placeholder="e.g. 5" className={inputClass} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {action.type !== 'purchase' && (
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">From</label>
                <select value={action.from} onChange={(e) => setAction({ ...action, from: e.target.value })} className={selectClass}>
                  <option value="">Select</option>
                  {allLocations.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            )}
            {(action.type === 'transfer' || action.type === 'purchase') && (
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">To</label>
                <select value={action.to} onChange={(e) => setAction({ ...action, to: e.target.value })} className={selectClass}>
                  <option value="">Select</option>
                  {allLocations.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[10px] text-gray-500 mb-1">Reason (optional)</label>
            <input type="text" value={action.reason} onChange={(e) => setAction({ ...action, reason: e.target.value })} placeholder="e.g. Broke during pour" className={inputClass} />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button onClick={handleMove} disabled={!action.item || !action.qty}
            className="w-full py-2 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-95">
            Confirm
          </button>
        </div>
      )}

      {/* ===== STOCK TABLE ===== */}
      <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left text-gray-500 font-normal p-3">Item</th>
                {allLocations.map((loc) => (
                  <th key={loc} className={`text-center font-normal p-3 ${loc === 'Yard' ? 'text-amber-400' : 'text-gray-400'}`}>{loc}</th>
                ))}
                <th className="text-center text-white font-medium p-3">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const total = allLocations.reduce((s, loc) => s + (grid[item]?.[loc] || 0), 0);
                return (
                  <tr key={item} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="p-3 text-gray-300 font-medium">{item}</td>
                    {allLocations.map((loc) => (
                      <td key={loc} className={`p-3 text-center ${(grid[item]?.[loc] || 0) === 0 ? 'text-gray-600' : 'text-white'}`}>
                        {grid[item]?.[loc] || 0}
                      </td>
                    ))}
                    <td className="p-3 text-center text-white font-bold">{total}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ===== MOVEMENT HISTORY ===== */}
      <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4">
        <p className="text-xs text-gray-500 uppercase tracking-wide mb-3">Recent Movements</p>
        {movements.length === 0 ? (
          <p className="text-xs text-gray-600">No movements yet</p>
        ) : (
          <div className="space-y-2">
            {movements.slice(0, 15).map((m) => {
              const fromLabel = m.from_pump || (m.from_location_type === 'yard' ? 'Yard' : '—');
              const toLabel = m.to_pump || (m.to_location_type === 'yard' ? 'Yard' : '—');
              const typeColors = {
                transfer: 'text-blue-400', purchase: 'text-emerald-400',
                broken: 'text-red-400', lost: 'text-amber-400', stolen: 'text-red-400',
                sold: 'text-gray-400', decommissioned: 'text-gray-400',
              };
              return (
                <div key={m.id} className="flex items-center justify-between text-xs bg-white/[0.02] rounded-lg px-3 py-2">
                  <div className="min-w-0">
                    <span className={`font-medium ${typeColors[m.movement_type] || 'text-gray-300'}`}>{m.movement_type}</span>
                    <span className="text-gray-400 ml-1.5">{m.qty}× {m.item}</span>
                    <span className="text-gray-500 ml-1.5">{fromLabel} → {toLabel}</span>
                    {m.reason && <span className="text-gray-600 ml-1.5">— {m.reason}</span>}
                  </div>
                  <span className="text-[10px] text-gray-600 shrink-0 ml-2">{m.date}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
