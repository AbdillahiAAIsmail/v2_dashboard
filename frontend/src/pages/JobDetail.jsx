import { useState, useEffect } from 'react';
import { updateJob as updateJobApi, deleteJob as deleteJobApi, fetchClients, fetchSites, fetchLocations, fetchSuppliers, fetchPumps, fetchAgents, fetchRateTiers, createAgent, createClient, createSupplier, createSite, updateSite } from '../api';

const projectTypes = ['Residential', 'Apartments', 'Commercial', 'Industrial', 'Infrastructure', 'Institutional'];
const rates = [500, 550, 600];
const editInput = "w-full px-2.5 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40";
const editSelect = "w-full px-2.5 py-2 bg-white/5 border border-white/10 rounded-lg text-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer";

function Field({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-gray-500 text-xs">{label}</p>
      <p className="text-sm mt-0.5 break-words text-gray-200">{value || <span className="text-gray-600">--</span>}</p>
    </div>
  );
}

function Section({ title, children, actions }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between p-4">
        <button onClick={() => setOpen(!open)} className="flex items-center gap-2 cursor-pointer active:scale-[0.99] flex-1">
          <svg className={`w-4 h-4 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
          </svg>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
        </button>
        {actions && <div className="shrink-0 ml-3">{actions}</div>}
      </div>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

export default function JobDetail({ job: initialJob, onBack, onNavigate }) {
  const [job, setJob] = useState(initialJob);
  const [editing, setEditing] = useState(null);
  const [fields, setFields] = useState({});
  const [lookups, setLookups] = useState({ clients: [], sites: [], locations: [], suppliers: [], pumps: [], agents: [], rateTiers: [] });
  const [showNew, setShowNew] = useState({});
  const [newName, setNewName] = useState('');
  const [newAgentPhone, setNewAgentPhone] = useState('');
  const [newAgentRate, setNewAgentRate] = useState('');
  const [newClient, setNewClient] = useState({ contact_name: '', company_name: '', phone: '', location: '' });
  const [newSupplier, setNewSupplier] = useState({ company_name: '', code: '', contact_name: '', phone: '' });
  const [newSite, setNewSite] = useState({ name: '', location: '', google_maps_link: '' });
  const [editingSiteField, setEditingSiteField] = useState(null);
  const [editingSiteValue, setEditingSiteValue] = useState('');

  const calcAgentRate = (agentName, expectedM3) => {
    const agent = lookups.agents.find((a) => a.name === agentName);
    if (agent?.default_rate) return agent.default_rate;
    const m3 = parseInt(expectedM3) || 0;
    const sorted = [...lookups.rateTiers].sort((a, b) => a.min_m3 - b.min_m3);
    let rate = sorted.length ? sorted[0].rate : 20;
    for (const tier of sorted) {
      if (m3 >= tier.min_m3) rate = tier.rate;
    }
    return rate;
  };

  useEffect(() => {
    Promise.all([fetchClients(), fetchSites(), fetchLocations(), fetchSuppliers(), fetchPumps(), fetchAgents(), fetchRateTiers()])
      .then(([c, s, l, sup, p, a, rt]) => setLookups({ clients: c, sites: s, locations: l.map((x) => x.name), suppliers: sup, pumps: p.map((x) => x.name), agents: a, rateTiers: rt }));
  }, []);

  const startEdit = (section, data) => { setEditing(section); setFields(data); setShowNew({}); };
  const cancelEdit = () => { setEditing(null); setFields({}); setShowNew({}); setNewName(''); };

  const saveEdit = async (apiFields) => {
    try {
      const response = await updateJobApi(job.id, apiFields);
      setJob(response);
      setEditing(null);
      setFields({});
    } catch (err) { console.error(err); }
  };

  const handleDelete = async () => {
    if (confirm('Delete this job?')) { await deleteJobApi(job.id); onBack(); }
  };

  const renderDropdown = (label, value, options, onChange, key) => (
    <div>
      <label className="block text-[10px] text-gray-500 mb-1">{label}</label>
      {showNew[key] ? (
        <div className="flex gap-2">
          <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={`New ${label.toLowerCase()}`} className={`${editInput} flex-1`} autoFocus />
          <button type="button" disabled={!newName} onClick={() => { onChange(newName); setNewName(''); setShowNew({}); }} className="px-2.5 py-2 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-xs rounded-lg cursor-pointer active:scale-95 shrink-0">Add</button>
          <button type="button" onClick={() => { setShowNew({}); setNewName(''); }} className="px-2.5 py-2 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95 shrink-0">✕</button>
        </div>
      ) : (
        <select value={value} onChange={(e) => e.target.value === '__new__' ? setShowNew({ [key]: true }) : onChange(e.target.value)} className={editSelect}>
          <option value="">Select</option>
          {options.map((o) => typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.id || o.name} value={o.name}>{o.company_name ? `${o.company_name} (${o.contact_name || o.name})` : (o.contact_name || o.name)}</option>)}
          <option value="__new__">+ Add New</option>
        </select>
      )}
    </div>
  );


  const saveBtn = (onClick) => (
    <div className="flex gap-2 mt-3">
      <button onClick={onClick} className="flex-1 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-95">Save</button>
      <button onClick={cancelEdit} className="px-4 py-2 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95">Cancel</button>
    </div>
  );

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="text-sm text-gray-400 hover:text-white flex items-center gap-1.5 cursor-pointer active:scale-95">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
        Back to Jobs
      </button>

      {/* Header */}
      <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-white">Job #{job.id}</h2>
          <button onClick={handleDelete} className="px-2.5 py-1 text-xs bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg cursor-pointer active:scale-95">Delete</button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div><p className="text-[10px] text-gray-500">Client</p><p className="text-sm text-white font-medium mt-0.5">{job.client || '--'}</p></div>
          <div><p className="text-[10px] text-gray-500">Site</p><p className="text-sm text-white font-medium mt-0.5">{job.site || '--'}</p></div>
          <div><p className="text-[10px] text-gray-500">Location</p><p className="text-sm text-white font-medium mt-0.5">{job.location || '--'}</p></div>
          <div><p className="text-[10px] text-gray-500">Status</p><p className="text-sm text-white font-medium mt-0.5">{job.status}</p></div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {[
          { label: 'm³', expected: job.expected_m3, actual: job.actual_m3 || null, dual: true, format: (e, a) => a ? `~${e}/${a}` : e ? `~${e}/–` : '–/–' },
          { label: 'Start Date', expected: job.expected_start_date, actual: job.actual_start_date, dual: true, format: (e, a) => a ? `${e || '–'}/${a}` : e ? `${e}/–` : '–/–' },
          { label: 'Duration', expected: job.expected_duration, actual: job.end_date && job.actual_start_date ? Math.ceil((new Date(job.end_date) - new Date(job.actual_start_date)) / 86400000) : null, dual: true, format: (e, a) => a != null ? `~${e || '–'}d/${a}d` : e ? `~${e}d/–` : '–/–' },
          { label: 'Mobilization', expected: job.mobilization, dual: false, format: (e) => e != null ? `KSh ${e.toLocaleString()}` : '--' },
          { label: 'Agent Fee', expected: job.agent_rate && job.expected_m3 ? job.agent_rate * job.expected_m3 : null, actual: job.agent_rate && job.actual_m3 ? job.agent_rate * job.actual_m3 : null, dual: true, format: (e, a) => a ? `~${(e||0).toLocaleString()}/${a.toLocaleString()}` : e ? `~KSh ${e.toLocaleString()}/–` : '--' },
        ].map((c) => (
          <div key={c.label} className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-3 text-center">
            <p className="text-gray-500 text-[10px]">{c.label}</p>
            <p className="text-sm font-bold text-gray-300 mt-0.5 truncate">{c.format(c.expected, c.actual)}</p>
            {c.dual && <p className="text-[10px] text-gray-600 mt-0.5">expected/actual</p>}
          </div>
        ))}
      </div>

      {/* Divider */}
      <div className="flex items-center gap-3 pt-2">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        <p className="text-[10px] text-gray-500 uppercase tracking-widest">Job Details</p>
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      {/* Job Information */}
      <Section title="Job Information" actions={editing !== 'info' && <button onClick={() => startEdit('info', { client: job.client || '', site: job.site || '', projectType: job.project_type || '', source: job.source || '', agent: job.agent || '', agentRate: job.agent_rate || '', agentRateOverride: !!job.agent_rate })} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>}>
        {editing === 'info' ? (
          <div className="space-y-3">
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Client</label>
              {showNew.client ? (
                <div className="bg-white/[0.02] border border-white/10 rounded-lg p-2 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input type="text" value={newClient.company_name} onChange={(e) => setNewClient({ ...newClient, company_name: e.target.value })} placeholder="Client company name" className={editInput} autoFocus />
                    <input type="text" value={newClient.contact_name} onChange={(e) => setNewClient({ ...newClient, contact_name: e.target.value })} placeholder="Client contact person" className={editInput} />
                    <input type="tel" value={newClient.phone} onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })} placeholder="Phone (+254...)" className={editInput} />
                    <input type="text" value={newClient.location} onChange={(e) => setNewClient({ ...newClient, location: e.target.value })} placeholder="Location" className={editInput} />
                  </div>
                  <div className="flex gap-2">
                    <button type="button" disabled={!newClient.company_name} onClick={async () => {
                      const created = await createClient(newClient);
                      setLookups((p) => ({ ...p, clients: [...p.clients, created] }));
                      setFields({ ...fields, client: created.company_name });
                      setNewClient({ contact_name: '', company_name: '', phone: '', location: '' }); setShowNew({});
                    }} className="px-2.5 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-xs rounded-lg cursor-pointer active:scale-95">Add</button>
                    <button type="button" onClick={() => { setShowNew({}); setNewClient({ contact_name: '', company_name: '', phone: '', location: '' }); }} className="px-2.5 py-1.5 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95">Cancel</button>
                  </div>
                </div>
              ) : (
                <select value={fields.client} onChange={(e) => e.target.value === '__new__' ? setShowNew({ client: true }) : setFields({ ...fields, client: e.target.value })} className={editSelect}>
                  <option value="">Select</option>
                  {lookups.clients.map((c) => <option key={c.id} value={c.company_name}>{c.contact_name ? `${c.company_name} (${c.contact_name})` : c.company_name}</option>)}
                  <option value="__new__">+ Add New</option>
                </select>
              )}
            </div>
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Site</label>
              {showNew.site ? (
                <div className="bg-white/[0.02] border border-white/10 rounded-lg p-2 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input type="text" value={newSite.name} onChange={(e) => setNewSite({ ...newSite, name: e.target.value })} placeholder="Site name" className={editInput} autoFocus />
                    {showNew.siteLocation ? (
                      <input type="text" value={newSite.location} onChange={(e) => setNewSite({ ...newSite, location: e.target.value })} placeholder="New location name" className={editInput} autoFocus />
                    ) : (
                      <select value={newSite.location} onChange={(e) => e.target.value === '__new__' ? setShowNew({ ...showNew, site: true, siteLocation: true }) : setNewSite({ ...newSite, location: e.target.value })} className={editSelect}>
                        <option value="">Select location</option>
                        {lookups.locations.map((l) => <option key={l} value={l}>{l}</option>)}
                        <option value="__new__">+ Add New</option>
                      </select>
                    )}
                  </div>
                  <input type="url" value={newSite.google_maps_link} onChange={(e) => setNewSite({ ...newSite, google_maps_link: e.target.value })} placeholder="Google Maps link" className={editInput} />
                  <div className="flex gap-2">
                    <button type="button" disabled={!newSite.name || !newSite.location} onClick={async () => {
                      const created = await createSite({ ...newSite, client: fields.client || null });
                      setLookups((p) => ({ ...p, sites: [...p.sites, created] }));
                      setFields({ ...fields, site: created.name });
                      setNewSite({ name: '', location: '', google_maps_link: '' }); setShowNew({});
                    }} className="px-2.5 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-xs rounded-lg cursor-pointer active:scale-95">Add</button>
                    <button type="button" onClick={() => { setShowNew({}); setNewSite({ name: '', location: '', google_maps_link: '' }); }} className="px-2.5 py-1.5 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95">Cancel</button>
                  </div>
                </div>
              ) : (
                <select value={fields.site} onChange={(e) => e.target.value === '__new__' ? setShowNew({ site: true }) : setFields({ ...fields, site: e.target.value })} className={editSelect}>
                  <option value="">Select</option>
                  {lookups.sites.map((s) => <option key={s.id || s.name} value={s.name}>{s.name}</option>)}
                  <option value="__new__">+ Add New</option>
                </select>
              )}
            </div>
            {fields.site && (() => {
              const selectedSite = lookups.sites.find((s) => s.name === fields.site);
              if (!selectedSite) return null;
              const saveSiteField = async (field, value) => {
                const updated = await updateSite(selectedSite.id, { [field]: value || null });
                setLookups((p) => ({ ...p, sites: p.sites.map((s) => s.id === updated.id ? updated : s) }));
                setEditingSiteField(null); setEditingSiteValue('');
              };
              return (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[10px] text-gray-500">Location</label>
                      {editingSiteField !== 'location' && <button type="button" onClick={() => { setEditingSiteField('location'); setEditingSiteValue(selectedSite.location_name || ''); }} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>}
                    </div>
                    {editingSiteField === 'location' ? (
                      <div className="flex gap-2">
                        <input type="text" value={editingSiteValue} onChange={(e) => setEditingSiteValue(e.target.value)} className={editInput} autoFocus />
                        <button type="button" onClick={() => saveSiteField('location', editingSiteValue)} className="px-2.5 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs rounded-lg cursor-pointer active:scale-95 shrink-0">Save</button>
                        <button type="button" onClick={() => setEditingSiteField(null)} className="px-2.5 py-1.5 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95 shrink-0">Cancel</button>
                      </div>
                    ) : (
                      <p className="px-2.5 py-2 bg-white/[0.02] border border-white/5 rounded-lg text-gray-400 text-sm">{selectedSite.location_name || <span className="text-gray-600">Not set</span>}</p>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[10px] text-gray-500">Google Maps Link</label>
                      {editingSiteField !== 'google_maps_link' && <button type="button" onClick={() => { setEditingSiteField('google_maps_link'); setEditingSiteValue(selectedSite.google_maps_link || ''); }} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>}
                    </div>
                    {editingSiteField === 'google_maps_link' ? (
                      <div className="flex gap-2">
                        <input type="url" value={editingSiteValue} onChange={(e) => setEditingSiteValue(e.target.value)} placeholder="Paste link here" className={`${editInput} flex-1`} autoFocus />
                        <button type="button" onClick={() => saveSiteField('google_maps_link', editingSiteValue)} className="px-2.5 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs rounded-lg cursor-pointer active:scale-95 shrink-0">Save</button>
                        <button type="button" onClick={() => setEditingSiteField(null)} className="px-2.5 py-1.5 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95 shrink-0">Cancel</button>
                      </div>
                    ) : (
                      <p className="px-2.5 py-2 bg-white/[0.02] border border-white/5 rounded-lg text-sm">
                        {selectedSite.google_maps_link ? <a href={selectedSite.google_maps_link} target="_blank" rel="noopener noreferrer" className="text-blue-400">View on Maps</a> : <span className="text-gray-600">Not set</span>}
                      </p>
                    )}
                  </div>
                </>
              );
            })()}
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Project Type</label>
              <div className="flex gap-1.5 flex-wrap">
                {projectTypes.map((t) => (
                  <button key={t} type="button" onClick={() => setFields({ ...fields, projectType: fields.projectType === t ? '' : t })}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer active:scale-95 ${fields.projectType === t ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white' : 'bg-white/5 border border-white/10 text-gray-400'}`}
                  >{t}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Source</label>
              <input type="text" value={fields.source} onChange={(e) => setFields({ ...fields, source: e.target.value })} placeholder="e.g. Repeat client, Word of mouth..." className={editInput} />
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">Agent</label>
                  {showNew.agent ? (
                    <div className="bg-white/[0.02] border border-white/10 rounded-lg p-2 space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Agent name" className={editInput} autoFocus />
                        <input type="tel" value={newAgentPhone} onChange={(e) => setNewAgentPhone(e.target.value)} placeholder="Phone (+254...)" className={editInput} />
                        <input type="number" value={newAgentRate} onChange={(e) => setNewAgentRate(e.target.value)} placeholder="Custom fee (KSh/m³)" className={editInput} />
                      </div>
                      <div className="flex gap-2">
                        <button type="button" disabled={!newName} onClick={async () => {
                          const created = await createAgent({ name: newName, phone: newAgentPhone || null, default_rate: newAgentRate ? parseInt(newAgentRate) : null });
                          setLookups((p) => ({ ...p, agents: [...p.agents, created] }));
                          setFields({ ...fields, agent: created.name, agentRate: calcAgentRate(created.name, job.expected_m3), agentRateOverride: false });
                          setNewName(''); setNewAgentPhone(''); setNewAgentRate(''); setShowNew({});
                        }} className="px-2.5 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-xs rounded-lg cursor-pointer active:scale-95">Add</button>
                        <button type="button" onClick={() => { setShowNew({}); setNewName(''); setNewAgentPhone(''); setNewAgentRate(''); }} className="px-2.5 py-1.5 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <select value={fields.agent} onChange={(e) => {
                      if (e.target.value === '__new__') { setShowNew({ agent: true }); return; }
                      const v = e.target.value;
                      const rate = v ? calcAgentRate(v, job.expected_m3) : '';
                      setFields({ ...fields, agent: v, agentRate: rate, agentRateOverride: false });
                    }} className={editSelect}>
                      <option value="">Select</option>
                      {lookups.agents.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
                      <option value="__new__">+ Add New</option>
                    </select>
                  )}
                </div>
                {fields.agent && (
                  <div className="bg-white/[0.02] border border-white/10 rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] text-gray-500">Agent Rate (KSh/m³)</p>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={fields.agentRateOverride} onChange={(e) => {
                          const override = e.target.checked;
                          setFields({ ...fields, agentRateOverride: override, agentRate: override ? fields.agentRate : calcAgentRate(fields.agent, job.expected_m3) });
                        }} className="accent-blue-500 w-3.5 h-3.5" />
                        <span className="text-[10px] text-gray-500">Override</span>
                      </label>
                    </div>
                    {fields.agentRateOverride ? (
                      <input type="number" value={fields.agentRate} onChange={(e) => setFields({ ...fields, agentRate: e.target.value })} placeholder="Rate per m³" className={editInput} />
                    ) : (
                      <p className="text-lg font-bold text-white">{fields.agentRate} <span className="text-xs text-gray-500 font-normal">KSh/m³</span></p>
                    )}
                    {job.expected_m3 && fields.agentRate && (
                      <p className="text-[10px] text-gray-400">Est. fee: <span className="text-emerald-400 font-medium">KSh {(parseInt(fields.agentRate) * job.expected_m3).toLocaleString()}</span></p>
                    )}
                  </div>
                )}
            </div>
            {saveBtn(() => saveEdit({ client: fields.client || null, site: fields.site || null, project_type: fields.projectType || null, source: fields.source || null, agent: fields.agent || null, agent_rate: fields.agentRate ? parseInt(fields.agentRate) : null }))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-3">
            <Field label="Client" value={job.client} />
            <Field label="Site" value={job.site} />
            <Field label="Location" value={job.location} />
            {job.google_maps_link && (
              <div className="min-w-0">
                <p className="text-gray-500 text-xs">Google Maps</p>
                <a href={job.google_maps_link} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-400 mt-0.5 block">View on Maps</a>
              </div>
            )}
            <Field label="Project Type" value={job.project_type} />
            <Field label="Source" value={job.source} />
            <Field label="Agent" value={job.agent} />
            {job.agent_rate > 0 && <Field label="Agent Rate" value={`${job.agent_rate} KSh/m³`} />}
            {job.agent_rate > 0 && job.expected_m3 > 0 && <Field label="Est. Agent Fee" value={`KSh ${(job.agent_rate * job.expected_m3).toLocaleString()}`} />}
          </div>
        )}
      </Section>

      {/* Dates & Estimates */}
      <Section title="Dates & Estimates" actions={editing !== 'dates' && <button onClick={() => startEdit('dates', { expectedStartDate: job.expected_start_date || '', expectedDuration: job.expected_duration || '', expectedM3: job.expected_m3 || '' })} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>}>
        {editing === 'dates' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div><label className="block text-[10px] text-gray-500 mb-1">Expected Start</label><input type="date" value={fields.expectedStartDate} onChange={(e) => setFields({ ...fields, expectedStartDate: e.target.value })} className={editInput} /></div>
              <div><label className="block text-[10px] text-gray-500 mb-1">Expected Duration (days)</label><input type="number" value={fields.expectedDuration} onChange={(e) => setFields({ ...fields, expectedDuration: e.target.value })} className={editInput} /></div>
              <div><label className="block text-[10px] text-gray-500 mb-1">Expected m³</label><input type="number" value={fields.expectedM3} onChange={(e) => setFields({ ...fields, expectedM3: e.target.value })} className={editInput} /></div>
            </div>
            {saveBtn(() => saveEdit({ expected_start_date: fields.expectedStartDate || null, expected_duration: fields.expectedDuration ? parseInt(fields.expectedDuration) : null, expected_m3: fields.expectedM3 ? parseInt(fields.expectedM3) : null }))}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-x-3 gap-y-3">
              <Field label="Expected Start" value={job.expected_start_date} />
              <Field label="Expected Duration" value={job.expected_duration ? `${job.expected_duration} days` : null} />
              <Field label="Expected m³" value={job.expected_m3 ? `${job.expected_m3} m³` : null} />
            </div>
            {(job.actual_start_date || job.end_date || job.actual_m3 > 0) && (
              <div>
                <p className="text-[10px] text-gray-600 uppercase tracking-wide mb-2">Actuals (from logging)</p>
                <div className="grid grid-cols-3 gap-x-3 gap-y-3">
                  <Field label="Actual Start" value={job.actual_start_date} />
                  <Field label="End Date" value={job.end_date} />
                  <Field label="Actual m³" value={job.actual_m3 ? `${job.actual_m3} m³` : null} />
                </div>
              </div>
            )}
          </div>
        )}
      </Section>

      {/* Pumps & Suppliers */}
      <Section title="Pumps & Suppliers" actions={editing !== 'pumps' && <button onClick={() => startEdit('pumps', { pumps: [...(job.pumps || [])], suppliers: [...(job.suppliers || []).map((s) => ({ ...s }))], mobilization: job.mobilization || '' })} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>}>
        {editing === 'pumps' ? (
          <div className="space-y-3">
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Pumps</label>
              <div className="flex gap-1.5 flex-wrap">
                {lookups.pumps.map((p) => (
                  <button key={p} type="button" onClick={() => setFields({ ...fields, pumps: fields.pumps.includes(p) ? fields.pumps.filter((x) => x !== p) : [...fields.pumps, p] })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer active:scale-95 ${fields.pumps.includes(p) ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white' : 'bg-white/5 border border-white/10 text-gray-400'}`}
                  >{p}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-gray-500 mb-2">Suppliers</label>
              {(fields.suppliers || []).map((s, si) => (
                <div key={si} className="bg-white/[0.02] border border-white/10 rounded-lg p-3 mb-2 space-y-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] text-gray-500">Supplier</label>
                    <button type="button" onClick={() => setFields({ ...fields, suppliers: fields.suppliers.filter((_, i) => i !== si) })} className="text-[10px] text-red-400 cursor-pointer">Remove</button>
                  </div>
                  {showNew[`supplier_${si}`] ? (
                    <div className="bg-white/[0.02] border border-white/10 rounded-lg p-2 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input type="text" value={newSupplier.company_name} onChange={(e) => setNewSupplier({ ...newSupplier, company_name: e.target.value })} placeholder="Supplier company name" className={editInput} autoFocus />
                        <input type="text" value={newSupplier.code} onChange={(e) => setNewSupplier({ ...newSupplier, code: e.target.value })} placeholder="Supplier code (e.g. MC)" className={editInput} />
                        <input type="text" value={newSupplier.contact_name} onChange={(e) => setNewSupplier({ ...newSupplier, contact_name: e.target.value })} placeholder="Supplier contact person" className={editInput} />
                        <input type="tel" value={newSupplier.phone} onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })} placeholder="Supplier phone (+254...)" className={editInput} />
                      </div>
                      <div className="flex gap-2">
                        <button type="button" disabled={!newSupplier.company_name} onClick={async () => {
                          const created = await createSupplier(newSupplier);
                          setLookups((p) => ({ ...p, suppliers: [...p.suppliers, created] }));
                          const u = [...fields.suppliers]; u[si] = { ...u[si], name: created.company_name }; setFields({ ...fields, suppliers: u });
                          setNewSupplier({ company_name: '', code: '', contact_name: '', phone: '' }); setShowNew({});
                        }} className="px-2.5 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 disabled:opacity-30 text-white text-xs rounded-lg cursor-pointer active:scale-95">Add</button>
                        <button type="button" onClick={() => { setShowNew({}); setNewSupplier({ company_name: '', code: '', contact_name: '', phone: '' }); }} className="px-2.5 py-1.5 bg-white/5 border border-white/10 text-gray-400 text-xs rounded-lg cursor-pointer active:scale-95">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <select value={s.name} onChange={(e) => e.target.value === '__new__' ? setShowNew({ [`supplier_${si}`]: true }) : (() => { const u = [...fields.suppliers]; u[si] = { ...u[si], name: e.target.value }; setFields({ ...fields, suppliers: u }); })()} className={editSelect}>
                      <option value="">Select supplier</option>
                      {lookups.suppliers.map((sup) => <option key={sup.id} value={sup.company_name}>{sup.company_name}</option>)}
                      <option value="__new__">+ Add New</option>
                    </select>
                  )}
                  <div>
                    <label className="block text-[10px] text-gray-500 mb-1">Rate (KSh/m³)</label>
                    <div className="flex gap-1.5">
                      {rates.map((r) => (
                        <button key={r} type="button" onClick={() => { const u = [...fields.suppliers]; u[si] = { ...u[si], rate: r }; setFields({ ...fields, suppliers: u }); }}
                          className={`flex-1 min-w-0 py-1.5 rounded text-[10px] font-medium cursor-pointer active:scale-95 ${s.rate === r ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white' : 'bg-white/5 border border-white/10 text-gray-400'}`}
                        >{r}</button>
                      ))}
                      <input type="number" value={typeof s.rate === 'number' && !rates.includes(s.rate) ? s.rate : ''} onChange={(e) => { const u = [...fields.suppliers]; u[si] = { ...u[si], rate: e.target.value ? parseInt(e.target.value) : '' }; setFields({ ...fields, suppliers: u }); }} placeholder="Other" className="w-28 shrink-0 px-2 py-1.5 bg-white/5 border border-white/10 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-[10px] text-center" />
                    </div>
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => setFields({ ...fields, suppliers: [...(fields.suppliers || []), { name: '', rate: '' }] })} className="w-full py-2 bg-white/5 border border-dashed border-white/20 text-gray-400 text-xs rounded-lg cursor-pointer hover:text-white active:scale-[0.98]">+ Add Supplier</button>
            </div>
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Mobilization Fee (KSh)</label>
              <div className="flex gap-1.5">
                {[0, 20000].map((v) => (
                  <button key={v} type="button" onClick={() => setFields({ ...fields, mobilization: String(v) })}
                    className={`flex-1 min-w-0 py-1.5 rounded text-[10px] font-medium cursor-pointer active:scale-95 ${String(fields.mobilization) === String(v) ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white' : 'bg-white/5 border border-white/10 text-gray-400'}`}
                  >{v === 0 ? 'None' : `${(v).toLocaleString()}`}</button>
                ))}
                <input type="number" value={fields.mobilization && !['0', '20000'].includes(String(fields.mobilization)) ? fields.mobilization : ''} onChange={(e) => setFields({ ...fields, mobilization: e.target.value || '' })} placeholder="Other" className="w-28 shrink-0 px-2 py-1.5 bg-white/5 border border-white/10 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-[10px] text-center" />
              </div>
              {job.expected_m3 && job.expected_m3 < 50 && (!fields.mobilization || fields.mobilization === '0') && (
                <p className="text-[10px] text-red-400/80 mt-1">Expected m³ is under 50 — mobilization fee is usually charged</p>
              )}
              {job.expected_m3 && job.expected_m3 >= 50 && fields.mobilization && fields.mobilization !== '0' && (
                <p className="text-[10px] text-yellow-400/80 mt-1">Expected m³ is 50+ — mobilization fee is usually not needed</p>
              )}
            </div>
            {saveBtn(() => saveEdit({ pumps: fields.pumps, mobilization: fields.mobilization ? parseInt(fields.mobilization) : 0, suppliers: (fields.suppliers || []).filter((s) => s.name).map((s) => ({ name: s.name, rate: s.rate || null })) }))}
          </div>
        ) : (
          <>
            {job.pumps?.length > 0 && (
              <div className="mb-3">
                <p className="text-gray-500 text-xs">Pumps</p>
                <div className="flex gap-1.5 mt-1 flex-wrap">
                  {job.pumps.map((p) => <span key={p} className="text-xs px-2 py-0.5 bg-white/5 border border-white/10 rounded text-gray-300 font-medium">{p}</span>)}
                </div>
              </div>
            )}
            {job.suppliers?.length > 0 ? (
              <div className="space-y-2">
                {job.suppliers.map((s) => (
                  <div key={s.name} className="bg-white/[0.02] rounded-lg p-3">
                    <p className="text-sm text-white font-medium">{s.name}</p>
                    <p className="text-xs text-gray-400 mt-1">{s.rate ? `KSh ${s.rate}/m³` : 'Rate not set'}</p>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-gray-600">No suppliers assigned</p>}
            <div className="mt-3">
              <Field label="Mobilization Fee" value={`KSh ${(job.mobilization || 0).toLocaleString()}`} />
            </div>
          </>
        )}
      </Section>

      {/* Site Contact */}
      <Section title="Site Contact" actions={editing !== 'contact' && <button onClick={() => startEdit('contact', { siteContact: job.site_contact || '', sitePhone: job.site_phone || '' })} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>}>
        {editing === 'contact' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-[10px] text-gray-500 mb-1">Contact Person</label><input type="text" value={fields.siteContact} onChange={(e) => setFields({ ...fields, siteContact: e.target.value })} className={editInput} /></div>
              <div><label className="block text-[10px] text-gray-500 mb-1">Phone</label><input type="tel" value={fields.sitePhone} onChange={(e) => setFields({ ...fields, sitePhone: e.target.value })} className={editInput} /></div>
            </div>
            {saveBtn(() => saveEdit({ site_contact: fields.siteContact || null, site_phone: fields.sitePhone || null }))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-3">
            <Field label="Contact Person" value={job.site_contact} />
            <div className="min-w-0">
              <p className="text-gray-500 text-xs">Phone</p>
              {job.site_phone ? <a href={`tel:${job.site_phone}`} className="text-sm text-blue-400 mt-0.5 block">{job.site_phone}</a> : <p className="text-sm text-gray-600 mt-0.5">--</p>}
            </div>
          </div>
        )}
      </Section>

      {/* Notes */}
      <Section title="Notes" actions={editing !== 'notes' && <button onClick={() => startEdit('notes', { notes: job.notes || '' })} className="px-2.5 py-1 text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>}>
        {editing === 'notes' ? (
          <div className="space-y-3">
            <textarea value={fields.notes} onChange={(e) => setFields({ ...fields, notes: e.target.value })} rows={3} className={`${editInput} resize-none`} placeholder="Add notes..." />
            {saveBtn(() => saveEdit({ notes: fields.notes || null }))}
          </div>
        ) : (
          <p className="text-sm text-gray-300 leading-relaxed">{job.notes || <span className="text-gray-600">No notes</span>}</p>
        )}
      </Section>

      {onNavigate && (
        <button onClick={() => onNavigate('logging', { jobId: job.id })} className="w-full py-3 bg-gradient-to-r from-emerald-600 to-blue-600 text-white font-medium rounded-xl shadow-lg shadow-emerald-600/20 active:scale-[0.98] cursor-pointer">
          Go to Logging
        </button>
      )}

      <div className="h-6" />
    </div>
  );
}
