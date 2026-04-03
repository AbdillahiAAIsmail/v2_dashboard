import React, { useState, useEffect } from 'react';
import { fetchInventory, fetchMovements, moveInventory, fetchEquipmentIssues, resolveEquipmentIssue, fetchEmployees } from '../api';

const locations = ['A1', 'A2', 'A3', 'A4', 'S1', 'Yard'];
const movementTypes = ['transfer', 'purchase', 'broken', 'lost', 'stolen', 'sold', 'decommissioned'];

const inputClass = "w-full px-2.5 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500/40";
const selectClass = "w-full px-2.5 py-2 bg-white/5 border border-white/10 rounded-lg text-gray-300 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500/40 cursor-pointer";

export default function InventoryV3({ onNavigate }) {
  const [inventory, setInventory] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAction, setShowAction] = useState(false);
  const [action, setAction] = useState({ type: '', item: '', qty: '', from: '', to: '', reason: '' });
  const [error, setError] = useState('');
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [issues, setIssues] = useState([]);
  const [resolvingId, setResolvingId] = useState(null);
  const [resolveForm, setResolveForm] = useState({ reason: '', responsible_employees: [], notes: '' });
  const [crewForIssue, setCrewForIssue] = useState([]);
  const toggleRow = (item) => setExpandedRows((prev) => {
    const next = new Set(prev);
    next.has(item) ? next.delete(item) : next.add(item);
    return next;
  });

  const load = () => {
    Promise.all([fetchInventory(), fetchMovements(), fetchEquipmentIssues('pending')])
      .then(([inv, mov, iss]) => { setInventory(inv); setMovements(mov); setIssues(iss); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(load, []);

  // Build grid data: items × locations
  const items = [...new Set(inventory.map((r) => r.item))].sort();
  const grid = {};
  inventory.forEach((r) => {
    const loc = r.location_type === 'pump' ? r.pump_name : 'Yard';
    if (!grid[r.item]) grid[r.item] = {};
    grid[r.item][loc] = r.qty;
  });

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
        // broken, lost, stolen, sold, decommissioned — remove from source
        data.from_location_type = action.from === 'Yard' ? 'yard' : 'pump';
        data.from_location_id = action.from === 'Yard' ? null : action.from;
      }
      await moveInventory(data);
      setShowAction(false);
      setAction({ type: '', item: '', qty: '', from: '', to: '', reason: '' });
      load(); // Refresh
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <div className="text-gray-500 text-sm text-center py-12">Loading inventory...</div>;

  return (
    <div className="space-y-4">
      {/* Action buttons */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => { setShowAction(true); setAction({ ...action, type: 'transfer' }); }}
          className="px-3 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-95">Transfer</button>
        <button onClick={() => { setShowAction(true); setAction({ ...action, type: 'purchase' }); }}
          className="px-3 py-2 bg-emerald-600/20 border border-emerald-500/20 text-emerald-400 text-xs font-medium rounded-lg cursor-pointer active:scale-95">+ Purchase</button>
        <button onClick={() => { setShowAction(true); setAction({ ...action, type: 'broken' }); }}
          className="px-3 py-2 bg-red-600/10 border border-red-500/20 text-red-400 text-xs font-medium rounded-lg cursor-pointer active:scale-95">Report Issue</button>
      </div>

      {/* Action form */}
      {showAction && (
        <div className="bg-white/[0.02] border border-white/10 rounded-xl p-3 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-blue-400 font-medium">
              {action.type === 'transfer' ? '🔄 Transfer' : action.type === 'purchase' ? '➕ Purchase' : '⚠️ Report Issue'}
            </p>
            <button onClick={() => { setShowAction(false); setError(''); }} className="text-[10px] text-gray-500 cursor-pointer">Cancel</button>
          </div>

          {/* Movement type (for report issue) */}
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
            {(action.type === 'transfer' || action.type === 'broken' || action.type === 'lost' || action.type === 'stolen' || action.type === 'sold' || action.type === 'decommissioned') && (
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">From</label>
                <select value={action.from} onChange={(e) => setAction({ ...action, from: e.target.value })} className={selectClass}>
                  <option value="">Select</option>
                  {locations.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            )}
            {(action.type === 'transfer' || action.type === 'purchase') && (
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">To</label>
                <select value={action.to} onChange={(e) => setAction({ ...action, to: e.target.value })} className={selectClass}>
                  <option value="">Select</option>
                  {locations.map((l) => <option key={l} value={l}>{l}</option>)}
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

      {/* Pending Issues */}
      {issues.length > 0 && (
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 space-y-3">
          <p className="text-xs text-amber-400 uppercase tracking-wide font-medium">Pending Equipment Issues ({issues.length})</p>
          <div className="space-y-2">
            {issues.map((issue) => (
              <div key={issue.id} className="bg-white/[0.02] border border-white/5 rounded-lg p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs">
                    <p className="text-white font-medium">{issue.item_name} <span className="text-red-400">-{issue.discrepancy}</span></p>
                    <p className={`text-gray-500 mt-0.5${onNavigate ? ' cursor-pointer hover:text-blue-400 transition-colors' : ''}`}
                      onClick={onNavigate ? (e) => { e.stopPropagation(); onNavigate('logging', { jobId: issue.job_id, dayNumber: issue.day_number }); } : undefined}>
                      Pump {issue.pump_name} — {issue.client_name ? `${issue.client_name} — ` : ''}{issue.site_name || 'Unknown site'} (Day {issue.day_number})
                    </p>
                    <p className="text-gray-600 text-[10px] mt-0.5">Expected: {issue.expected_qty} | Actual: {issue.actual_qty} | Date: {issue.day_date}</p>
                  </div>
                  {resolvingId !== issue.id && (
                    <button onClick={async () => {
                      setResolvingId(issue.id);
                      setResolveForm({ reason: '', responsible_employees: [], notes: '' });
                      const emp = await fetchEmployees(issue.pump_name, 'Active');
                      setCrewForIssue(emp);
                    }} className="px-2.5 py-1 text-[10px] bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95 shrink-0">Resolve</button>
                  )}
                </div>
                {resolvingId === issue.id && (
                  <div className="mt-3 space-y-2 border-t border-white/5 pt-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-gray-500 mb-0.5">Reason</label>
                        <select value={resolveForm.reason} onChange={(e) => setResolveForm({ ...resolveForm, reason: e.target.value })} className={selectClass}>
                          <option value="">Select reason</option>
                          <option value="broken">Broken</option>
                          <option value="lost">Lost</option>
                          <option value="stolen">Stolen</option>
                          <option value="counting_error">Counting Error</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-500 mb-0.5">Notes</label>
                        <input type="text" value={resolveForm.notes} onChange={(e) => setResolveForm({ ...resolveForm, notes: e.target.value })} placeholder="e.g. Cracked during pour" className={inputClass} />
                      </div>
                    </div>
                    {resolveForm.reason !== 'counting_error' && (
                      <div>
                        <label className="block text-[10px] text-gray-500 mb-1">Responsible Team Members</label>
                        <div className="flex flex-wrap gap-1">
                          {crewForIssue.map((emp) => {
                            const selected = resolveForm.responsible_employees.includes(emp.id);
                            return (
                              <button key={emp.id} onClick={() => {
                                setResolveForm({
                                  ...resolveForm,
                                  responsible_employees: selected
                                    ? resolveForm.responsible_employees.filter((id) => id !== emp.id)
                                    : [...resolveForm.responsible_employees, emp.id],
                                });
                              }}
                                className={`px-2 py-1 text-[10px] rounded-lg border cursor-pointer ${selected ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' : 'bg-white/5 border-white/10 text-gray-600'}`}>
                                {emp.name.split(' ')[0]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <div className="flex gap-2">
                      <button onClick={async () => {
                        await resolveEquipmentIssue(issue.id, resolveForm);
                        setResolvingId(null);
                        load();
                      }} disabled={!resolveForm.reason}
                        className="px-3 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-[10px] font-medium rounded-lg cursor-pointer active:scale-95">
                        {resolveForm.reason === 'counting_error' ? 'Dismiss' : `Confirm (decrement ${issue.discrepancy})`}
                      </button>
                      <button onClick={() => setResolvingId(null)} className="px-3 py-1.5 bg-white/5 border border-white/10 text-gray-400 text-[10px] rounded-lg cursor-pointer active:scale-95">Cancel</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stock table */}
      <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left text-gray-500 font-normal p-3">Item</th>
                {locations.map((loc) => (
                  <th key={loc} className={`text-center font-normal p-3 ${loc === 'Yard' ? 'text-amber-400' : 'text-gray-400'}`}>{loc}</th>
                ))}
                <th className="text-center text-white font-medium p-3">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const total = locations.reduce((s, loc) => s + (grid[item]?.[loc] || 0), 0);
                const isExpanded = expandedRows.has(item);
                return (
                  <React.Fragment key={item}>
                    <tr className="border-b border-white/5 hover:bg-white/[0.02] cursor-pointer" onClick={() => toggleRow(item)}>
                      <td className="p-3 text-gray-300 font-medium">
                        <div className="flex items-center gap-1.5">
                          <svg className={`w-3 h-3 text-gray-500 transition-transform ${isExpanded ? 'rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                          </svg>
                          {item}
                        </div>
                      </td>
                      {locations.map((loc) => (
                        <td key={loc} className={`p-3 text-center ${(grid[item]?.[loc] || 0) === 0 ? 'text-gray-600' : 'text-white'}`}>
                          {grid[item]?.[loc] || 0}
                        </td>
                      ))}
                      <td className="p-3 text-center text-white font-bold">{total}</td>
                    </tr>
                    {isExpanded && (
                      <tr className="border-b border-white/5">
                        <td colSpan={locations.length + 2} className="px-3 pb-3 pt-1">
                          <div className="space-y-1.5 pl-4">
                            {locations.map((loc) => {
                              const qty = grid[item]?.[loc] || 0;
                              const pct = total > 0 ? (qty / total) * 100 : 0;
                              return (
                                <div key={loc} className="flex items-center gap-3">
                                  <span className={`text-xs w-12 ${loc === 'Yard' ? 'text-amber-400' : 'text-gray-400'}`}>{loc}</span>
                                  <div className="flex-1 h-2.5 bg-white/5 rounded-full overflow-hidden">
                                    <div className={`h-full rounded-full transition-all ${loc === 'Yard' ? 'bg-amber-400' : 'bg-blue-400'}`} style={{ width: `${pct}%` }} />
                                  </div>
                                  <span className="text-xs text-white font-medium w-8 text-right">{qty}</span>
                                  <span className="text-[10px] text-gray-600 w-10 text-right">{Math.round(pct)}%</span>
                                </div>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Movement history */}
      <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4">
        <p className="text-xs text-gray-500 uppercase tracking-wide mb-3">Recent Movements</p>
        {movements.length === 0 ? (
          <p className="text-xs text-gray-600">No movements yet</p>
        ) : (
          <div className="space-y-2">
            {movements.slice(0, 10).map((m) => {
              const fromLabel = m.from_pump || (m.from_location_type === 'yard' ? 'Yard' : '—');
              const toLabel = m.to_pump || (m.to_location_type === 'yard' ? 'Yard' : '—');
              const isDiscrepancy = m.expected_qty != null;
              const typeColors = {
                transfer: 'text-purple-400', purchase: 'text-emerald-400',
                broken: 'text-red-400', lost: 'text-amber-400', stolen: 'text-red-400',
                sold: 'text-gray-400', decommissioned: 'text-gray-400',
              };
              const canNavigate = m.job_id && onNavigate;
              return (
                <div key={m.id} className={`text-xs bg-white/[0.02] rounded-lg px-3 py-2.5${canNavigate ? ' cursor-pointer hover:bg-white/[0.04] transition-colors' : ''}`}
                  onClick={canNavigate ? () => onNavigate('logging', { jobId: m.job_id, dayNumber: m.day_number }) : undefined}>
                  <div className="flex items-center justify-between">
                    <div className="min-w-0">
                      <span className={`font-medium ${typeColors[m.movement_type] || 'text-gray-300'}`}>{m.movement_type.charAt(0).toUpperCase() + m.movement_type.slice(1)}</span>
                      <span className="text-white ml-1.5">{m.qty}× {m.item}</span>
                      {m.job_id && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded">Job #{m.job_id}</span>}
                    </div>
                    <span className="text-[10px] text-gray-600 shrink-0 ml-2">{m.date}</span>
                  </div>
                  {isDiscrepancy ? (
                    <div className="mt-1.5 space-y-0.5">
                      <p className="text-[10px] text-gray-400">
                        Pump {m.from_pump}: expected {m.expected_qty}, actual {m.actual_qty} — resolved as {m.movement_type}
                      </p>
                      {m.job_site && (
                        <p className="text-[10px] text-gray-500">
                          {m.job_client ? `${m.job_client} — ` : ''}{m.job_site}{m.day_number ? ` (Day ${m.day_number})` : ''}
                        </p>
                      )}
                      {m.ei_responsible_names && m.ei_responsible_names.length > 0 && (
                        <p className="text-[10px] text-gray-600">Responsible: {m.ei_responsible_names.map(n => n.split(' ')[0]).join(', ')}</p>
                      )}
                      {m.ei_notes && <p className="text-[10px] text-gray-600 italic">"{m.ei_notes}"</p>}
                    </div>
                  ) : (
                    <div className="mt-1 space-y-0.5">
                      <p className="text-[10px] text-gray-400">{fromLabel} → {toLabel}{m.reason ? ` — ${m.reason}` : ''}</p>
                      {m.job_site && (
                        <p className="text-[10px] text-gray-500">
                          {m.job_client ? `${m.job_client} — ` : ''}{m.job_site}{m.day_number ? ` (Day ${m.day_number})` : ''}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
