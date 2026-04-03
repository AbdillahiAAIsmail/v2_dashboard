import { useState, useEffect } from 'react';
import { fetchSites, fetchClients, fetchLocations, createSite, updateSite, deleteSite } from '../api';

const inputClass = "w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-sm";
const selectClass = "w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-sm cursor-pointer";

export default function Sites() {
  const [sites, setSites] = useState([]);
  const [clients, setClients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [fields, setFields] = useState({});
  const [showAdd, setShowAdd] = useState(false);
  const [newItem, setNewItem] = useState({ name: '', client: '', location: '', google_maps_link: '' });

  const load = () => {
    Promise.all([fetchSites(), fetchClients(), fetchLocations()])
      .then(([s, c, l]) => { setSites(s); setClients(c); setLocations(l.map((x) => x.name)); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(load, []);

  const handleAdd = async () => {
    if (!newItem.name) return;
    await createSite(newItem);
    setNewItem({ name: '', client: '', location: '', google_maps_link: '' });
    setShowAdd(false);
    load();
  };

  const handleSave = async (id) => {
    await updateSite(id, fields);
    setEditing(null);
    load();
  };

  const handleDelete = async (id) => {
    try {
      await deleteSite(id);
      setConfirming(null);
      load();
    } catch (e) {
      alert(e?.message || 'Cannot delete site');
      setConfirming(null);
    }
  };

  if (loading) return <div className="text-gray-500 text-sm text-center py-12">Loading sites...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Sites</h2>
          <p className="text-sm text-gray-500">{sites.length} site{sites.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-sm font-medium rounded-lg transition-all cursor-pointer shadow-lg shadow-blue-600/20 active:scale-95"
        >+ Add Site</button>
      </div>

      {showAdd && (
        <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 space-y-3">
          <p className="text-sm font-medium text-white">New Site</p>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-[10px] text-gray-500 mb-1">Site Name</label><input type="text" value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} placeholder="e.g. Girnni Residence" className={inputClass} autoFocus /></div>
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Site Client</label>
              <select value={newItem.client} onChange={(e) => setNewItem({ ...newItem, client: e.target.value })} className={selectClass}>
                <option value="">Select client</option>
                {clients.map((c) => <option key={c.id} value={c.company_name}>{c.contact_name ? `${c.company_name} (${c.contact_name})` : c.company_name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Site Location</label>
              <select value={newItem.location} onChange={(e) => setNewItem({ ...newItem, location: e.target.value })} className={selectClass}>
                <option value="">Select location</option>
                {locations.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <div><label className="block text-[10px] text-gray-500 mb-1">Site Google Maps Link</label><input type="url" value={newItem.google_maps_link} onChange={(e) => setNewItem({ ...newItem, google_maps_link: e.target.value })} placeholder="Paste link here" className={inputClass} /></div>
          </div>
          <div className="flex gap-2">
            <button onClick={handleAdd} disabled={!newItem.name || !newItem.location} className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-sm font-medium rounded-lg cursor-pointer active:scale-95">Add</button>
            <button onClick={() => { setShowAdd(false); setNewItem({ name: '', client: '', location: '', google_maps_link: '' }); }} className="px-4 py-2 bg-white/5 border border-white/10 text-gray-400 text-sm rounded-lg cursor-pointer active:scale-95">Cancel</button>
          </div>
        </div>
      )}

      {sites.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">No sites yet</p>
          <button onClick={() => setShowAdd(true)} className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-medium rounded-xl shadow-lg shadow-blue-600/20 active:scale-[0.98] cursor-pointer">Add your first site</button>
        </div>
      ) : (
        <div className="space-y-3">
          {sites.map((s) => (
            <div key={s.id} className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4">
              {editing === s.id ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-[10px] text-gray-500 mb-1">Site Name</label><input type="text" value={fields.name} onChange={(e) => setFields({ ...fields, name: e.target.value })} className={inputClass} /></div>
                    <div>
                      <label className="block text-[10px] text-gray-500 mb-1">Site Client</label>
                      <select value={fields.client} onChange={(e) => setFields({ ...fields, client: e.target.value })} className={selectClass}>
                        <option value="">Select client</option>
                        {clients.map((c) => <option key={c.id} value={c.company_name}>{c.contact_name ? `${c.company_name} (${c.contact_name})` : c.company_name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-500 mb-1">Site Location</label>
                      <select value={fields.location} onChange={(e) => setFields({ ...fields, location: e.target.value })} className={selectClass}>
                        <option value="">Select location</option>
                        {locations.map((l) => <option key={l} value={l}>{l}</option>)}
                      </select>
                    </div>
                    <div><label className="block text-[10px] text-gray-500 mb-1">Site Google Maps Link</label><input type="url" value={fields.google_maps_link} onChange={(e) => setFields({ ...fields, google_maps_link: e.target.value })} placeholder="Paste link here" className={inputClass} /></div>
                  </div>
                  <div className="flex justify-between">
                    <div className="flex gap-2">
                      <button onClick={() => handleSave(s.id)} className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-95">Save</button>
                      <button onClick={() => setEditing(null)} className="px-4 py-2 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95">Cancel</button>
                    </div>
                    {confirming === s.id ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-gray-400">Remove site?</span>
                        <button onClick={() => handleDelete(s.id)} className="px-3 py-1.5 text-[10px] bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg cursor-pointer active:scale-95">Yes, remove</button>
                        <button onClick={() => setConfirming(null)} className="px-3 py-1.5 text-[10px] bg-white/5 border border-white/10 text-gray-500 rounded-lg cursor-pointer active:scale-95">No</button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirming(s.id)} className="text-[10px] text-red-400/50 hover:text-red-400 cursor-pointer active:scale-95">Remove</button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-4">
                  <div>
                    <p className="text-sm text-white font-medium">{s.name}</p>
                    {s.client_name && <p className="text-xs text-gray-500 mt-0.5">{s.client_company ? `${s.client_company} (${s.client_name})` : s.client_name}</p>}
                  </div>
                  <div><p className="text-[10px] text-gray-500">Site Location</p><p className="text-xs text-gray-300">{s.location_name || '–'}</p></div>
                  <div><p className="text-[10px] text-gray-500">Site Maps</p>{s.google_maps_link ? <a href={s.google_maps_link} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-400">View</a> : <p className="text-xs text-gray-300">–</p>}</div>
                  <button onClick={() => { setEditing(s.id); setFields({ name: s.name, client: s.client_company || '', location: s.location_name || '', google_maps_link: s.google_maps_link || '' }); }} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
