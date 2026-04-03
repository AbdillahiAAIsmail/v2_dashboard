import { useState, useEffect } from 'react';
import { fetchClients, createClient, updateClient, deleteClient } from '../api';

const inputClass = "w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-sm";

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [fields, setFields] = useState({});
  const [showAdd, setShowAdd] = useState(false);
  const [newItem, setNewItem] = useState({ contact_name: '', company_name: '', phone: '', location: '' });

  const load = () => {
    fetchClients().then((d) => { setClients(d); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(load, []);

  const handleAdd = async () => {
    if (!newItem.company_name) return;
    await createClient({
      contact_name: newItem.contact_name || null,
      company_name: newItem.company_name,
      phone: newItem.phone || null,
      location: newItem.location || null,
    });
    setNewItem({ contact_name: '', company_name: '', phone: '', location: '' });
    setShowAdd(false);
    load();
  };

  const handleSave = async (id) => {
    await updateClient(id, {
      contact_name: fields.contact_name,
      company_name: fields.company_name,
      phone: fields.phone || null,
      location: fields.location || null,
    });
    setEditing(null);
    load();
  };

  const handleDelete = async (id) => {
    try {
      await deleteClient(id);
      setConfirming(null);
      load();
    } catch (e) {
      alert(e?.message || 'Cannot delete client');
      setConfirming(null);
    }
  };

  if (loading) return <div className="text-gray-500 text-sm text-center py-12">Loading clients...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Clients</h2>
          <p className="text-sm text-gray-500">{clients.length} client{clients.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-sm font-medium rounded-lg transition-all cursor-pointer shadow-lg shadow-blue-600/20 active:scale-95"
        >+ Add Client</button>
      </div>

      {showAdd && (
        <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 space-y-3">
          <p className="text-sm font-medium text-white">New Client</p>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-[10px] text-gray-500 mb-1">Client Company Name</label><input type="text" value={newItem.company_name} onChange={(e) => setNewItem({ ...newItem, company_name: e.target.value })} placeholder="e.g. ABC Developers" className={inputClass} autoFocus /></div>
            <div><label className="block text-[10px] text-gray-500 mb-1">Client Contact Person</label><input type="text" value={newItem.contact_name} onChange={(e) => setNewItem({ ...newItem, contact_name: e.target.value })} placeholder="e.g. Ahmed Hassan" className={inputClass} /></div>
            <div><label className="block text-[10px] text-gray-500 mb-1">Client Phone</label><input type="tel" value={newItem.phone} onChange={(e) => setNewItem({ ...newItem, phone: e.target.value })} placeholder="+254..." className={inputClass} /></div>
            <div><label className="block text-[10px] text-gray-500 mb-1">Client Location</label><input type="text" value={newItem.location} onChange={(e) => setNewItem({ ...newItem, location: e.target.value })} placeholder="e.g. Westlands" className={inputClass} /></div>
          </div>
          <div className="flex gap-2">
            <button onClick={handleAdd} disabled={!newItem.company_name} className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-sm font-medium rounded-lg cursor-pointer active:scale-95">Add</button>
            <button onClick={() => { setShowAdd(false); setNewItem({ contact_name: '', company_name: '', phone: '', location: '' }); }} className="px-4 py-2 bg-white/5 border border-white/10 text-gray-400 text-sm rounded-lg cursor-pointer active:scale-95">Cancel</button>
          </div>
        </div>
      )}

      {clients.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">No clients yet</p>
          <button onClick={() => setShowAdd(true)} className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-medium rounded-xl shadow-lg shadow-blue-600/20 active:scale-[0.98] cursor-pointer">Add your first client</button>
        </div>
      ) : (
        <div className="space-y-3">
          {clients.map((c) => (
            <div key={c.id} className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4">
              {editing === c.id ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-[10px] text-gray-500 mb-1">Client Company Name</label><input type="text" value={fields.company_name} onChange={(e) => setFields({ ...fields, company_name: e.target.value })} className={inputClass} /></div>
                    <div><label className="block text-[10px] text-gray-500 mb-1">Client Contact Person</label><input type="text" value={fields.contact_name} onChange={(e) => setFields({ ...fields, contact_name: e.target.value })} className={inputClass} /></div>
                    <div><label className="block text-[10px] text-gray-500 mb-1">Client Phone</label><input type="tel" value={fields.phone} onChange={(e) => setFields({ ...fields, phone: e.target.value })} className={inputClass} /></div>
                    <div><label className="block text-[10px] text-gray-500 mb-1">Client Location</label><input type="text" value={fields.location} onChange={(e) => setFields({ ...fields, location: e.target.value })} className={inputClass} /></div>
                  </div>
                  <div className="flex justify-between">
                    <div className="flex gap-2">
                      <button onClick={() => handleSave(c.id)} className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-95">Save</button>
                      <button onClick={() => setEditing(null)} className="px-4 py-2 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95">Cancel</button>
                    </div>
                    {confirming === c.id ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-gray-400">Remove client?</span>
                        <button onClick={() => handleDelete(c.id)} className="px-3 py-1.5 text-[10px] bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg cursor-pointer active:scale-95">Yes, remove</button>
                        <button onClick={() => setConfirming(null)} className="px-3 py-1.5 text-[10px] bg-white/5 border border-white/10 text-gray-500 rounded-lg cursor-pointer active:scale-95">No</button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirming(c.id)} className="text-[10px] text-red-400/50 hover:text-red-400 cursor-pointer active:scale-95">Remove</button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] items-center gap-4">
                  <div>
                    <p className="text-sm text-white font-medium">{c.company_name}</p>
                  </div>
                  <div><p className="text-[10px] text-gray-500">Client Contact Person</p><p className="text-xs text-gray-300">{c.contact_name || '–'}</p></div>
                  <div><p className="text-[10px] text-gray-500">Client Phone</p><p className="text-xs text-gray-300">{c.phone || '–'}</p></div>
                  <div><p className="text-[10px] text-gray-500">Client Location</p><p className="text-xs text-gray-300">{c.location || '–'}</p></div>
                  <button onClick={() => { setEditing(c.id); setFields({ contact_name: c.contact_name || '', company_name: c.company_name || '', phone: c.phone || '', location: c.location || '' }); }} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
