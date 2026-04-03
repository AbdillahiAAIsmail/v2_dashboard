import { useState, useEffect } from 'react';
import { fetchClients, fetchSites, fetchLocations, fetchSuppliers, fetchPumps, fetchAgents, fetchRateTiers, createAgent, createClient, createSupplier, createSite, updateSite } from '../api';

const rates = [500, 550, 600];
const projectTypes = [
  { value: 'Residential', hint: 'Houses, villas' },
  { value: 'Apartments', hint: 'Multi-story residential' },
  { value: 'Commercial', hint: 'Offices, malls, shops' },
  { value: 'Industrial', hint: 'Factories, warehouses' },
  { value: 'Infrastructure', hint: 'Roads, bridges' },
  { value: 'Institutional', hint: 'Schools, hospitals' },
];

const inputClass = "w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-sm";
const selectClass = "w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-sm cursor-pointer";

function Label({ children, required }) {
  return <label className="block text-[11px] text-gray-500 mb-1">{children}{required && <span className="text-red-400 ml-0.5">*</span>}</label>;
}

function SectionLabel({ children }) {
  return <div className="pt-4 pb-1 border-t border-white/5 first:border-0 first:pt-0"><p className="text-[11px] text-gray-500 uppercase tracking-wide font-medium">{children}</p></div>;
}

export default function JobCreateForm({ onBack, onSave }) {
  const [clients, setClients] = useState([]);
  const [sites, setSites] = useState([]);
  const [locations, setLocations] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [pumps, setPumps] = useState([]);
  const [agents, setAgents] = useState([]);
  const [rateTiers, setRateTiers] = useState([]);
  const [showNew, setShowNew] = useState({});
  const [newName, setNewName] = useState('');
  const [newAgentPhone, setNewAgentPhone] = useState('');
  const [newAgentRate, setNewAgentRate] = useState('');
  const [newClient, setNewClient] = useState({ contact_name: '', company_name: '', phone: '', location: '' });
  const [newSupplier, setNewSupplier] = useState({ company_name: '', code: '', contact_name: '', phone: '' });
  const [newSite, setNewSite] = useState({ name: '', location: '', google_maps_link: '' });
  const [editingSiteField, setEditingSiteField] = useState(null);
  const [editingSiteValue, setEditingSiteValue] = useState('');

  useEffect(() => {
    fetchClients().then(setClients);
    fetchSites().then(setSites);
    fetchLocations().then((d) => setLocations(d.map((l) => l.name)));
    fetchSuppliers().then(setSuppliers);
    fetchPumps().then((d) => setPumps(d.map((p) => p.name)));
    fetchAgents().then(setAgents);
    fetchRateTiers().then(setRateTiers);
  }, []);

  const [form, setForm] = useState({
    client: '', expectedStartDate: '', site: '', projectType: '',
    mobilization: '', supplierEntries: [{ name: '', rate: '' }], selectedPumps: [],
    expectedDuration: '', expectedM3: '', siteContact: '', sitePhone: '',
    source: '', agent: '', agentRate: '', agentRateOverride: false, notes: '',
  });

  const calcAgentRate = (agentName, expectedM3) => {
    const agent = agents.find((a) => a.name === agentName);
    if (agent?.default_rate) return agent.default_rate;
    const m3 = parseInt(expectedM3) || 0;
    const sorted = [...rateTiers].sort((a, b) => a.min_m3 - b.min_m3);
    let rate = sorted.length ? sorted[0].rate : 20;
    for (const tier of sorted) {
      if (m3 >= tier.min_m3) rate = tier.rate;
    }
    return rate;
  };

  const update = (k, v) => setForm((p) => {
    const next = { ...p, [k]: v };
    // Switching agent always recalculates rate and resets override
    if (k === 'agent') {
      if (v) {
        next.agentRate = calcAgentRate(v, next.expectedM3);
        next.agentRateOverride = false;
      } else {
        next.agentRate = '';
        next.agentRateOverride = false;
      }
    }
    // Recalc when m³ changes (unless overridden)
    if (k === 'expectedM3' && next.agent && !next.agentRateOverride) {
      next.agentRate = calcAgentRate(next.agent, next.expectedM3);
    }
    return next;
  });
  const togglePump = (name) => update('selectedPumps', form.selectedPumps.includes(name) ? form.selectedPumps.filter((p) => p !== name) : [...form.selectedPumps, name]);

  const [submitting, setSubmitting] = useState(false);
  const canSubmit = form.client;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSave({
        client: form.client,
        expected_start_date: form.expectedStartDate,
        site: form.site || null,
        project_type: form.projectType || null,
        mobilization: form.mobilization ? parseInt(form.mobilization) : 0,
        suppliers: form.supplierEntries.length > 0 ? form.supplierEntries.filter((s) => s.name).map((s) => ({ name: s.name, rate: s.rate ? parseInt(s.rate) : null })) : null,
        pumps: form.selectedPumps.length > 0 ? form.selectedPumps : null,
        expected_duration: form.expectedDuration ? parseInt(form.expectedDuration) : null,
        expected_m3: form.expectedM3 ? parseInt(form.expectedM3) : null,
        site_contact: form.siteContact || null,
        site_phone: form.sitePhone || null,
        source: form.source || null,
        agent: form.agent || null,
        agent_rate: form.agentRate ? parseInt(form.agentRate) : null,
        notes: form.notes || null,
      });
    } catch (err) {
      alert('Failed: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const renderDropdown = (label, value, options, onChange, key, required) => (
    <div>
      <Label required={required}>{label}</Label>
      {showNew[key] ? (
        <div className="flex gap-2">
          <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={`New ${label.toLowerCase()}`} className={`${inputClass} flex-1`} autoFocus />
          <button type="button" disabled={!newName} onClick={() => { onChange(newName); setNewName(''); setShowNew({}); }} className="px-3 py-2 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-sm rounded-lg cursor-pointer active:scale-95 shrink-0">Add</button>
          <button type="button" onClick={() => { setShowNew({}); setNewName(''); }} className="px-3 py-2 bg-white/5 border border-white/10 text-gray-400 text-sm rounded-lg cursor-pointer active:scale-95 shrink-0">✕</button>
        </div>
      ) : (
        <select value={value} onChange={(e) => e.target.value === '__new__' ? setShowNew({ [key]: true }) : onChange(e.target.value)} className={selectClass}>
          <option value="">Select {label.toLowerCase()}</option>
          {options.map((o) => typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.id || o.name} value={o.name}>{o.company_name ? `${o.company_name} (${o.contact_name || o.name})` : (o.contact_name || o.name)}</option>)}
          <option value="__new__">+ Add New</option>
        </select>
      )}
    </div>
  );

  return (
    <div>
      <div className="mb-4">
        <button onClick={onBack} className="text-sm text-gray-400 hover:text-white flex items-center gap-1.5 mb-3 cursor-pointer active:scale-95">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
          Back to Jobs
        </button>
        <h2 className="text-lg font-semibold text-white">Create New Job</h2>
        <p className="text-sm text-gray-500 mt-0.5">Fill in what you know — you can update the rest later</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 space-y-4">
        <SectionLabel>Client & Site</SectionLabel>
        <div>
          <Label required>Client</Label>
          {showNew.client ? (
            <div className="bg-white/[0.02] border border-white/10 rounded-lg p-3 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input type="text" value={newClient.company_name} onChange={(e) => setNewClient({ ...newClient, company_name: e.target.value })} placeholder="Client company name" className={inputClass} autoFocus />
                <input type="text" value={newClient.contact_name} onChange={(e) => setNewClient({ ...newClient, contact_name: e.target.value })} placeholder="Client contact person" className={inputClass} />
                <input type="tel" value={newClient.phone} onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })} placeholder="Phone (+254...)" className={inputClass} />
                <input type="text" value={newClient.location} onChange={(e) => setNewClient({ ...newClient, location: e.target.value })} placeholder="Location" className={inputClass} />
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={!newClient.company_name} onClick={async () => {
                  const created = await createClient(newClient);
                  setClients((p) => [...p, created]);
                  update('client', created.company_name);
                  setNewClient({ contact_name: '', company_name: '', phone: '', location: '' }); setShowNew({});
                }} className="px-3 py-2 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-sm rounded-lg cursor-pointer active:scale-95">Add Client</button>
                <button type="button" onClick={() => { setShowNew({}); setNewClient({ contact_name: '', company_name: '', phone: '', location: '' }); }} className="px-3 py-2 bg-white/5 border border-white/10 text-gray-400 text-sm rounded-lg cursor-pointer active:scale-95">Cancel</button>
              </div>
            </div>
          ) : (
            <select value={form.client} onChange={(e) => e.target.value === '__new__' ? setShowNew({ client: true }) : update('client', e.target.value)} className={selectClass}>
              <option value="">Select client</option>
              {clients.map((c) => <option key={c.id} value={c.company_name}>{c.contact_name ? `${c.company_name} (${c.contact_name})` : c.company_name}</option>)}
              <option value="__new__">+ Add New</option>
            </select>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div><Label>Expected Start Date</Label><input type="date" value={form.expectedStartDate} onChange={(e) => update('expectedStartDate', e.target.value)} className={inputClass} /></div>
          <div><Label>Expected m³</Label><input type="number" value={form.expectedM3} onChange={(e) => update('expectedM3', e.target.value)} placeholder="e.g. 50" className={inputClass} /></div>
          <div><Label>Expected Duration (days)</Label><input type="number" value={form.expectedDuration} onChange={(e) => update('expectedDuration', e.target.value)} placeholder="e.g. 2" className={inputClass} /></div>
        </div>

        <div>
          <Label>Site</Label>
          {showNew.site ? (
            <div className="bg-white/[0.02] border border-white/10 rounded-lg p-3 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input type="text" value={newSite.name} onChange={(e) => setNewSite({ ...newSite, name: e.target.value })} placeholder="Site name" className={inputClass} autoFocus />
                {showNew.siteLocation ? (
                  <input type="text" value={newSite.location} onChange={(e) => setNewSite({ ...newSite, location: e.target.value })} placeholder="New location name" className={inputClass} autoFocus />
                ) : (
                  <select value={newSite.location} onChange={(e) => e.target.value === '__new__' ? setShowNew({ ...showNew, site: true, siteLocation: true }) : setNewSite({ ...newSite, location: e.target.value })} className={selectClass}>
                    <option value="">Select location</option>
                    {locations.map((l) => <option key={l} value={l}>{l}</option>)}
                    <option value="__new__">+ Add New</option>
                  </select>
                )}
              </div>
              <input type="url" value={newSite.google_maps_link} onChange={(e) => setNewSite({ ...newSite, google_maps_link: e.target.value })} placeholder="Google Maps link" className={inputClass} />
              <div className="flex gap-2">
                <button type="button" disabled={!newSite.name || !newSite.location} onClick={async () => {
                  const created = await createSite({ ...newSite, client: form.client || null });
                  setSites((p) => [...p, created]);
                  update('site', created.name);
                  setNewSite({ name: '', location: '', google_maps_link: '' }); setShowNew({});
                }} className="px-3 py-2 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-sm rounded-lg cursor-pointer active:scale-95">Add Site</button>
                <button type="button" onClick={() => { setShowNew({}); setNewSite({ name: '', location: '', google_maps_link: '' }); }} className="px-3 py-2 bg-white/5 border border-white/10 text-gray-400 text-sm rounded-lg cursor-pointer active:scale-95">Cancel</button>
              </div>
            </div>
          ) : (
            <select value={form.site} onChange={(e) => e.target.value === '__new__' ? setShowNew({ site: true }) : update('site', e.target.value)} className={selectClass}>
              <option value="">Select site</option>
              {sites.map((s) => <option key={s.id || s.name} value={s.name}>{s.name}</option>)}
              <option value="__new__">+ Add New</option>
            </select>
          )}
        </div>
        {form.site && (() => {
          const selectedSite = sites.find((s) => s.name === form.site);
          if (!selectedSite) return null;
          const saveSiteField = async (field, value) => {
            const updated = await updateSite(selectedSite.id, { [field]: value || null });
            setSites((p) => p.map((s) => s.id === updated.id ? updated : s));
            setEditingSiteField(null); setEditingSiteValue('');
          };
          return (
            <>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label>Location</Label>
                  {editingSiteField !== 'location' && <button type="button" onClick={() => { setEditingSiteField('location'); setEditingSiteValue(selectedSite.location_name || ''); }} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>}
                </div>
                {editingSiteField === 'location' ? (
                  <div className="flex gap-2">
                    <input type="text" value={editingSiteValue} onChange={(e) => setEditingSiteValue(e.target.value)} className={inputClass} autoFocus />
                    <button type="button" onClick={() => saveSiteField('location', editingSiteValue)} className="px-3 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm rounded-lg cursor-pointer active:scale-95 shrink-0">Save</button>
                    <button type="button" onClick={() => setEditingSiteField(null)} className="px-3 py-2 bg-white/5 border border-white/10 text-gray-400 text-sm rounded-lg cursor-pointer active:scale-95 shrink-0">Cancel</button>
                  </div>
                ) : (
                  <p className="px-3 py-2.5 bg-white/[0.02] border border-white/5 rounded-lg text-gray-400 text-sm">{selectedSite.location_name || <span className="text-gray-600">Not set</span>}</p>
                )}
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label>Google Maps Link</Label>
                  {editingSiteField !== 'google_maps_link' && <button type="button" onClick={() => { setEditingSiteField('google_maps_link'); setEditingSiteValue(selectedSite.google_maps_link || ''); }} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>}
                </div>
                {editingSiteField === 'google_maps_link' ? (
                  <div className="flex gap-2">
                    <input type="url" value={editingSiteValue} onChange={(e) => setEditingSiteValue(e.target.value)} placeholder="Paste link here" className={`${inputClass} flex-1`} autoFocus />
                    <button type="button" onClick={() => saveSiteField('google_maps_link', editingSiteValue)} className="px-3 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm rounded-lg cursor-pointer active:scale-95 shrink-0">Save</button>
                    <button type="button" onClick={() => setEditingSiteField(null)} className="px-3 py-2 bg-white/5 border border-white/10 text-gray-400 text-sm rounded-lg cursor-pointer active:scale-95 shrink-0">Cancel</button>
                  </div>
                ) : (
                  <p className="px-3 py-2.5 bg-white/[0.02] border border-white/5 rounded-lg text-sm">
                    {selectedSite.google_maps_link ? <a href={selectedSite.google_maps_link} target="_blank" rel="noopener noreferrer" className="text-blue-400">View on Maps</a> : <span className="text-gray-600">Not set</span>}
                  </p>
                )}
              </div>
            </>
          );
        })()}

        <div>
          <Label>Project Type</Label>
          <div className="flex gap-1.5 flex-wrap">
            {projectTypes.map((t) => (
              <button key={t.value} type="button" title={t.hint} onClick={() => update('projectType', form.projectType === t.value ? '' : t.value)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer active:scale-95 ${form.projectType === t.value ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white' : 'bg-white/5 border border-white/10 text-gray-400 hover:text-white'}`}
              >{t.value}</button>
            ))}
          </div>
        </div>

        <SectionLabel>Suppliers</SectionLabel>
        {form.supplierEntries.map((entry, si) => (
          <div key={si} className="bg-white/[0.02] border border-white/10 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs text-white font-medium">Supplier {si + 1}</p>
              {si > 0 && <button type="button" onClick={() => update('supplierEntries', form.supplierEntries.filter((_, i) => i !== si))} className="text-[10px] text-red-400 cursor-pointer">Remove</button>}
            </div>
            <div>
              <Label>Supplier</Label>
              {showNew[`supplier_${si}`] ? (
                <div className="bg-white/[0.02] border border-white/10 rounded-lg p-2 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input type="text" value={newSupplier.company_name} onChange={(e) => setNewSupplier({ ...newSupplier, company_name: e.target.value })} placeholder="Supplier company name" className={inputClass} autoFocus />
                    <input type="text" value={newSupplier.code} onChange={(e) => setNewSupplier({ ...newSupplier, code: e.target.value })} placeholder="Supplier code (e.g. MC)" className={inputClass} />
                    <input type="text" value={newSupplier.contact_name} onChange={(e) => setNewSupplier({ ...newSupplier, contact_name: e.target.value })} placeholder="Supplier contact person" className={inputClass} />
                    <input type="tel" value={newSupplier.phone} onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })} placeholder="Supplier phone (+254...)" className={inputClass} />
                  </div>
                  <div className="flex gap-2">
                    <button type="button" disabled={!newSupplier.company_name} onClick={async () => {
                      const created = await createSupplier(newSupplier);
                      setSuppliers((p) => [...p, created]);
                      update('supplierEntries', form.supplierEntries.map((s, i) => i === si ? { ...s, name: created.company_name } : s));
                      setNewSupplier({ company_name: '', code: '', contact_name: '', phone: '' }); setShowNew({});
                    }} className="px-3 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-xs rounded-lg cursor-pointer active:scale-95">Add</button>
                    <button type="button" onClick={() => { setShowNew({}); setNewSupplier({ company_name: '', code: '', contact_name: '', phone: '' }); }} className="px-3 py-1.5 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95">Cancel</button>
                  </div>
                </div>
              ) : (
                <select value={entry.name} onChange={(e) => e.target.value === '__new__' ? setShowNew({ [`supplier_${si}`]: true }) : update('supplierEntries', form.supplierEntries.map((s, i) => i === si ? { ...s, name: e.target.value } : s))} className={selectClass}>
                  <option value="">Select supplier</option>
                  {suppliers.map((s) => <option key={s.id} value={s.company_name}>{s.company_name}</option>)}
                  <option value="__new__">+ Add New</option>
                </select>
              )}
            </div>
            <div>
              <Label>Rate per m³ (KSh)</Label>
              <div className="flex gap-2">
                {rates.map((r) => (
                  <button key={r} type="button" onClick={() => update('supplierEntries', form.supplierEntries.map((s, i) => i === si ? { ...s, rate: r } : s))}
                    className={`flex-1 min-w-0 py-2 rounded-lg text-xs font-medium cursor-pointer active:scale-95 ${entry.rate === r ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white' : 'bg-white/5 border border-white/10 text-gray-400'}`}
                  >{r}</button>
                ))}
                <input type="number" value={typeof entry.rate === 'number' && !rates.includes(entry.rate) ? entry.rate : ''} onChange={(e) => update('supplierEntries', form.supplierEntries.map((s, i) => i === si ? { ...s, rate: e.target.value ? parseInt(e.target.value) : '' } : s))} placeholder="Other" className="w-28 shrink-0 px-2 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-xs text-center" />
              </div>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => update('supplierEntries', [...form.supplierEntries, { name: '', rate: '' }])}
          className="w-full py-2.5 bg-white/5 border border-dashed border-white/20 text-gray-400 text-sm rounded-lg cursor-pointer hover:text-white active:scale-[0.98]">+ Add Supplier</button>

        <div>
          <Label>Mobilization Fee (KSh)</Label>
          <div className="flex gap-2">
            {[0, 20000].map((v) => (
              <button key={v} type="button" onClick={() => update('mobilization', String(v))}
                className={`flex-1 min-w-0 py-2 rounded-lg text-xs font-medium cursor-pointer active:scale-95 ${String(form.mobilization) === String(v) ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white' : 'bg-white/5 border border-white/10 text-gray-400'}`}
              >{v === 0 ? 'None' : `${(v).toLocaleString()}`}</button>
            ))}
            <input type="number" value={form.mobilization && !['0', '20000'].includes(form.mobilization) ? form.mobilization : ''} onChange={(e) => update('mobilization', e.target.value || '')} placeholder="Other" className="w-28 shrink-0 px-2 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-xs text-center" />
          </div>
          {form.expectedM3 && parseInt(form.expectedM3) < 50 && (!form.mobilization || form.mobilization === '0') && (
            <p className="text-[10px] text-red-400/80 mt-1">Expected m³ is under 50 — mobilization fee is usually charged</p>
          )}
          {form.expectedM3 && parseInt(form.expectedM3) >= 50 && form.mobilization && form.mobilization !== '0' && (
            <p className="text-[10px] text-yellow-400/80 mt-1">Expected m³ is 50+ — mobilization fee is usually not needed</p>
          )}
        </div>

        <SectionLabel>Pumps</SectionLabel>
        <div>
          <Label>Pump(s)</Label>
          <div className="flex gap-2 flex-wrap">
            {pumps.map((p) => (
              <button key={p} type="button" onClick={() => togglePump(p)}
                className={`px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer active:scale-95 ${form.selectedPumps.includes(p) ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg shadow-blue-600/20' : 'bg-white/5 border border-white/10 text-gray-400 hover:text-white'}`}
              >{p}</button>
            ))}
          </div>
        </div>

        <SectionLabel>Site Contact</SectionLabel>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Contact Person</Label><input type="text" value={form.siteContact} onChange={(e) => update('siteContact', e.target.value)} placeholder="e.g. Foreman Ahmed" className={inputClass} /></div>
          <div><Label>Phone</Label><input type="tel" value={form.sitePhone} onChange={(e) => update('sitePhone', e.target.value)} placeholder="+254..." className={inputClass} /></div>
        </div>

        <SectionLabel>Agent</SectionLabel>
        <div className="space-y-3">
          <div>
            <Label>Agent</Label>
              {showNew.agent ? (
                <div className="bg-white/[0.02] border border-white/10 rounded-lg p-3 space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Agent name" className={inputClass} autoFocus />
                    <input type="tel" value={newAgentPhone} onChange={(e) => setNewAgentPhone(e.target.value)} placeholder="Phone (+254...)" className={inputClass} />
                    <input type="number" value={newAgentRate} onChange={(e) => setNewAgentRate(e.target.value)} placeholder="Custom fee (KSh/m³)" className={inputClass} />
                  </div>
                  <div className="flex gap-2">
                    <button type="button" disabled={!newName} onClick={async () => {
                      const created = await createAgent({ name: newName, phone: newAgentPhone || null, default_rate: newAgentRate ? parseInt(newAgentRate) : null });
                      setAgents((p) => [...p, created]);
                      update('agent', created.name);
                      setNewName(''); setNewAgentPhone(''); setNewAgentRate(''); setShowNew({});
                    }} className="px-3 py-2 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-sm rounded-lg cursor-pointer active:scale-95">Add Agent</button>
                    <button type="button" onClick={() => { setShowNew({}); setNewName(''); setNewAgentPhone(''); setNewAgentRate(''); }} className="px-3 py-2 bg-white/5 border border-white/10 text-gray-400 text-sm rounded-lg cursor-pointer active:scale-95">Cancel</button>
                  </div>
                </div>
              ) : (
                <select value={form.agent} onChange={(e) => e.target.value === '__new__' ? setShowNew({ agent: true }) : update('agent', e.target.value)} className={selectClass}>
                  <option value="">Select agent</option>
                  {agents.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
                  <option value="__new__">+ Add New</option>
                </select>
              )}
            </div>

            {form.agent && (
              <div className="bg-white/[0.02] border border-white/10 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-400">Agent Rate (KSh/m³)</p>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={form.agentRateOverride} onChange={(e) => {
                      update('agentRateOverride', e.target.checked);
                      if (!e.target.checked) update('agentRate', calcAgentRate(form.agent, form.expectedM3));
                    }} className="accent-blue-500 w-3.5 h-3.5" />
                    <span className="text-[10px] text-gray-500">Override</span>
                  </label>
                </div>
                {form.agentRateOverride ? (
                  <input type="number" value={form.agentRate} onChange={(e) => update('agentRate', e.target.value)} placeholder="Rate per m³" className={inputClass} />
                ) : (
                  <p className="text-lg font-bold text-white">{form.agentRate} <span className="text-xs text-gray-500 font-normal">KSh/m³</span></p>
                )}
                {form.expectedM3 && form.agentRate && (
                  <p className="text-xs text-gray-400">
                    Est. fee: <span className="text-emerald-400 font-medium">KSh {(parseInt(form.agentRate) * parseInt(form.expectedM3)).toLocaleString()}</span>
                    <span className="text-gray-600 ml-1">({form.agentRate} × {form.expectedM3} m³)</span>
                  </p>
                )}
                {!form.expectedM3 && <p className="text-[10px] text-gray-600">Enter expected m³ above to see estimated fee</p>}
              </div>
            )}
          </div>

        <SectionLabel>Other</SectionLabel>
        <div>
          <Label>Source</Label>
          <input type="text" value={form.source} onChange={(e) => update('source', e.target.value)} placeholder="e.g. Repeat client, Word of mouth..." className={inputClass} />
        </div>

        <div>
          <Label>Notes</Label>
          <textarea value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Any notes or special requirements..." rows={3} className={`${inputClass} resize-none`} />
        </div>

        <div className="pt-4 space-y-3">
          <button type="submit" disabled={!canSubmit || submitting} className="w-full py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 disabled:opacity-30 text-white font-medium rounded-lg cursor-pointer shadow-lg shadow-blue-600/20 active:scale-[0.98]">
            {submitting ? 'Creating...' : 'Create Job'}
          </button>
          <button type="button" onClick={onBack} className="w-full py-3 bg-white/5 border border-white/10 text-gray-400 font-medium rounded-lg cursor-pointer hover:text-white active:scale-[0.98]">Cancel</button>
        </div>
      </form>
      <div className="h-6" />
    </div>
  );
}
