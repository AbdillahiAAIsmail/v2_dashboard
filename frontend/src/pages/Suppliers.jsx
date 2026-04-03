import { useState, useEffect } from 'react';
import { fetchSuppliers, createSupplier, updateSupplier, deleteSupplier } from '../api';

const inputClass = "w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-sm";

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [fields, setFields] = useState({});
  const [showAdd, setShowAdd] = useState(false);
  const [newItem, setNewItem] = useState({ company_name: '', code: '', contact_name: '', phone: '', location: '' });

  const load = () => {
    fetchSuppliers().then((d) => { setSuppliers(d); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(load, []);

  const handleAdd = async () => {
    if (!newItem.company_name) return;
    await createSupplier({
      company_name: newItem.company_name,
      code: newItem.code || null,
      contact_name: newItem.contact_name || null,
      phone: newItem.phone || null,
      location: newItem.location || null,
    });
    setNewItem({ company_name: '', code: '', contact_name: '', phone: '', location: '' });
    setShowAdd(false);
    load();
  };

  const handleSave = async (id) => {
    await updateSupplier(id, {
      company_name: fields.company_name,
      code: fields.code || null,
      contact_name: fields.contact_name || null,
      phone: fields.phone || null,
      location: fields.location || null,
    });
    setEditing(null);
    load();
  };

  const handleDelete = async (id) => {
    try {
      await deleteSupplier(id);
      setConfirming(null);
      load();
    } catch (e) {
      alert(e?.message || 'Cannot delete supplier');
      setConfirming(null);
    }
  };

  if (loading) return <div className="text-gray-500 text-sm text-center py-12">Loading suppliers...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Suppliers</h2>
          <p className="text-sm text-gray-500">{suppliers.length} supplier{suppliers.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-sm font-medium rounded-lg transition-all cursor-pointer shadow-lg shadow-blue-600/20 active:scale-95"
        >+ Add Supplier</button>
      </div>

      {showAdd && (
        <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 space-y-3">
          <p className="text-sm font-medium text-white">New Supplier</p>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-[10px] text-gray-500 mb-1">Supplier Company Name</label><input type="text" value={newItem.company_name} onChange={(e) => setNewItem({ ...newItem, company_name: e.target.value })} placeholder="e.g. Margaret Concrete" className={inputClass} autoFocus /></div>
            <div><label className="block text-[10px] text-gray-500 mb-1">Supplier Code</label><input type="text" value={newItem.code} onChange={(e) => setNewItem({ ...newItem, code: e.target.value })} placeholder="e.g. MC" className={inputClass} /></div>
            <div><label className="block text-[10px] text-gray-500 mb-1">Supplier Contact Person</label><input type="text" value={newItem.contact_name} onChange={(e) => setNewItem({ ...newItem, contact_name: e.target.value })} placeholder="e.g. Margaret" className={inputClass} /></div>
            <div><label className="block text-[10px] text-gray-500 mb-1">Supplier Phone</label><input type="tel" value={newItem.phone} onChange={(e) => setNewItem({ ...newItem, phone: e.target.value })} placeholder="+254..." className={inputClass} /></div>
            <div><label className="block text-[10px] text-gray-500 mb-1">Supplier Location</label><input type="text" value={newItem.location} onChange={(e) => setNewItem({ ...newItem, location: e.target.value })} placeholder="e.g. Industrial Area" className={inputClass} /></div>
          </div>
          <div className="flex gap-2">
            <button onClick={handleAdd} disabled={!newItem.company_name} className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-sm font-medium rounded-lg cursor-pointer active:scale-95">Add</button>
            <button onClick={() => { setShowAdd(false); setNewItem({ company_name: '', code: '', contact_name: '', phone: '', location: '' }); }} className="px-4 py-2 bg-white/5 border border-white/10 text-gray-400 text-sm rounded-lg cursor-pointer active:scale-95">Cancel</button>
          </div>
        </div>
      )}

      {suppliers.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">No suppliers yet</p>
          <button onClick={() => setShowAdd(true)} className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-medium rounded-xl shadow-lg shadow-blue-600/20 active:scale-[0.98] cursor-pointer">Add your first supplier</button>
        </div>
      ) : (
        <div className="space-y-3">
          {suppliers.map((s) => (
            <div key={s.id} className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4">
              {editing === s.id ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-[10px] text-gray-500 mb-1">Supplier Company Name</label><input type="text" value={fields.company_name} onChange={(e) => setFields({ ...fields, company_name: e.target.value })} className={inputClass} /></div>
                    <div><label className="block text-[10px] text-gray-500 mb-1">Supplier Code</label><input type="text" value={fields.code} onChange={(e) => setFields({ ...fields, code: e.target.value })} className={inputClass} /></div>
                    <div><label className="block text-[10px] text-gray-500 mb-1">Supplier Contact Person</label><input type="text" value={fields.contact_name} onChange={(e) => setFields({ ...fields, contact_name: e.target.value })} className={inputClass} /></div>
                    <div><label className="block text-[10px] text-gray-500 mb-1">Supplier Phone</label><input type="tel" value={fields.phone} onChange={(e) => setFields({ ...fields, phone: e.target.value })} className={inputClass} /></div>
                    <div><label className="block text-[10px] text-gray-500 mb-1">Supplier Location</label><input type="text" value={fields.location} onChange={(e) => setFields({ ...fields, location: e.target.value })} className={inputClass} /></div>
                  </div>
                  <div className="flex justify-between">
                    <div className="flex gap-2">
                      <button onClick={() => handleSave(s.id)} className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-95">Save</button>
                      <button onClick={() => setEditing(null)} className="px-4 py-2 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95">Cancel</button>
                    </div>
                    {confirming === s.id ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-gray-400">Remove supplier?</span>
                        <button onClick={() => handleDelete(s.id)} className="px-3 py-1.5 text-[10px] bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg cursor-pointer active:scale-95">Yes, remove</button>
                        <button onClick={() => setConfirming(null)} className="px-3 py-1.5 text-[10px] bg-white/5 border border-white/10 text-gray-500 rounded-lg cursor-pointer active:scale-95">No</button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirming(s.id)} className="text-[10px] text-red-400/50 hover:text-red-400 cursor-pointer active:scale-95">Remove</button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] items-center gap-4">
                  <div>
                    <p className="text-sm text-white font-medium">{s.company_name}</p>
                    {s.contact_name && <p className="text-xs text-gray-400 mt-0.5">{s.contact_name}{s.code ? ` (${s.code})` : ''}</p>}
                  </div>
                  <div><p className="text-[10px] text-gray-500">Supplier Phone</p><p className="text-xs text-gray-300">{s.phone || '–'}</p></div>
                  <div><p className="text-[10px] text-gray-500">Supplier Location</p><p className="text-xs text-gray-300">{s.location || '–'}</p></div>
                  <div><p className="text-[10px] text-gray-500">Supplier Code</p><p className="text-xs text-gray-300">{s.code || '–'}</p></div>
                  <button onClick={() => { setEditing(s.id); setFields({ company_name: s.company_name, code: s.code || '', contact_name: s.contact_name || '', phone: s.phone || '', location: s.location || '' }); }} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
