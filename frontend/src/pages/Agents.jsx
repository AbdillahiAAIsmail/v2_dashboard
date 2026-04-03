import { useState, useEffect } from 'react';
import { fetchAgents, createAgent, updateAgent, deleteAgent, fetchRateTiers, createRateTier, updateRateTier, deleteRateTier } from '../api';

const inputClass = "w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-sm";

function tierLabel(tier, allTiers, idx) {
  const sorted = [...allTiers].sort((a, b) => a.min_m3 - b.min_m3);
  const next = sorted[idx + 1];
  if (tier.min_m3 === 0 && next) return `< ${next.min_m3} m³`;
  if (!next) return `≥ ${tier.min_m3} m³`;
  return `${tier.min_m3}–${next.min_m3 - 1} m³`;
}

function standardRateLabel(tiers) {
  if (!tiers.length) return 'Standard rate';
  const sorted = [...tiers].sort((a, b) => a.min_m3 - b.min_m3);
  return sorted.map((t, i) => {
    const range = tierLabel(t, tiers, i);
    return `${t.rate} KSh/m³ (${range})`;
  }).join(' · ');
}

export default function Agents() {
  const [agents, setAgents] = useState([]);
  const [tiers, setTiers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [fields, setFields] = useState({});
  const [showAdd, setShowAdd] = useState(false);
  const [newAgent, setNewAgent] = useState({ name: '', phone: '', default_rate: '' });

  // Rate tier editing
  const [editingTier, setEditingTier] = useState(null);
  const [tierFields, setTierFields] = useState({});
  const [showAddTier, setShowAddTier] = useState(false);
  const [newTier, setNewTier] = useState({ min_m3: '', rate: '' });
  const [confirmingTier, setConfirmingTier] = useState(null);

  const load = () => {
    Promise.all([fetchAgents(), fetchRateTiers()])
      .then(([a, t]) => { setAgents(a); setTiers(t); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(load, []);

  const handleAdd = async () => {
    if (!newAgent.name) return;
    await createAgent({
      name: newAgent.name,
      phone: newAgent.phone || null,
      default_rate: newAgent.default_rate ? parseInt(newAgent.default_rate) : null,
    });
    setNewAgent({ name: '', phone: '', default_rate: '' });
    setShowAdd(false);
    load();
  };

  const handleSave = async (id) => {
    await updateAgent(id, {
      name: fields.name,
      phone: fields.phone || null,
      default_rate: fields.default_rate ? parseInt(fields.default_rate) : null,
    });
    setEditing(null);
    load();
  };

  const handleDelete = async (id) => {
    try {
      await deleteAgent(id);
      setConfirming(null);
      load();
    } catch (e) {
      alert(e?.message || 'Cannot delete agent');
      setConfirming(null);
    }
  };

  const handleAddTier = async () => {
    if (!newTier.min_m3 && newTier.min_m3 !== '0' && newTier.min_m3 !== 0) return;
    if (!newTier.rate) return;
    try {
      await createRateTier({ min_m3: parseInt(newTier.min_m3), rate: parseInt(newTier.rate) });
      setNewTier({ min_m3: '', rate: '' });
      setShowAddTier(false);
      load();
    } catch (e) {
      alert(e?.message || 'Failed to add tier');
    }
  };

  const handleSaveTier = async (id) => {
    try {
      await updateRateTier(id, { min_m3: parseInt(tierFields.min_m3), rate: parseInt(tierFields.rate) });
      setEditingTier(null);
      load();
    } catch (e) {
      alert(e?.message || 'Failed to update tier');
    }
  };

  const handleDeleteTier = async (id) => {
    try {
      await deleteRateTier(id);
      setConfirmingTier(null);
      load();
    } catch (e) {
      alert(e?.message || 'Cannot delete tier');
      setConfirmingTier(null);
    }
  };

  if (loading) return <div className="text-gray-500 text-sm text-center py-12">Loading agents...</div>;

  const sortedTiers = [...tiers].sort((a, b) => a.min_m3 - b.min_m3);

  return (
    <div className="space-y-6">
      {/* Standard Rate Tiers */}
      <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 space-y-3 max-w-md">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-white">Standard Agent Rate Tiers</p>
            <p className="text-[10px] text-gray-500 mt-0.5">Rates applied when an agent has no custom fee</p>
          </div>
          <button onClick={() => setShowAddTier(true)}
            className="px-3 py-1.5 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95"
          >+ Add Tier</button>
        </div>

        {showAddTier && (
          <div className="bg-white/5 border border-white/10 rounded-lg p-3 space-y-2">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-[10px] text-gray-500 mb-1">From m³ (threshold)</label><input type="number" value={newTier.min_m3} onChange={(e) => setNewTier({ ...newTier, min_m3: e.target.value })} placeholder="e.g. 200" className={inputClass} autoFocus /></div>
              <div><label className="block text-[10px] text-gray-500 mb-1">Rate (KSh/m³)</label><input type="number" value={newTier.rate} onChange={(e) => setNewTier({ ...newTier, rate: e.target.value })} placeholder="e.g. 50" className={inputClass} /></div>
            </div>
            <div className="flex gap-2">
              <button onClick={handleAddTier} disabled={(!newTier.min_m3 && newTier.min_m3 !== '0') || !newTier.rate} className="px-3 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-95">Add</button>
              <button onClick={() => { setShowAddTier(false); setNewTier({ min_m3: '', rate: '' }); }} className="px-3 py-1.5 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95">Cancel</button>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          {sortedTiers.map((tier, idx) => (
            <div key={tier.id} className="flex items-center gap-3 bg-white/[0.02] border border-white/5 rounded-lg px-3 py-2">
              {editingTier === tier.id ? (
                <div className="flex-1 flex items-center gap-3">
                  <div className="flex-1 grid grid-cols-2 gap-2">
                    <div><label className="block text-[10px] text-gray-500 mb-0.5">From m³</label><input type="number" value={tierFields.min_m3} onChange={(e) => setTierFields({ ...tierFields, min_m3: e.target.value })} className={inputClass} /></div>
                    <div><label className="block text-[10px] text-gray-500 mb-0.5">Rate (KSh/m³)</label><input type="number" value={tierFields.rate} onChange={(e) => setTierFields({ ...tierFields, rate: e.target.value })} className={inputClass} /></div>
                  </div>
                  <div className="flex gap-1.5 items-end pb-0.5">
                    <button onClick={() => handleSaveTier(tier.id)} className="px-2.5 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-[10px] font-medium rounded-lg cursor-pointer active:scale-95">Save</button>
                    <button onClick={() => setEditingTier(null)} className="px-2.5 py-1.5 bg-white/5 border border-white/10 text-gray-400 text-[10px] rounded-lg cursor-pointer active:scale-95">Cancel</button>
                    {confirmingTier === tier.id ? (
                      <>
                        <button onClick={() => handleDeleteTier(tier.id)} className="px-2.5 py-1.5 text-[10px] bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg cursor-pointer active:scale-95">Yes</button>
                        <button onClick={() => setConfirmingTier(null)} className="px-2.5 py-1.5 text-[10px] bg-white/5 border border-white/10 text-gray-500 rounded-lg cursor-pointer active:scale-95">No</button>
                      </>
                    ) : (
                      <button onClick={() => setConfirmingTier(tier.id)} className="text-[10px] text-red-400/50 hover:text-red-400 cursor-pointer active:scale-95">Remove</button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex-1 flex items-center gap-4">
                    <span className="text-sm text-white font-medium">{tier.rate} KSh/m³</span>
                    <span className="text-xs text-gray-500">{tierLabel(tier, tiers, idx)}</span>
                  </div>
                  <button onClick={() => { setEditingTier(tier.id); setTierFields({ min_m3: tier.min_m3, rate: tier.rate }); }} className="px-2 py-0.5 text-[10px] bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Agents list */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Agents</h2>
          <p className="text-sm text-gray-500">{agents.length} agent{agents.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-sm font-medium rounded-lg transition-all cursor-pointer shadow-lg shadow-blue-600/20 active:scale-95"
        >+ Add Agent</button>
      </div>

      {showAdd && (
        <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 space-y-3">
          <p className="text-sm font-medium text-white">New Agent</p>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="block text-[10px] text-gray-500 mb-1">Agent Name</label><input type="text" value={newAgent.name} onChange={(e) => setNewAgent({ ...newAgent, name: e.target.value })} placeholder="Agent name" className={inputClass} autoFocus /></div>
            <div><label className="block text-[10px] text-gray-500 mb-1">Agent Phone</label><input type="tel" value={newAgent.phone} onChange={(e) => setNewAgent({ ...newAgent, phone: e.target.value })} placeholder="+254..." className={inputClass} /></div>
            <div><label className="block text-[10px] text-gray-500 mb-1">Agent Custom Fee (KSh/m³)</label><input type="number" value={newAgent.default_rate} onChange={(e) => setNewAgent({ ...newAgent, default_rate: e.target.value })} placeholder="Leave blank for standard" className={inputClass} /></div>
          </div>
          <div className="flex gap-2">
            <button onClick={handleAdd} disabled={!newAgent.name} className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-sm font-medium rounded-lg cursor-pointer active:scale-95">Add</button>
            <button onClick={() => { setShowAdd(false); setNewAgent({ name: '', phone: '', default_rate: '' }); }} className="px-4 py-2 bg-white/5 border border-white/10 text-gray-400 text-sm rounded-lg cursor-pointer active:scale-95">Cancel</button>
          </div>
        </div>
      )}

      {agents.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">No agents yet</p>
          <button onClick={() => setShowAdd(true)}
            className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-medium rounded-xl shadow-lg shadow-blue-600/20 active:scale-[0.98] cursor-pointer"
          >Add your first agent</button>
        </div>
      ) : (
        <div className="space-y-3">
          {agents.map((agent) => (
            <div key={agent.id} className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4">
              {editing === agent.id ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    <div><label className="block text-[10px] text-gray-500 mb-1">Agent Name</label><input type="text" value={fields.name} onChange={(e) => setFields({ ...fields, name: e.target.value })} className={inputClass} /></div>
                    <div><label className="block text-[10px] text-gray-500 mb-1">Agent Phone</label><input type="tel" value={fields.phone} onChange={(e) => setFields({ ...fields, phone: e.target.value })} className={inputClass} /></div>
                    <div><label className="block text-[10px] text-gray-500 mb-1">Agent Custom Fee (KSh/m³)</label><input type="number" value={fields.default_rate} onChange={(e) => setFields({ ...fields, default_rate: e.target.value })} placeholder="Leave blank for standard rate" className={inputClass} /></div>
                  </div>
                  <div className="flex justify-between">
                    <div className="flex gap-2">
                      <button onClick={() => handleSave(agent.id)} className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-95">Save</button>
                      <button onClick={() => setEditing(null)} className="px-4 py-2 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95">Cancel</button>
                    </div>
                    {confirming === agent.id ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-gray-400">Remove agent?</span>
                        <button onClick={() => handleDelete(agent.id)} className="px-3 py-1.5 text-[10px] bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg cursor-pointer active:scale-95">Yes, remove</button>
                        <button onClick={() => setConfirming(null)} className="px-3 py-1.5 text-[10px] bg-white/5 border border-white/10 text-gray-500 rounded-lg cursor-pointer active:scale-95">No</button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirming(agent.id)} className="text-[10px] text-red-400/50 hover:text-red-400 cursor-pointer active:scale-95">Remove</button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-4">
                  <div>
                    <p className="text-sm text-white font-medium">{agent.name}</p>
                  </div>
                  <div><p className="text-[10px] text-gray-500">Agent Phone</p><p className="text-xs text-gray-300">{agent.phone || '–'}</p></div>
                  <div>
                    <p className="text-[10px] text-gray-500">Agent Fee</p>
                    <p className="text-xs text-gray-300">{agent.default_rate ? <><span className="text-white">{agent.default_rate} KSh/m³</span> <span className="text-[10px] text-gray-500">custom</span></> : <span className="text-gray-500">{standardRateLabel(tiers)}</span>}</p>
                  </div>
                  <button onClick={() => { setEditing(agent.id); setFields({ name: agent.name, phone: agent.phone || '', default_rate: agent.default_rate || '' }); }} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
