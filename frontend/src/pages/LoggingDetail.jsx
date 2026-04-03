import { useState, useEffect, useRef } from 'react';
import { fetchJob, fetchJobDays, createJobDay, createEvent, updateEvent, deleteEvent, deleteDay, fetchEmployees, fetchInventory, updateJob } from '../api';

const inputClass = "w-full px-2.5 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40";
const selectClass = "w-full px-2.5 py-2 bg-white/5 border border-white/10 rounded-lg text-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer";
const gauges = ['Empty', '1/4', 'Half', '3/4', 'Full'];
const gaugeOrder = { 'Empty': 0, '1/4': 1, 'Half': 2, '3/4': 3, 'Full': 4 };
const costCategories = ['Food', 'Transport', 'Repairs', 'Equipment', 'Accommodation', 'Other'];
const allLocations = ['A1', 'A2', 'A3', 'A4', 'S1', 'Yard'];

const eventColors = {
  truck: { dot: 'bg-blue-400', bg: 'bg-blue-500/10 border-blue-500/20', text: 'text-blue-400', label: 'Truck' },
  fuel: { dot: 'bg-amber-400', bg: 'bg-amber-500/10 border-amber-500/20', text: 'text-amber-400', label: 'Fuel' },
  cost: { dot: 'bg-cyan-400', bg: 'bg-cyan-500/10 border-cyan-500/20', text: 'text-cyan-400', label: 'Cost' },
  incident: { dot: 'bg-red-400', bg: 'bg-red-500/10 border-red-500/20', text: 'text-red-400', label: 'Incident' },
  equipment_transfer: { dot: 'bg-purple-400', bg: 'bg-purple-500/10 border-purple-500/20', text: 'text-purple-400', label: 'Transfer' },
  day_start: { dot: 'bg-green-400', bg: 'bg-green-500/10 border-green-500/20', text: 'text-green-400', label: 'Start' },
  day_end: { dot: 'bg-orange-400', bg: 'bg-orange-500/10 border-orange-500/20', text: 'text-orange-400', label: 'End' },
};

const statusColors = {
  'Created': 'bg-gray-500/20 text-gray-400',
  'In Progress': 'bg-blue-500/20 text-blue-400',
  'Completed': 'bg-emerald-500/20 text-emerald-400',
  'Invoiced': 'bg-purple-500/20 text-purple-400',
  'Closed': 'bg-gray-500/20 text-gray-500',
};

// --- Parsers ---
function parseTruckBreakdown(text) {
  const lines = text.split('\n').filter((l) => l.trim());
  return lines.map((line) => {
    const timeMatch = line.match(/(\d{1,2}[:.]\d{2})\s*(am|pm)?/i);
    const m3Match = line.match(/(\d+)\s*m[³3]/i);
    const plateMatch = line.match(/\b([A-Z]{2,3}\s*\d{2,4}\s*[A-Z]{0,2})\b/i);

    let time = timeMatch ? timeMatch[1].replace('.', ':') : '';
    if (timeMatch && timeMatch[2]) {
      let [h, m] = time.split(':').map(Number);
      if (timeMatch[2].toLowerCase() === 'pm' && h < 12) h += 12;
      if (timeMatch[2].toLowerCase() === 'am' && h === 12) h = 0;
      time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    return {
      time,
      m3: m3Match ? parseInt(m3Match[1]) : 0,
      plate: plateMatch ? plateMatch[1].toUpperCase() : '',
    };
  }).filter((t) => t.m3 > 0);
}

function parseCrewAttendance(text, employees) {
  const lines = text.split('\n').filter((l) => l.trim());
  return lines.map((line) => {
    const timeMatch = line.match(/(\d{1,2}[:.]\d{2})\s*(am|pm)?/i);
    let arrived_at = timeMatch ? timeMatch[1].replace('.', ':') : '';
    if (timeMatch && timeMatch[2]) {
      let [h, m] = arrived_at.split(':').map(Number);
      if (timeMatch[2].toLowerCase() === 'pm' && h < 12) h += 12;
      if (timeMatch[2].toLowerCase() === 'am' && h === 12) h = 0;
      arrived_at = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    const words = line.replace(/\d{1,2}[:.]\d{2}\s*(am|pm)?/gi, '').trim().split(/\s+/);
    const firstName = words[0]?.toLowerCase();

    const match = employees.find((e) => e.name.toLowerCase().startsWith(firstName));
    return match ? { employee_id: match.id, name: match.name, role: match.role, pump_name: match.pump_name, arrived_at } : null;
  }).filter(Boolean);
}

function TimelineNode({ color, time, children, isFirst, isLast }) {
  return (
    <div className="relative flex gap-3 items-start">
      <div className="flex flex-col items-center shrink-0 w-5">
        <div className={`w-2.5 h-2.5 rounded-full ${color} relative z-10 ring-2 ring-gray-950 mt-1.5`} />
        {!isLast && <div className="w-px flex-1 bg-white/10" />}
      </div>
      <div className="flex-1 pb-3 min-w-0">
        {time && <span className="text-[10px] text-gray-600 block mb-0.5">{time}</span>}
        {children}
      </div>
    </div>
  );
}

export default function LoggingDetail({ job, onBack, initialDayNumber, onNavigate }) {
  const [jobData, setJobData] = useState(job);
  const [days, setDays] = useState([]);
  const [activeDay, setActiveDay] = useState(null);
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState([]);
  const [inventory, setInventory] = useState([]);

  // Multi-pump support
  const allPumps = jobData.pumps || [];
  const isMultiPump = allPumps.length > 1;

  // Start Day state - fuel_gauges is per-pump: { A1: 'Full', A2: 'Full' }
  const [startForm, setStartForm] = useState({ fuel_gauges: {}, crew: [], showPaste: false, pasteText: '' });
  const [startSaved, setStartSaved] = useState(false);

  // End Day state - pumps is per-pump: { A1: { fuel_gauge, engine_hours, equipment }, ... }
  const [endForm, setEndForm] = useState({ pumps: {} });
  const [endSaved, setEndSaved] = useState(false);

  // Event form state
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventType, setEventType] = useState('');
  const [eventForm, setEventForm] = useState({});
  const [eventError, setEventError] = useState(null);
  const [truckPasteText, setTruckPasteText] = useState('');
  const [truckPreview, setTruckPreview] = useState(null);
  const [showTruckPaste, setShowTruckPaste] = useState(false);
  const [expandedTrucks, setExpandedTrucks] = useState(new Set());

  // Expanded timeline nodes
  const [expandedStart, setExpandedStart] = useState(false);
  const [expandedEnd, setExpandedEnd] = useState(false);

  // Confirm dialog state
  const [confirmDialog, setConfirmDialog] = useState(null);

  // Stat card expand states
  const [expandRevenue, setExpandRevenue] = useState(false);
  const [expandCosts, setExpandCosts] = useState(false);
  const [expandProfit, setExpandProfit] = useState(false);

  // Ref for auto-scrolling to event form
  const eventFormRef = useRef(null);
  const startFormRef = useRef(null);
  useEffect(() => {
    if (showEventForm && eventFormRef.current) {
      eventFormRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [showEventForm]);
  useEffect(() => {
    if (activeDay && !startSaved && startFormRef.current) {
      startFormRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeDay, startSaved]);

  // Editing state
  const [editingEvent, setEditingEvent] = useState(null);

  const loadData = async () => {
    try {
    const [j, d, emp, inv] = await Promise.all([
      fetchJob(job.id),
      fetchJobDays(job.id),
      fetchEmployees(null, 'Active'),
      fetchInventory(),
    ]);
    setJobData(j);
    setDays(d);
    setEmployees(emp);
    setInventory(inv);
    setLoading(false);
    if (d.length > 0 && !activeDay) {
      if (initialDayNumber) {
        const targetDay = d.find((day) => day.day_number === initialDayNumber);
        setActiveDay(targetDay ? targetDay.id : d[d.length - 1].id);
      } else {
        setActiveDay(d[d.length - 1].id);
      }
    }
    } catch (err) {
      console.error('[LoggingDetail] loadData error:', err);
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  // Get current day data
  const currentDay = days.find((d) => d.id === activeDay);
  const dayEvents = currentDay?.events || [];
  // For multi-pump: find start/end events per pump
  const pumpStartEvents = {};
  const pumpEndEvents = {};
  allPumps.forEach(p => {
    pumpStartEvents[p] = dayEvents.find(e => e.type === 'day_start' && e.data?.pump === p);
    pumpEndEvents[p] = dayEvents.find(e => e.type === 'day_end' && e.data?.pump === p);
  });
  // Single-pump backward compat (old events without pump field)
  if (!isMultiPump && allPumps[0]) {
    if (!pumpStartEvents[allPumps[0]]) pumpStartEvents[allPumps[0]] = dayEvents.find(e => e.type === 'day_start');
    if (!pumpEndEvents[allPumps[0]]) pumpEndEvents[allPumps[0]] = dayEvents.find(e => e.type === 'day_end');
  }
  const allPumpsStarted = allPumps.length > 0 && allPumps.every(p => pumpStartEvents[p]);
  const allPumpsEnded = allPumps.length > 0 && allPumps.every(p => pumpEndEvents[p]);
  const dayStartEvent = pumpStartEvents[allPumps[0]]; // representative for display
  const dayEndEvent = pumpEndEvents[allPumps[0]];
  const timelineEvents = dayEvents.filter((e) => e.type !== 'day_start' && e.type !== 'day_end');

  // Get previous day's end fuel gauges for auto-fill (per pump)
  const currentDayObj = days.find((d) => d.id === activeDay);
  const currentDayIdx = days.indexOf(currentDayObj);
  const prevDay = currentDayIdx > 0 ? days[currentDayIdx - 1] : null;
  const prevEndFuels = {};
  allPumps.forEach(p => {
    const pe = prevDay?.events?.find(e => e.type === 'day_end' && e.data?.pump === p) || prevDay?.events?.find(e => e.type === 'day_end');
    prevEndFuels[p] = pe?.data?.fuel_gauge;
  });

  // Init start form when day changes
  useEffect(() => {
    if (!activeDay) return;
    if (allPumpsStarted) {
      setStartSaved(true);
      // Build crew->pump mapping from per-pump start events
      const crewPumpMap = {};
      allPumps.forEach(p => {
        (pumpStartEvents[p]?.data?.crew || []).forEach(c => { crewPumpMap[c.id] = p; });
      });
      const allSavedCrew = allPumps.flatMap(p => pumpStartEvents[p]?.data?.crew || []);
      const savedIds = new Set(allSavedCrew.map(c => c.id));
      const mergedCrew = employees.map((e) => {
        const saved = allSavedCrew.find((c) => c.id === e.id);
        return { id: e.id, name: e.name, role: e.role, pump_name: e.pump_name, arrived_at: saved?.arrived_at || '', selected: savedIds.has(e.id), assignedPump: crewPumpMap[e.id] || null };
      });
      const fuel_gauges = {};
      allPumps.forEach(p => { fuel_gauges[p] = pumpStartEvents[p]?.data?.fuel_gauge || 'Full'; });
      setStartForm({
        fuel_gauges,
        crew: mergedCrew,
        start_time: dayStartEvent?.time || '',
        start_date: dayStartEvent?.data?.start_date || '',
        showPaste: false, pasteText: '',
      });
    } else {
      setStartSaved(false);
      const pumpSet = new Set(allPumps);
      const defaultCrew = employees.map((e) => ({ id: e.id, name: e.name, role: e.role, pump_name: e.pump_name, arrived_at: '', selected: pumpSet.has(e.pump_name), assignedPump: pumpSet.has(e.pump_name) ? e.pump_name : null }));
      const now = new Date();
      const fuel_gauges = {};
      allPumps.forEach(p => { fuel_gauges[p] = prevEndFuels[p] || 'Full'; });
      // Auto-increment date from previous day
      let defaultDate = now.toISOString().split('T')[0];
      if (prevDay?.date) {
        const prev = new Date(prevDay.date + 'T12:00:00');
        prev.setDate(prev.getDate() + 1);
        defaultDate = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-${String(prev.getDate()).padStart(2, '0')}`;
      }
      setStartForm({
        fuel_gauges,
        crew: defaultCrew,
        start_time: now.toTimeString().slice(0, 5),
        start_date: defaultDate,
        showPaste: false, pasteText: '',
      });
    }
    if (allPumpsEnded) {
      setEndSaved(true);
      const pumps = {};
      allPumps.forEach(p => {
        const pe = pumpEndEvents[p];
        pumps[p] = {
          fuel_gauge: pe?.data?.fuel_gauge || 'Empty',
          engine_hours: pe?.data?.engine_hours || '',
          equipment: pe?.data?.equipment || [],
        };
      });
      setEndForm({ pumps });
    } else {
      setEndSaved(false);
      const pumps = {};
      allPumps.forEach(p => {
        // Get previous day's actual counts for this pump
        const prevDayEnd = prevDay?.events?.find(e => e.type === 'day_end' && (e.data?.pump === p || (!isMultiPump && !e.data?.pump)));
        const prevActuals = {};
        if (prevDayEnd?.data?.equipment) {
          prevDayEnd.data.equipment.forEach(eq => { prevActuals[eq.item] = parseInt(eq.actual) || 0; });
        }

        // Compute today's net transfers for this pump
        const todayTransfers = {};
        (currentDay?.events || []).filter(e => e.type === 'equipment_transfer').forEach(e => {
          const item = e.data?.item;
          if (!item) return;
          if (e.data.to === p) todayTransfers[item] = (todayTransfers[item] || 0) + (e.data.qty || 0);
          if (e.data.from === p) todayTransfers[item] = (todayTransfers[item] || 0) - (e.data.qty || 0);
        });

        const pumpInv = inventory.filter((r) => r.pump_name === p);
        pumps[p] = {
          fuel_gauge: 'Empty',
          engine_hours: '',
          equipment: pumpInv.map((r) => {
            const hasPrevActual = prevActuals[r.item] !== undefined;
            const expected = hasPrevActual
              ? prevActuals[r.item] + (todayTransfers[r.item] || 0)
              : r.qty + (todayTransfers[r.item] || 0);
            return { item: r.item, expected, actual: '' };
          }),
        };
      });
      setEndForm({ pumps });
    }
  }, [activeDay, days, employees, inventory, jobData]);

  const handleStartDay = async () => {
    const newDayNum = days.length + 1;
    let dayDate;
    const lastDayDate = days.length > 0 ? days[days.length - 1].date : null;
    if (lastDayDate) {
      const prev = new Date(lastDayDate + 'T12:00:00');
      prev.setDate(prev.getDate() + 1);
      dayDate = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-${String(prev.getDate()).padStart(2, '0')}`;
    } else {
      const now = new Date();
      dayDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }
    const day = await createJobDay(job.id, { day_number: newDayNum, date: dayDate });
    const newDayId = day.id;
    await loadData();
    setActiveDay(newDayId);
  };

  const handleFinishJob = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      await updateJob(job.id, { status: 'Completed', end_date: today });
      await loadData();
    } catch (e) { alert(e?.message || 'Failed to finish job'); }
  };

  const handleCancelDay = async () => {
    if (!activeDay) return;
    await deleteDay(activeDay);
    await loadData();
    const prevDay = days.length > 1 ? days[days.length - 2] : null;
    setActiveDay(prevDay?.id || null);
  };

  const saveStartDay = async () => {
    try {
      for (const pump of allPumps) {
        const pumpCrew = startForm.crew.filter((c) => c.selected !== false && c.assignedPump === pump).map((c) => ({ id: c.id, name: c.name, arrived_at: c.arrived_at || '' }));
        const ev = {
          type: 'day_start',
          time: startForm.start_time || new Date().toTimeString().slice(0, 5),
          title: `Day Started`,
          detail: `Fuel: ${startForm.fuel_gauges[pump] || 'Full'}, Crew: ${pumpCrew.length} present`,
          data: { fuel_gauge: startForm.fuel_gauges[pump] || 'Full', crew: pumpCrew, start_date: startForm.start_date, pump },
        };
        if (pumpStartEvents[pump]) {
          await updateEvent(pumpStartEvents[pump].id, ev);
        } else {
          await createEvent(activeDay, ev);
        }
      }
      await loadData();
      setStartSaved(true);
    } catch (e) { alert(e?.message || 'Failed to save start of day'); }
  };

  const saveEndDay = async () => {
    try {
      for (const pump of allPumps) {
        const pumpEnd = endForm.pumps[pump] || {};
        const equipment = (pumpEnd.equipment || []).map((eq) => ({
          item: eq.item,
          expected: eq.expected,
          actual: parseInt(eq.actual) || 0,
        }));
        const hasDiscrepancies = equipment.some((eq) => eq.expected !== eq.actual);
        const ev = {
          type: 'day_end',
          time: new Date().toTimeString().slice(0, 5),
          title: `Day Ended`,
          detail: `Engine: ${pumpEnd.engine_hours || 0}hrs, Fuel: ${pumpEnd.fuel_gauge || 'Empty'}${hasDiscrepancies ? ' — Equipment discrepancies found' : ''}`,
          data: { fuel_gauge: pumpEnd.fuel_gauge || 'Empty', engine_hours: parseInt(pumpEnd.engine_hours) || 0, pump, equipment, has_discrepancies: hasDiscrepancies },
        };
        if (pumpEndEvents[pump]) {
          await updateEvent(pumpEndEvents[pump].id, ev);
        } else {
          await createEvent(activeDay, ev);
        }
      }
      await loadData();
      setEndSaved(true);
      setShowEventForm(false);
      setEditingEvent(null);
    } catch (e) { alert(e?.message || 'Failed to save end of day'); }
  };

  const handlePasteAttendance = () => {
    const parsed = parseCrewAttendance(startForm.pasteText, employees);
    const updatedCrew = startForm.crew.map((c) => {
      const match = parsed.find((p) => p.employee_id === c.id);
      return match ? { ...c, selected: true, arrived_at: match.arrived_at || c.arrived_at } : { ...c, selected: false };
    });
    parsed.forEach((p) => {
      if (!updatedCrew.find((c) => c.id === p.employee_id)) {
        updatedCrew.push({ id: p.employee_id, name: p.name, role: p.role, pump_name: p.pump_name, arrived_at: p.arrived_at, selected: true });
      }
    });
    setStartForm({ ...startForm, crew: updatedCrew, showPaste: false, pasteText: '' });
  };

  const handleTruckParse = () => {
    const parsed = parseTruckBreakdown(truckPasteText);
    setTruckPreview(parsed);
  };

  const saveEvent = async () => {
    try {
      setEventError(null);
      let ev = { type: eventType, time: eventForm.time || new Date().toTimeString().slice(0, 5) };
      if (eventType === 'truck') {
        const m3 = parseInt(eventForm.m3) || 0;
        const trucks = truckPreview?.length ? truckPreview : undefined;
        ev.title = `${eventForm.supplier || ''} — ${m3} m³`;
        ev.detail = trucks ? `${trucks.length} truck${trucks.length !== 1 ? 's' : ''}` : '';
        ev.data = { supplier: eventForm.supplier, m3, ...(trucks && { trucks }) };
        setTruckPasteText('');
        setTruckPreview(null);
        setShowTruckPaste(false);
      } else if (eventType === 'fuel') {
        ev.title = `Refuel — ${eventForm.litres || 0}L`;
        ev.detail = eventForm.cost ? `KSh ${parseInt(eventForm.cost).toLocaleString()}` : '';
        ev.data = { pump: eventForm.pump || allPumps[0], litres: parseInt(eventForm.litres) || 0, cost: parseInt(eventForm.cost) || 0 };
      } else if (eventType === 'cost') {
        ev.title = `${eventForm.category || 'Expense'}`;
        ev.detail = `KSh ${parseInt(eventForm.amount || 0).toLocaleString()}${eventForm.note ? ` — ${eventForm.note}` : ''}`;
        ev.data = { category: eventForm.category, amount: parseInt(eventForm.amount) || 0, note: eventForm.note };
      } else if (eventType === 'incident') {
        ev.title = eventForm.title || 'Incident';
        ev.detail = eventForm.details || '';
        ev.data = { title: eventForm.title, pump: eventForm.pump || allPumps[0], details: eventForm.details };
      } else if (eventType === 'equipment_transfer') {
        ev.title = `${eventForm.qty || 0}× ${eventForm.item || ''} ${eventForm.from || ''} → ${eventForm.to || ''}`;
        ev.detail = eventForm.reason || '';
        ev.data = { item: eventForm.item, qty: parseInt(eventForm.qty) || 0, from: eventForm.from || allPumps[0], to: eventForm.to, reason: eventForm.reason };
      }
      if (editingEvent) {
        await updateEvent(editingEvent.id, ev);
      } else {
        await createEvent(activeDay, ev);
      }
      setShowEventForm(false);
      setEventType('');
      setEventForm({});
      setEditingEvent(null);
      await loadData();
    } catch (e) { setEventError(e?.message || 'Failed to save event'); }
  };

  const handleEditEvent = (ev) => {
    setEditingEvent(ev);
    setEventType(ev.type);
    if (ev.type === 'truck') {
      setEventForm({ supplier: ev.data?.supplier, m3: ev.data?.m3 });
      if (ev.data?.trucks?.length) { setTruckPreview(ev.data.trucks); setShowTruckPaste(true); }
      else { setTruckPreview(null); setShowTruckPaste(false); }
    } else if (ev.type === 'fuel') {
      setEventForm({ litres: ev.data?.litres, cost: ev.data?.cost, time: ev.time });
    } else if (ev.type === 'cost') {
      setEventForm({ category: ev.data?.category, amount: ev.data?.amount, note: ev.data?.note });
    } else if (ev.type === 'incident') {
      setEventForm({ title: ev.data?.title, pump: ev.data?.pump, details: ev.data?.details });
    } else if (ev.type === 'equipment_transfer') {
      setEventForm({ item: ev.data?.item, qty: ev.data?.qty, from: ev.data?.from, to: ev.data?.to });
    }
    setShowEventForm(true);
  };

  const handleDeleteEvent = async (eventId) => {
    await deleteEvent(eventId);
    await loadData();
  };

  // Running totals (current day)
  const totalM3 = timelineEvents.filter((e) => e.type === 'truck').reduce((s, e) => s + (e.data?.m3 || 0), 0);
  const totalFuelCost = timelineEvents.filter((e) => e.type === 'fuel').reduce((s, e) => s + (e.data?.cost || 0), 0);
  const totalExpenses = timelineEvents.filter((e) => e.type === 'cost').reduce((s, e) => s + (e.data?.amount || 0), 0);

  // Running totals (all days)
  const allEvents = days.flatMap((d) => d.events || []);
  const actualM3 = allEvents.filter((e) => e.type === 'truck').reduce((s, e) => s + (e.data?.m3 || 0), 0);
  const actualFuelCost = allEvents.filter((e) => e.type === 'fuel').reduce((s, e) => s + (e.data?.cost || 0), 0);
  const actualStartDate = days.length > 0 ? days[0].date : null;

  // Cost breakdown by category
  const costsByCategory = {};
  allEvents.filter((e) => e.type === 'cost').forEach((e) => {
    const cat = e.data?.category || 'Other';
    costsByCategory[cat] = (costsByCategory[cat] || 0) + (e.data?.amount || 0);
  });
  const agentFee = jobData.agent_rate ? jobData.agent_rate * actualM3 : 0;
  const totalCosts = actualFuelCost + Object.values(costsByCategory).reduce((s, v) => s + v, 0) + agentFee;

  // Revenue
  const mobilization = jobData.mobilization || 0;
  const supplierRates = {};
  (jobData.suppliers || []).forEach((s) => { if (s.rate) supplierRates[s.name] = s.rate; });
  const revenueBySupplier = {};
  allEvents.filter((e) => e.type === 'truck').forEach((e) => {
    const name = e.data?.supplier || 'Unknown';
    const rate = supplierRates[name] || 0;
    const m3 = e.data?.m3 || 0;
    if (!revenueBySupplier[name]) revenueBySupplier[name] = { m3: 0, revenue: 0, rate };
    revenueBySupplier[name].m3 += m3;
    revenueBySupplier[name].revenue += m3 * rate;
  });
  const truckRevenue = Object.values(revenueBySupplier).reduce((s, v) => s + v.revenue, 0);
  const totalRevenue = mobilization + truckRevenue;

  // Equipment discrepancy summary
  const equipmentIssues = [];
  allEvents.filter(e => e.type === 'day_end').forEach(e => {
    const pump = e.data?.pump || allPumps[0];
    (e.data?.equipment || []).forEach(eq => {
      const actual = parseInt(eq.actual) || 0;
      if (eq.expected !== actual) {
        equipmentIssues.push({ pump, item: eq.item, expected: eq.expected, actual, diff: eq.expected - actual });
      }
    });
  });
  const hasEquipmentIssues = equipmentIssues.length > 0;
  const hasAnyEndDay = allEvents.some(e => e.type === 'day_end');

  // Fuel overnight warnings (per pump)
  const fuelWarnings = !startSaved ? allPumps.filter(p => {
    const prev = prevEndFuels[p];
    const curr = startForm.fuel_gauges[p];
    return prev && curr && gaugeOrder[curr] < gaugeOrder[prev];
  }).map(p => `${isMultiPump ? p + ': ' : ''}Fuel dropped overnight: ${prevEndFuels[p]} → ${startForm.fuel_gauges[p]}`) : [];

  if (loading) return <div className="text-gray-500 text-sm text-center py-12">Loading...</div>;

  // Day state
  const lastDay = days.length > 0 ? days[days.length - 1] : null;
  const canStartDay = !lastDay || allPumps.every(p =>
    lastDay.events?.some(e => e.type === 'day_end' && (!isMultiPump || e.data?.pump === p))
  );
  const canLogEvents = allPumpsStarted && !allPumpsEnded;
  const pastExpected = jobData.expected_duration && days.length >= jobData.expected_duration;
  const jobFinished = jobData.status === 'Completed' || jobData.status === 'Invoiced' || jobData.status === 'Closed';

  // TimelineNode moved outside component to prevent re-mount on state change

  // Crew toggle button
  const crewToggle = (c, selOn, selOff) => (
    <button key={c.id} onClick={() => {
      setStartForm({ ...startForm, crew: startForm.crew.map((x) => x.id === c.id ? { ...x, selected: !x.selected } : x) });
    }} className={`px-2 py-1 text-[10px] rounded-lg border cursor-pointer transition-all ${c.selected ? selOn : selOff}`}>
      {c.name.split(' ')[0]}{c.arrived_at ? ` ${c.arrived_at}` : ''}
    </button>
  );

  // Crew groups - group by assignedPump
  const jobPumpSet = new Set(allPumps);
  const crewByPump = {};
  allPumps.forEach(p => { crewByPump[p] = []; });
  const unassignedCrew = [];
  startForm.crew.forEach(c => {
    if (c.assignedPump && jobPumpSet.has(c.assignedPump)) {
      crewByPump[c.assignedPump].push(c);
    } else {
      unassignedCrew.push(c);
    }
  });
  const unassignedByPump = {};
  unassignedCrew.forEach((c) => { const key = c.pump_name || 'Other'; (unassignedByPump[key] = unassignedByPump[key] || []).push(c); });

  return (
    <div className={`space-y-4 ${canLogEvents ? 'pb-24' : ''}`}>
      {/* ===== JOB INFO & STATS ===== */}
      <div className="bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="text-gray-500 hover:text-white cursor-pointer active:scale-95 shrink-0">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
            </button>
            <h2 className="text-lg font-semibold text-white">Job #{job.id}</h2>
          </div>
          <span className={`text-[10px] px-2 py-0.5 rounded-full ${statusColors[jobData.status] || statusColors['Created']}`}>{jobData.status}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div><p className="text-[10px] text-gray-500">Client</p><p className="text-sm text-white font-medium mt-0.5">{jobData.client || '--'}</p></div>
          <div><p className="text-[10px] text-gray-500">Site</p><p className="text-sm text-white font-medium mt-0.5">{jobData.site || '--'}</p></div>
          <div><p className="text-[10px] text-gray-500">Location</p><p className="text-sm text-white font-medium mt-0.5">{jobData.location || '--'}</p></div>
          <div><p className="text-[10px] text-gray-500">Pump</p><p className="text-sm text-white font-medium mt-0.5">{jobData.pumps?.join(', ') || '--'}</p></div>
        </div>

        <div className="h-px bg-white/5" />

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5 text-center">
            <p className="text-gray-500 text-[10px]">m³</p>
            <p className="text-sm font-bold text-gray-300 mt-0.5">{jobData.expected_m3 || '--'} / {actualM3 || '--'}</p>
            <p className="text-[10px] text-gray-600 mt-0.5">expected / actual</p>
          </div>
          <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5 text-center">
            <p className="text-gray-500 text-[10px]">Start Date</p>
            <p className="text-sm font-bold text-gray-300 mt-0.5">{actualStartDate || jobData.expected_start_date || '--'}</p>
            <p className="text-[10px] text-gray-600 mt-0.5">Day {days.length}{jobData.expected_duration ? ` / ${jobData.expected_duration}d` : ''}</p>
          </div>
          <div className={`rounded-lg p-2.5 text-center ${onNavigate && hasAnyEndDay ? 'cursor-pointer hover:bg-white/[0.05]' : ''} transition-colors ${hasEquipmentIssues ? 'bg-red-500/5 border border-red-500/20' : hasAnyEndDay ? 'bg-emerald-500/5 border border-emerald-500/20' : 'bg-white/[0.03] border border-white/5'}`}
            onClick={onNavigate && hasAnyEndDay ? () => onNavigate('inventory', null) : undefined}>
            <p className={`text-[10px] ${hasEquipmentIssues ? 'text-red-400' : hasAnyEndDay ? 'text-emerald-400' : 'text-gray-500'}`}>Equipment</p>
            <p className={`text-sm font-bold mt-0.5 ${hasEquipmentIssues ? 'text-red-400' : hasAnyEndDay ? 'text-emerald-400' : 'text-gray-500'}`}>
              {!hasAnyEndDay ? '--' : hasEquipmentIssues ? `${equipmentIssues.length} short` : 'All Clear'}
            </p>
            {hasEquipmentIssues && (
              <div className="mt-1.5 space-y-0.5">
                {equipmentIssues.map((eq, i) => (
                  <p key={i} className="text-[9px] text-red-400/70">{isMultiPump ? `${eq.pump}: ` : ''}{eq.diff}x {eq.item}</p>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5 cursor-pointer hover:bg-white/[0.05] transition-colors text-center" onClick={(e) => { e.stopPropagation(); setExpandRevenue(!expandRevenue); }}>
            <p className="text-[10px] text-gray-500">Revenue <span className="text-gray-600">{expandRevenue ? '▾' : '▸'}</span></p>
            <p className="text-sm font-bold text-green-400 mt-0.5">KSh {totalRevenue.toLocaleString()}</p>
            {expandRevenue && (
              <div className="space-y-1 mt-2 pt-2 border-t border-white/5 text-left">
                {mobilization > 0 && (
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-400">Mobilization</span>
                    <span className="text-green-400/80">{mobilization.toLocaleString()}</span>
                  </div>
                )}
                {Object.entries(revenueBySupplier).map(([name, s]) => (
                  <div key={name} className="flex justify-between text-[10px]">
                    <span className="text-gray-400">{name} ({s.m3} m³ x {s.rate.toLocaleString()})</span>
                    <span className="text-green-400/80">{s.revenue.toLocaleString()}</span>
                  </div>
                ))}
                {totalRevenue === 0 && <p className="text-[10px] text-gray-600">No revenue yet</p>}
                {totalRevenue > 0 && (
                  <div className="flex justify-between text-[10px] pt-1 mt-1 border-t border-white/5 font-medium">
                    <span className="text-gray-300">Total</span>
                    <span className="text-green-400">{totalRevenue.toLocaleString()}</span>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5 cursor-pointer hover:bg-white/[0.05] transition-colors text-center" onClick={(e) => { e.stopPropagation(); setExpandCosts(!expandCosts); }}>
            <p className="text-[10px] text-gray-500">Costs <span className="text-gray-600">{expandCosts ? '▾' : '▸'}</span></p>
            <p className="text-sm font-bold text-red-400 mt-0.5">KSh {totalCosts.toLocaleString()}</p>
            {expandCosts && (
              <div className="space-y-1 mt-2 pt-2 border-t border-white/5 text-left">
                {actualFuelCost > 0 && (
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-400">Fuel</span>
                    <span className="text-red-400/80">{actualFuelCost.toLocaleString()}</span>
                  </div>
                )}
                {Object.entries(costsByCategory).sort(([,a],[,b]) => b - a).map(([cat, amt]) => (
                  <div key={cat} className="flex justify-between text-[10px]">
                    <span className="text-gray-400">{cat}</span>
                    <span className="text-red-400/80">{amt.toLocaleString()}</span>
                  </div>
                ))}
                {agentFee > 0 && (
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-400">Agent Fee</span>
                    <span className="text-red-400/80">{agentFee.toLocaleString()}</span>
                  </div>
                )}
                {totalCosts === 0 && <p className="text-[10px] text-gray-600">No costs yet</p>}
                {totalCosts > 0 && (
                  <div className="flex justify-between text-[10px] pt-1 mt-1 border-t border-white/5 font-medium">
                    <span className="text-gray-300">Total</span>
                    <span className="text-red-400">{totalCosts.toLocaleString()}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {/* Profit summary */}
        <div className={`rounded-lg p-2.5 border text-center cursor-pointer hover:bg-white/[0.03] transition-colors ${totalRevenue - totalCosts >= 0 ? 'border-emerald-500/10 bg-emerald-500/5' : 'border-red-500/10 bg-red-500/5'}`}
          onClick={() => setExpandProfit(!expandProfit)}>
          <p className="text-[10px] text-gray-500">Profit <span className="text-gray-600">{expandProfit ? '▾' : '▸'}</span></p>
          <p className={`text-lg font-bold mt-0.5 ${totalRevenue - totalCosts >= 0 ? 'text-green-400' : 'text-red-400'}`}>KSh {(totalRevenue - totalCosts).toLocaleString()}</p>
          {expandProfit && (
            <div className="space-y-1 mt-2 pt-2 border-t border-white/5 text-left">
              <div className="flex justify-between text-[10px]">
                <span className="text-gray-400">Revenue</span>
                <span className="text-green-400/80">KSh {totalRevenue.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[10px]">
                <span className="text-gray-400">Costs</span>
                <span className="text-red-400/80">-KSh {totalCosts.toLocaleString()}</span>
              </div>
              <div className={`flex justify-between text-[10px] pt-1 mt-1 border-t border-white/5 font-medium`}>
                <span className="text-gray-300">Net</span>
                <span className={totalRevenue - totalCosts >= 0 ? 'text-green-400' : 'text-red-400'}>KSh {(totalRevenue - totalCosts).toLocaleString()}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===== LOGGING SECTION ===== */}
      <div className="flex items-center gap-3 pt-2">
        <div className="h-px flex-1 bg-white/10" />
        <p className="text-[11px] text-gray-400 uppercase tracking-widest font-medium">Logging</p>
        <div className="h-px flex-1 bg-white/10" />
      </div>

      {/* ===== ALL DAYS ===== */}
      {days.map((day) => {
        const isActive = day.id === activeDay;

        if (!isActive) {
          // Read-only collapsed day
          const dStarts = isMultiPump
            ? allPumps.map(p => ({ pump: p, ev: day.events?.find(e => e.type === 'day_start' && e.data?.pump === p) })).filter(x => x.ev)
            : [{ pump: allPumps[0], ev: day.events?.find(e => e.type === 'day_start') }].filter(x => x.ev);
          const dEnds = isMultiPump
            ? allPumps.map(p => ({ pump: p, ev: day.events?.find(e => e.type === 'day_end' && e.data?.pump === p) })).filter(x => x.ev)
            : [{ pump: allPumps[0], ev: day.events?.find(e => e.type === 'day_end') }].filter(x => x.ev);
          const dEvents = (day.events || []).filter((e) => e.type !== 'day_start' && e.type !== 'day_end');
          return (
            <div key={day.id}>
              <div className="flex items-center gap-3 py-2">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                <p className="text-[10px] text-gray-500 uppercase tracking-widest">Day {day.dayNumber} · {day.date}</p>
                <button onClick={() => setActiveDay(day.id)} className="text-[10px] text-blue-400/60 hover:text-blue-400 cursor-pointer transition-colors">Edit</button>
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
              </div>
              <div className="relative">
                {dStarts.map(({ pump, ev: dStart }, i) => (
                  <TimelineNode key={`start-${pump}`} color="bg-green-400" time={dStart.time} isFirst={i === 0}>
                    <div className="bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-2">
                      <span className="text-xs text-green-400 font-medium">{isMultiPump ? `${pump} -- ` : ''}Day {day.dayNumber} Started</span>
                      <div className="mt-1 text-[11px] text-gray-400">
                        {dStart.time && <span>{dStart.time} · </span>}
                        Fuel: {dStart.data?.fuel_gauge} · Crew: {dStart.data?.crew?.length || 0}
                      </div>
                    </div>
                  </TimelineNode>
                ))}
                {dEvents.sort((a, b) => (a.time || '').localeCompare(b.time || '') || a.id - b.id).map((ev) => {
                  const c = eventColors[ev.type] || eventColors.cost;
                  return (
                    <TimelineNode key={ev.id} color={c.dot} time={ev.time}>
                      <div className={`border rounded-lg px-3 py-2 ${c.bg}`}>
                        <span className={`text-xs font-medium ${c.text}`}>{ev.title}</span>
                        {ev.detail && <p className="text-[10px] text-gray-400 mt-0.5">{ev.detail}</p>}
                      </div>
                    </TimelineNode>
                  );
                })}
                {dEnds.map(({ pump, ev: dEnd }, i) => (
                  <TimelineNode key={`end-${pump}`} color="bg-orange-400" time={dEnd.time} isLast={i === dEnds.length - 1}>
                    <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg px-3 py-2">
                      <span className="text-xs text-orange-400 font-medium">{isMultiPump ? `${pump} -- ` : ''}Day {day.dayNumber} Ended</span>
                      <div className="mt-1 text-[11px] text-gray-400">
                        {dEnd.time && <span>{dEnd.time} · </span>}
                        Engine: {dEnd.data?.engine_hours || 0}hrs · Fuel: {dEnd.data?.fuel_gauge}
                      </div>
                    </div>
                  </TimelineNode>
                ))}
              </div>
            </div>
          );
        }

        // Active day (interactive)
        return (
        <div key={day.id}>
          <div className="flex items-center gap-3 py-2">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
            <p className="text-[10px] text-gray-500 uppercase tracking-widest">Day {currentDay.dayNumber} · {currentDay.date || 'Today'}</p>
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
          </div>
          <div className="relative">

          {/* --- START OF DAY --- */}
          <TimelineNode color="bg-green-400" time={dayStartEvent?.time} isFirst>
            {startSaved ? (
              <div
                className="bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-2 cursor-pointer hover:bg-green-500/[0.15] transition-colors"
                onClick={() => setExpandedStart(!expandedStart)}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-green-400 font-medium">▶ Day {currentDay.dayNumber} Started</span>
                  <div className="flex items-center gap-2">
                    <button onClick={(e) => { e.stopPropagation(); setStartSaved(false); setExpandedStart(false); }} className="px-2 py-0.5 text-[10px] bg-green-500/10 border border-green-500/20 text-green-400 rounded-lg cursor-pointer active:scale-95">Edit</button>
                    <button onClick={(e) => { e.stopPropagation(); setConfirmDialog({ title: 'Remove Day Start?', message: 'This will delete the entire day including all logged events. If you just need to change something, use Edit instead.', onConfirm: handleCancelDay }); }} className="px-2 py-0.5 text-[10px] bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg cursor-pointer active:scale-95">Remove</button>
                    <span className="text-[10px] text-gray-600">{expandedStart ? '▾' : '▸'}</span>
                  </div>
                </div>
                {!expandedStart && (
                  <div className="mt-1 text-[11px] text-gray-400">
                    {dayStartEvent?.time && <span>{dayStartEvent.time} · </span>}
                    {allPumps.map(p => `${isMultiPump ? p + ': ' : 'Fuel: '}${pumpStartEvents[p]?.data?.fuel_gauge || '?'}`).join(' · ')} · Crew: {dayStartEvent?.data?.crew?.length || 0}
                  </div>
                )}
                {expandedStart && (
                  <div className="mt-3 space-y-3">
                    {/* Time & Fuel row */}
                    <div className="flex gap-4">
                      {dayStartEvent?.time && (
                        <div>
                          <p className="text-[10px] text-gray-600 mb-0.5">Time Started</p>
                          <p className="text-sm text-white font-medium">{dayStartEvent.time}</p>
                        </div>
                      )}
                      {allPumps.map(p => (
                        <div key={p}>
                          <p className="text-[10px] text-gray-600 mb-0.5">{isMultiPump ? `${p} Fuel` : 'Fuel'}</p>
                          <p className="text-sm text-white font-medium">{pumpStartEvents[p]?.data?.fuel_gauge || '-'}</p>
                        </div>
                      ))}
                      <div>
                        <p className="text-[10px] text-gray-600 mb-0.5">Crew</p>
                        <p className="text-sm text-white font-medium">{allPumps.reduce((s, p) => s + (pumpStartEvents[p]?.data?.crew?.length || 0), 0)}</p>
                      </div>
                    </div>
                    {/* Crew list per pump */}
                    {allPumps.map(p => {
                      const pCrew = pumpStartEvents[p]?.data?.crew || [];
                      if (pCrew.length === 0) return null;
                      return (
                        <div key={p} className="pt-2 border-t border-green-500/10">
                          <p className="text-[10px] text-gray-600 mb-1.5">{isMultiPump ? `${p} Crew` : 'Crew'}</p>
                          <div className="grid grid-cols-2 gap-1">
                            {pCrew.map((c, i) => {
                              const emp = employees.find((e) => e.id === c.id);
                              const isOperator = emp?.role === 'Pump Operator';
                              const colors = isOperator
                                ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                                : 'bg-blue-500/10 border-blue-500/20 text-blue-400';
                              return (
                                <div key={i} className={`flex items-center justify-between px-2 py-1 rounded border ${colors}`}>
                                  <span className="text-[11px] font-medium">{c.name}</span>
                                  <span className="text-[10px] opacity-60">{c.arrived_at || emp?.pump_name || ''}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div ref={startFormRef} className="bg-green-500/5 border border-green-500/20 rounded-lg px-3 py-3 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-green-400 font-medium">▶ Start Day {currentDay.dayNumber}</p>
                  <button onClick={handleCancelDay} className="px-2 py-0.5 text-[10px] bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg cursor-pointer active:scale-95">Remove</button>
                </div>

                {/* Job context summary */}
                <div className="grid grid-cols-5 gap-2 px-2 py-2 bg-white/[0.03] rounded-lg border border-white/5">
                  <div><p className="text-[10px] text-gray-600">Client</p><p className="text-[11px] text-white font-medium truncate">{jobData.client || '--'}</p></div>
                  <div><p className="text-[10px] text-gray-600">Site</p><p className="text-[11px] text-white font-medium truncate">{jobData.site || '--'}</p></div>
                  <div><p className="text-[10px] text-gray-600">Pump{isMultiPump ? 's' : ''}</p><p className="text-[11px] text-white font-medium">{allPumps.join(', ') || '--'}</p></div>
                  <div><p className="text-[10px] text-gray-600">Expected m³</p><p className="text-[11px] text-white font-medium">{jobData.expected_m3 || '--'}</p></div>
                  <div><p className="text-[10px] text-gray-600">Expected Start</p><p className="text-[11px] text-white font-medium">{jobData.expected_start_date || '--'}</p></div>
                </div>

                {fuelWarnings.length > 0 && (
                  <div className="px-2 py-1.5 bg-red-500/10 border border-red-500/20 rounded text-[10px] text-red-400 space-y-0.5">
                    {fuelWarnings.map((w, i) => <p key={i}>{w}</p>)}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-gray-500 mb-1">Date</label>
                    <input type="date" value={startForm.start_date || ''} onChange={(e) => setStartForm({ ...startForm, start_date: e.target.value })} className={inputClass + ' text-xs'} />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-500 mb-1">Start Time</label>
                    <input type="time" value={startForm.start_time || ''} onChange={(e) => setStartForm({ ...startForm, start_time: e.target.value })} className={inputClass + ' text-xs'} />
                  </div>
                </div>
                <div className={`grid grid-cols-${allPumps.length} gap-3`}>
                  {allPumps.map(p => (
                    <div key={p}>
                      <label className="block text-[10px] text-gray-500 mb-1">{isMultiPump ? `${p} Fuel` : 'Fuel Gauge'}</label>
                      <select value={startForm.fuel_gauges[p] || 'Full'} onChange={(e) => setStartForm({ ...startForm, fuel_gauges: { ...startForm.fuel_gauges, [p]: e.target.value } })} className={selectClass + ' text-xs'}>
                        {gauges.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                      {prevEndFuels[p] && <p className="text-[10px] text-gray-600 mt-0.5">Prev: {prevEndFuels[p]}</p>}
                    </div>
                  ))}
                </div>

                {/* Crew */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] text-gray-500">Crew ({startForm.crew.filter((c) => c.selected !== false).length})</label>
                    <button onClick={() => setStartForm({ ...startForm, showPaste: !startForm.showPaste })}
                      className="text-[10px] text-blue-400 cursor-pointer">{startForm.showPaste ? 'Hide' : 'Paste'}</button>
                  </div>
                  {startForm.showPaste && (
                    <div className="mb-2 space-y-1.5">
                      <textarea value={startForm.pasteText} onChange={(e) => setStartForm({ ...startForm, pasteText: e.target.value })}
                        placeholder="Paste attendance...&#10;Samuel 6:30am&#10;Joseph 6:45am" rows={3} className={inputClass + ' resize-none text-xs'} />
                      <button onClick={handlePasteAttendance} disabled={!startForm.pasteText.trim()}
                        className="px-3 py-1 bg-blue-600 disabled:opacity-30 text-white text-[10px] rounded cursor-pointer active:scale-95">Parse</button>
                    </div>
                  )}
                  <div className="space-y-2">
                    {allPumps.map(p => (
                      <div key={p}>
                        <p className="text-[10px] text-gray-600 mb-1">{p} Crew ({crewByPump[p].filter(c => c.selected !== false).length})</p>
                        <div className="flex flex-wrap gap-1">
                          {crewByPump[p].map((c) => (
                            <button key={c.id} onClick={() => setStartForm({ ...startForm, crew: startForm.crew.map((x) => x.id === c.id ? (x.selected !== false ? { ...x, selected: false, assignedPump: null } : { ...x, selected: true, assignedPump: p }) : x) })}
                              className={`px-2 py-1 text-[10px] rounded-lg border cursor-pointer transition-all ${c.selected !== false ? (c.role === 'Pump Operator' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-blue-500/10 border-blue-500/20 text-blue-400') : 'bg-white/5 border-white/10 text-gray-600'}`}>
                              {c.name.split(' ')[0]}{c.arrived_at ? ` ${c.arrived_at}` : ''}{c.pump_name !== p ? ` (${c.pump_name})` : ''}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    {unassignedCrew.length > 0 && (
                      <div>
                        <p className="text-[10px] text-gray-600 mb-1">Available</p>
                        <div className="space-y-1">
                          {Object.entries(unassignedByPump).sort(([a], [b]) => a.localeCompare(b)).map(([pumpName, members]) => (
                            <div key={pumpName} className="flex items-center gap-1.5">
                              <span className="text-[8px] text-gray-600 w-6 shrink-0">{pumpName}</span>
                              <div className="flex flex-wrap gap-1">
                                {members.map((c) => (
                                  <span key={c.id} className="inline-flex items-center gap-0.5">
                                    <span className="px-2 py-1 text-[10px] rounded-l-lg border border-r-0 bg-white/5 border-white/10 text-gray-500">{c.name.split(' ')[0]}</span>
                                    {allPumps.map(ap => (
                                      <button key={ap} onClick={() => setStartForm({ ...startForm, crew: startForm.crew.map(x => x.id === c.id ? { ...x, selected: true, assignedPump: ap } : x) })}
                                        className={`px-1.5 py-1 text-[9px] border border-white/10 text-gray-400 cursor-pointer hover:bg-blue-500/10 hover:text-blue-400 hover:border-blue-500/20 transition-all ${ap === allPumps[allPumps.length - 1] ? 'rounded-r-lg' : 'border-r-0'}`}>
                                        {ap}
                                      </button>
                                    ))}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button onClick={saveStartDay} className="px-4 py-1.5 bg-gradient-to-r from-green-600 to-emerald-600 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-95">{allPumpsStarted ? 'Update' : 'Save Start'}</button>
                  {allPumpsStarted && <button onClick={() => setStartSaved(true)} className="px-4 py-1.5 bg-white/5 border border-white/10 text-gray-400 text-xs font-medium rounded-lg cursor-pointer active:scale-95 hover:text-gray-300">Cancel</button>}
                </div>
              </div>
            )}
          </TimelineNode>

          {/* --- EVENTS --- */}
          {timelineEvents.sort((a, b) => (a.time || '').localeCompare(b.time || '') || a.id - b.id).map((ev) => {
            const c = eventColors[ev.type] || eventColors.cost;
            const hasTrucks = ev.type === 'truck' && ev.data?.trucks?.length > 0;
            const isExpanded = expandedTrucks.has(ev.id);
            return (
              <TimelineNode key={ev.id} color={c.dot} time={ev.time}>
                <div className={`border rounded-lg px-3 py-2 ${c.bg}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className={`text-xs font-medium ${c.text}`}>{ev.title}</span>
                      {isMultiPump && ev.data?.pump && <span className="ml-1.5 text-[9px] px-1 py-0.5 bg-white/5 border border-white/10 rounded text-gray-500">{ev.data.pump}</span>}
                      {hasTrucks ? (
                        <button onClick={() => setExpandedTrucks((prev) => { const next = new Set(prev); next.has(ev.id) ? next.delete(ev.id) : next.add(ev.id); return next; })}
                          className="text-[10px] text-gray-400 mt-0.5 cursor-pointer hover:text-gray-300 block">
                          {ev.data.trucks.length} truck{ev.data.trucks.length !== 1 ? 's' : ''} {isExpanded ? '▾' : '▸'}
                        </button>
                      ) : (
                        ev.detail && <p className="text-[10px] text-gray-400 mt-0.5">{ev.detail}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button onClick={() => handleEditEvent(ev)} className="px-2 py-0.5 text-[10px] bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg cursor-pointer active:scale-95">Edit</button>
                      <button onClick={() => { setConfirmDialog({ title: 'Remove event?', message: 'This event will be permanently deleted.', onConfirm: () => handleDeleteEvent(ev.id) }); }} className="px-2 py-0.5 text-[10px] bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg cursor-pointer active:scale-95">Remove</button>
                    </div>
                  </div>
                  {hasTrucks && isExpanded && (
                    <div className="mt-2 bg-white/5 rounded overflow-hidden">
                      <table className="w-full text-[10px]">
                        <thead><tr className="text-gray-500 border-b border-white/5"><th className="p-1.5 text-left">Time</th><th className="p-1.5 text-right">m³</th><th className="p-1.5 text-left">Plate</th></tr></thead>
                        <tbody>
                          {ev.data.trucks.map((t, i) => (
                            <tr key={i} className="border-b border-white/5 text-gray-300">
                              <td className="p-1.5">{t.time || '--'}</td>
                              <td className="p-1.5 text-right">{t.m3}</td>
                              <td className="p-1.5">{t.plate || '--'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </TimelineNode>
            );
          })}

          {/* --- EVENT FORM (inline in timeline) --- */}
          {showEventForm && (
            <TimelineNode color={eventColors[eventType]?.dot || 'bg-gray-400'}>
              <div ref={eventFormRef} className={`border rounded-xl p-3 space-y-3 ${eventColors[eventType]?.bg || 'border-white/10'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${eventColors[eventType]?.dot}`} />
                    <p className={`text-xs font-medium ${eventColors[eventType]?.text}`}>{eventColors[eventType]?.label || eventType}</p>
                  </div>
                  <button onClick={() => { setShowEventForm(false); setEditingEvent(null); setTruckPreview(null); setShowTruckPaste(false); setEventError(null); }} className="text-[10px] text-gray-500 hover:text-gray-300 cursor-pointer">Cancel</button>
                </div>
                {eventError && (
                  <div className="flex items-center justify-between px-2.5 py-2 bg-red-500/10 border border-red-500/20 rounded-lg">
                    <p className="text-[11px] text-red-400">{eventError}</p>
                    <button onClick={() => setEventError(null)} className="text-[10px] text-red-400/60 hover:text-red-400 cursor-pointer ml-2">dismiss</button>
                  </div>
                )}

                {eventType === 'truck' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-gray-500 mb-0.5">Supplier</label>
                        <select value={eventForm.supplier || ''} onChange={(e) => setEventForm({ ...eventForm, supplier: e.target.value })} className={selectClass + ' text-xs'}>
                          <option value="">Select</option>
                          {(jobData.suppliers || []).map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
                        </select>
                      </div>
                      <div><label className="block text-[10px] text-gray-500 mb-0.5">Total m³</label><input type="number" value={eventForm.m3 || ''} onChange={(e) => setEventForm({ ...eventForm, m3: e.target.value })} placeholder="100" className={inputClass + ' text-xs'} /></div>
                    </div>
                    {!showTruckPaste ? (
                      <button onClick={() => setShowTruckPaste(true)} className="text-[10px] text-blue-400 cursor-pointer">+ Delivery details</button>
                    ) : (
                      <div className="space-y-1.5">
                        <textarea value={truckPasteText} onChange={(e) => setTruckPasteText(e.target.value)}
                          placeholder="7:30 6m³ KBZ412A&#10;7:45 10m³ KCA221B" rows={3} className={inputClass + ' resize-none text-xs'} />
                        <div className="flex gap-2">
                          <button onClick={handleTruckParse} disabled={!truckPasteText.trim()} className="px-2 py-1 bg-blue-600 disabled:opacity-30 text-white text-[10px] rounded cursor-pointer active:scale-95">Parse</button>
                          <button onClick={() => { setShowTruckPaste(false); setTruckPasteText(''); setTruckPreview(null); }} className="text-[10px] text-gray-500 cursor-pointer">Hide</button>
                        </div>
                        {truckPreview && (
                          <div className="bg-white/5 rounded overflow-hidden">
                            <table className="w-full text-[10px]">
                              <thead><tr className="text-gray-500 border-b border-white/5"><th className="p-1.5 text-left">Time</th><th className="p-1.5 text-right">m³</th><th className="p-1.5 text-left">Plate</th></tr></thead>
                              <tbody>
                                {truckPreview.map((t, i) => (
                                  <tr key={i} className="border-b border-white/5 text-gray-300"><td className="p-1.5">{t.time || '--'}</td><td className="p-1.5 text-right">{t.m3}</td><td className="p-1.5">{t.plate || '--'}</td></tr>
                                ))}
                              </tbody>
                            </table>
                            <p className="text-[10px] text-gray-500 px-1.5 py-1">Total: {truckPreview.reduce((s, t) => s + t.m3, 0)} m³</p>
                          </div>
                        )}
                      </div>
                    )}
                    <button onClick={saveEvent} disabled={!eventForm.supplier || !eventForm.m3} className="w-full px-3 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-30 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-[0.98] transition-colors">{editingEvent ? 'Update Truck' : 'Add Truck Delivery'}</button>
                  </div>
                )}

                {eventType === 'fuel' && (
                  <div className="space-y-2">
                    <div className={`grid grid-cols-${isMultiPump ? 4 : 3} gap-2`}>
                      {isMultiPump && (
                        <div>
                          <label className="block text-[10px] text-gray-500 mb-0.5">Pump</label>
                          <select value={eventForm.pump || allPumps[0]} onChange={(e) => setEventForm({ ...eventForm, pump: e.target.value })} className={selectClass + ' text-xs'}>
                            {allPumps.map((p) => <option key={p} value={p}>{p}</option>)}
                          </select>
                        </div>
                      )}
                      <div><label className="block text-[10px] text-gray-500 mb-0.5">Litres</label><input type="number" value={eventForm.litres || ''} onChange={(e) => setEventForm({ ...eventForm, litres: e.target.value })} className={inputClass + ' text-xs'} /></div>
                      <div><label className="block text-[10px] text-gray-500 mb-0.5">Cost (KSh)</label><input type="number" value={eventForm.cost || ''} onChange={(e) => setEventForm({ ...eventForm, cost: e.target.value })} className={inputClass + ' text-xs'} /></div>
                      <div><label className="block text-[10px] text-gray-500 mb-0.5">Time</label><input type="time" value={eventForm.time || ''} onChange={(e) => setEventForm({ ...eventForm, time: e.target.value })} className={inputClass + ' text-xs'} /></div>
                    </div>
                    <button onClick={saveEvent} disabled={!eventForm.litres} className="w-full px-3 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-30 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-[0.98] transition-colors">{editingEvent ? 'Update Fuel' : 'Add Fuel'}</button>
                  </div>
                )}

                {eventType === 'cost' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] text-gray-500 mb-0.5">Category</label>
                        <select value={eventForm.category || ''} onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })} className={selectClass + ' text-xs'}>
                          <option value="">Select</option>
                          {costCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                      <div><label className="block text-[10px] text-gray-500 mb-0.5">Amount</label><input type="number" value={eventForm.amount || ''} onChange={(e) => setEventForm({ ...eventForm, amount: e.target.value })} className={inputClass + ' text-xs'} /></div>
                      <div><label className="block text-[10px] text-gray-500 mb-0.5">Note</label><input type="text" value={eventForm.note || ''} onChange={(e) => setEventForm({ ...eventForm, note: e.target.value })} className={inputClass + ' text-xs'} /></div>
                    </div>
                    <button onClick={saveEvent} disabled={!eventForm.amount} className="w-full px-3 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-30 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-[0.98] transition-colors">{editingEvent ? 'Update Cost' : 'Add Cost'}</button>
                  </div>
                )}

                {eventType === 'incident' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div><label className="block text-[10px] text-gray-500 mb-0.5">Title</label><input type="text" value={eventForm.title || ''} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} placeholder="Pipe burst" className={inputClass + ' text-xs'} /></div>
                      <div><label className="block text-[10px] text-gray-500 mb-0.5">Pump</label>
                        <select value={eventForm.pump || allPumps[0]} onChange={(e) => setEventForm({ ...eventForm, pump: e.target.value })} className={selectClass + ' text-xs'}>
                          {allPumps.map((p) => <option key={p} value={p}>{p}</option>)}
                        </select>
                      </div>
                    </div>
                    <div><label className="block text-[10px] text-gray-500 mb-0.5">Details</label><textarea value={eventForm.details || ''} onChange={(e) => setEventForm({ ...eventForm, details: e.target.value })} rows={2} className={inputClass + ' resize-none text-xs'} /></div>
                    <button onClick={saveEvent} disabled={!eventForm.title} className="w-full px-3 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-30 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-[0.98] transition-colors">{editingEvent ? 'Update Incident' : 'Add Incident'}</button>
                  </div>
                )}

                {eventType === 'equipment_transfer' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-gray-500 mb-0.5">Item</label>
                        <select value={eventForm.item || ''} onChange={(e) => setEventForm({ ...eventForm, item: e.target.value })} className={selectClass + ' text-xs'}>
                          <option value="">Select</option>
                          {[...new Set(inventory.map((r) => r.item))].sort().map((item) => <option key={item} value={item}>{item}</option>)}
                        </select>
                      </div>
                      <div><label className="block text-[10px] text-gray-500 mb-0.5">Qty</label><input type="number" value={eventForm.qty || ''} onChange={(e) => setEventForm({ ...eventForm, qty: e.target.value })} className={inputClass + ' text-xs'} /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-gray-500 mb-0.5">From</label>
                        <select value={eventForm.from || allPumps[0]} onChange={(e) => setEventForm({ ...eventForm, from: e.target.value })} className={selectClass + ' text-xs'}>
                          {allLocations.map((l) => <option key={l} value={l}>{l}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-500 mb-0.5">To</label>
                        <select value={eventForm.to || ''} onChange={(e) => setEventForm({ ...eventForm, to: e.target.value })} className={selectClass + ' text-xs'}>
                          <option value="">Select</option>
                          {allLocations.filter((l) => l !== (eventForm.from || allPumps[0])).map((l) => <option key={l} value={l}>{l}</option>)}
                        </select>
                      </div>
                    </div>
                    <button onClick={saveEvent} disabled={!eventForm.item || !eventForm.qty || !eventForm.to} className="w-full px-3 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-30 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-[0.98] transition-colors">{editingEvent ? 'Update Transfer' : 'Transfer Equipment'}</button>
                  </div>
                )}

                {eventType === 'day_end' && (
                  <div className="space-y-3">
                    {allPumps.map(p => {
                      const pumpEnd = endForm.pumps[p] || { fuel_gauge: 'Empty', engine_hours: '', equipment: [] };
                      const updatePumpEnd = (updates) => setEndForm({ ...endForm, pumps: { ...endForm.pumps, [p]: { ...pumpEnd, ...updates } } });
                      return (
                        <div key={p} className={isMultiPump ? 'bg-white/[0.02] border border-white/5 rounded-lg p-3 space-y-2' : 'space-y-3'}>
                          {isMultiPump && <p className="text-[10px] text-gray-400 uppercase tracking-wide font-medium">{p}</p>}
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] text-gray-500 mb-1">Engine Hours</label>
                              <input type="number" value={pumpEnd.engine_hours} onChange={(e) => updatePumpEnd({ engine_hours: e.target.value })} placeholder="8" className={inputClass + ' text-xs'} />
                            </div>
                            <div>
                              <label className="block text-[10px] text-gray-500 mb-1">Fuel Gauge</label>
                              <select value={pumpEnd.fuel_gauge} onChange={(e) => updatePumpEnd({ fuel_gauge: e.target.value })} className={selectClass + ' text-xs'}>
                                {gauges.map((g) => <option key={g} value={g}>{g}</option>)}
                              </select>
                            </div>
                          </div>
                          <div>
                            <label className="text-[10px] text-gray-500 mb-1 block">Equipment Check</label>
                            <div className="bg-white/5 rounded overflow-hidden">
                              <table className="w-full text-[10px]">
                                <thead><tr className="border-b border-white/5 text-gray-500"><th className="p-1.5 text-left">Item</th><th className="p-1.5 text-center">Sys</th><th className="p-1.5 text-center">Actual</th><th className="p-1.5 text-center">Diff</th></tr></thead>
                                <tbody>
                                  {pumpEnd.equipment.map((eq, i) => {
                                    const actual = eq.actual !== '' ? parseInt(eq.actual) : null;
                                    const diff = actual !== null ? eq.expected - actual : null;
                                    return (
                                      <tr key={i} className="border-b border-white/5">
                                        <td className="p-1.5 text-gray-300">{eq.item}</td>
                                        <td className="p-1.5 text-center text-gray-500">{eq.expected}</td>
                                        <td className="p-1.5 text-center">
                                          <input type="number" value={eq.actual} onChange={(e) => {
                                            const updated = [...pumpEnd.equipment];
                                            updated[i] = { ...updated[i], actual: e.target.value };
                                            updatePumpEnd({ equipment: updated });
                                          }} className="w-12 px-1 py-0.5 bg-white/5 border border-white/10 rounded text-center text-white text-[10px] focus:outline-none focus:ring-1 focus:ring-blue-500/40" />
                                        </td>
                                        <td className={`p-1.5 text-center font-medium ${diff === null ? 'text-gray-600' : diff === 0 ? 'text-green-400' : diff > 0 ? 'text-red-400' : 'text-amber-400'}`}>
                                          {diff === null ? '--' : diff === 0 ? '✓' : diff > 0 ? `-${diff}` : `+${Math.abs(diff)}`}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {Object.values(endForm.pumps).some(pe => (pe.equipment || []).some(eq => eq.actual !== '' && parseInt(eq.actual) !== eq.expected)) && (
                      <p className="text-[10px] text-amber-400">Discrepancies will be flagged in Inventory</p>
                    )}
                    <button onClick={saveEndDay} className="w-full px-3 py-2 bg-orange-600 hover:bg-orange-500 disabled:opacity-30 text-white text-xs font-medium rounded-lg cursor-pointer active:scale-[0.98] transition-colors">{editingEvent ? 'Update End Day' : 'End Day'}</button>
                  </div>
                )}
              </div>
            </TimelineNode>
          )}

          {/* --- END OF DAY (saved only) --- */}
          {endSaved && dayEndEvent && (
            <TimelineNode color="bg-orange-400" time={dayEndEvent.time} isLast>
              <div
                className="bg-orange-500/10 border border-orange-500/20 rounded-lg px-3 py-2 cursor-pointer hover:bg-orange-500/[0.15] transition-colors"
                onClick={() => setExpandedEnd(!expandedEnd)}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-orange-400 font-medium">Day {currentDay.dayNumber} Ended</span>
                  <div className="flex items-center gap-2">
                    <button onClick={(e) => { e.stopPropagation(); setEditingEvent(dayEndEvent); setShowEventForm(true); setEventType('day_end'); setEndSaved(false); }} className="px-2 py-0.5 text-[10px] bg-orange-500/10 border border-orange-500/20 text-orange-400 rounded-lg cursor-pointer active:scale-95">Edit</button>
                    <button onClick={(e) => { e.stopPropagation(); setConfirmDialog({ title: 'Remove End Day?', message: 'This event will be permanently deleted.', onConfirm: async () => { for (const p of allPumps) { if (pumpEndEvents[p]) await handleDeleteEvent(pumpEndEvents[p].id); } } }); }} className="px-2 py-0.5 text-[10px] bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg cursor-pointer active:scale-95">Remove</button>
                    <span className="text-[10px] text-gray-600">{expandedEnd ? '▾' : '▸'}</span>
                  </div>
                </div>
                {!expandedEnd && (
                  <div className="mt-1 text-[11px] text-gray-400">
                    {dayEndEvent.time && <span>{dayEndEvent.time} · </span>}
                    {allPumps.map(p => {
                      const pe = pumpEndEvents[p];
                      return pe ? `${isMultiPump ? p + ': ' : ''}${pe.data?.engine_hours || 0}hrs/${pe.data?.fuel_gauge}` : null;
                    }).filter(Boolean).join(' · ')}
                  </div>
                )}
                {expandedEnd && (
                  <div className="mt-3 space-y-3">
                    <div className="flex gap-4">
                      {dayEndEvent.time && (
                        <div>
                          <p className="text-[10px] text-gray-600 mb-0.5">Time Ended</p>
                          <p className="text-sm text-white font-medium">{dayEndEvent.time}</p>
                        </div>
                      )}
                      <div>
                        <p className="text-[10px] text-gray-600 mb-0.5">Engine Hours</p>
                        <p className="text-sm text-white font-medium">{dayEndEvent.data?.engine_hours || 0}hrs</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-gray-600 mb-0.5">Fuel Gauge</p>
                        <p className="text-sm text-white font-medium">{dayEndEvent.data?.fuel_gauge || '-'}</p>
                      </div>
                    </div>
                    {dayEndEvent.data?.equipment?.length > 0 && (
                      <div className="pt-2 border-t border-orange-500/10">
                        <p className="text-[10px] text-gray-600 mb-1.5">Equipment Check</p>
                        <div className="grid grid-cols-2 gap-1">
                          {dayEndEvent.data.equipment.map((eq, i) => (
                            <div key={i} className="flex items-center justify-between px-2 py-1 bg-orange-500/10 border border-orange-500/20 rounded">
                              <span className="text-[11px] font-medium text-orange-300">{eq.item}</span>
                              <span className={`text-[10px] font-medium ${eq.expected !== eq.actual ? 'text-red-400' : 'text-green-400'}`}>
                                {eq.actual}/{eq.expected} {eq.expected === eq.actual ? '✓' : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                        {dayEndEvent.data?.has_discrepancies && (
                          <p className="text-[10px] text-amber-400 mt-2">Discrepancies flagged for investigation</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </TimelineNode>
          )}
        </div>

        </div>
      );
      })}


      {/* Start Day / Finish Job buttons */}
      {canStartDay && !jobFinished && (
        <div className="flex justify-center gap-4 py-12">
          <button
            onClick={handleStartDay}
            className={`group/ev flex flex-col items-center gap-2 py-5 px-8 rounded-2xl border cursor-pointer active:scale-95 transition-all ${
              pastExpected
                ? 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/20'
                : 'border-green-500/20 bg-green-500/5 hover:bg-green-500/10 hover:border-green-500/30'
            }`}
          >
            <div className={`w-4 h-4 rounded-full ring-2 ring-transparent transition-colors ${pastExpected ? 'bg-gray-500/60 group-hover/ev:bg-gray-400 group-hover/ev:ring-gray-400/20' : 'bg-green-400/60 group-hover/ev:bg-green-400 group-hover/ev:ring-green-400/20'}`} />
            <span className={`text-sm font-medium transition-colors ${pastExpected ? 'text-gray-500 group-hover/ev:text-gray-300' : 'text-gray-400 group-hover/ev:text-green-400'}`}>
              Start Day {days.length + 1}
            </span>
            {pastExpected && <span className="text-[10px] text-gray-600">expected: {jobData.expected_duration}d</span>}
          </button>
          {days.length > 0 && <button
            onClick={() => setConfirmDialog({ title: 'Finish Job?', message: 'This will mark the job as completed. You can reopen it later if needed.', onConfirm: handleFinishJob, confirmLabel: 'Finish', confirmStyle: 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/30' })}
            className={`group/ev flex flex-col items-center gap-2 py-5 px-8 rounded-2xl border cursor-pointer active:scale-95 transition-all ${
              pastExpected
                ? 'border-emerald-500/20 bg-emerald-500/5 hover:bg-emerald-500/10 hover:border-emerald-500/30'
                : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/20'
            }`}
          >
            <div className={`w-4 h-4 rounded-full ring-2 ring-transparent transition-colors ${pastExpected ? 'bg-emerald-400/60 group-hover/ev:bg-emerald-400 group-hover/ev:ring-emerald-400/20' : 'bg-gray-500/60 group-hover/ev:bg-gray-400 group-hover/ev:ring-gray-400/20'}`} />
            <span className={`text-sm font-medium transition-colors ${pastExpected ? 'text-gray-400 group-hover/ev:text-emerald-400' : 'text-gray-500 group-hover/ev:text-gray-300'}`}>
              Finish Job
            </span>
          </button>}
        </div>
      )}
      {jobFinished && (
        <div className="text-center py-8 space-y-3">
          <p className="text-emerald-400 font-medium">Job Completed</p>
          <p className="text-xs text-gray-500">{jobData.end_date}</p>
          <button onClick={async () => { await updateJob(job.id, { status: 'In Progress', end_date: null }); await loadData(); }}
            className="text-[10px] text-gray-500 hover:text-gray-300 cursor-pointer underline underline-offset-2">Reopen Job</button>
        </div>
      )}

      {/* Confirm dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4" onClick={() => setConfirmDialog(null)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative bg-[#1a1a2e] border border-white/10 rounded-2xl p-5 max-w-xs w-full space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm text-white font-medium">{confirmDialog.title}</p>
            {confirmDialog.message && <p className="text-xs text-gray-400 leading-relaxed">{confirmDialog.message}</p>}
            <div className="flex gap-2 pt-1">
              <button onClick={() => setConfirmDialog(null)} className="flex-1 px-3 py-2 bg-white/5 border border-white/10 text-gray-400 text-xs font-medium rounded-lg cursor-pointer active:scale-95 hover:text-gray-300">Cancel</button>
              <button onClick={() => { confirmDialog.onConfirm(); setConfirmDialog(null); }} className={`flex-1 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer active:scale-95 ${confirmDialog.confirmStyle || 'bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30'}`}>{confirmDialog.confirmLabel || 'Remove'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky bottom bar */}
      {canLogEvents && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#0d0d1a]/95 backdrop-blur-md border-t border-white/10 px-4 py-3" style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}>
          <div className="max-w-lg mx-auto flex items-center gap-1.5">
            {[
              { key: 'truck', label: 'Truck',
                cls: 'hover:bg-blue-500/10',
                dot: 'bg-blue-400/60 group-hover/ev:bg-blue-400',
                txt: 'group-hover/ev:text-blue-400',
                onClick: () => { setShowEventForm(true); setEventType('truck'); setShowTruckPaste(false); setTruckPreview(null); setTruckPasteText(''); } },
              { key: 'fuel', label: 'Fuel',
                cls: 'hover:bg-amber-500/10',
                dot: 'bg-amber-400/60 group-hover/ev:bg-amber-400',
                txt: 'group-hover/ev:text-amber-400',
                onClick: () => { setShowEventForm(true); setEventType('fuel'); } },
              { key: 'cost', label: 'Cost',
                cls: 'hover:bg-cyan-500/10',
                dot: 'bg-cyan-400/60 group-hover/ev:bg-cyan-400',
                txt: 'group-hover/ev:text-cyan-400',
                onClick: () => { setShowEventForm(true); setEventType('cost'); } },
              { key: 'incident', label: 'Incident',
                cls: 'hover:bg-red-500/10',
                dot: 'bg-red-400/60 group-hover/ev:bg-red-400',
                txt: 'group-hover/ev:text-red-400',
                onClick: () => { setShowEventForm(true); setEventType('incident'); } },
              { key: 'equipment_transfer', label: 'Transfer',
                cls: 'hover:bg-purple-500/10',
                dot: 'bg-purple-400/60 group-hover/ev:bg-purple-400',
                txt: 'group-hover/ev:text-purple-400',
                onClick: () => { setShowEventForm(true); setEventType('equipment_transfer'); setEventForm({ from: allPumps[0] }); } },
            ].map((item) => (
              <button
                key={item.key}
                onClick={item.onClick}
                className={`group/ev flex-1 flex flex-col items-center gap-1 py-2 rounded-lg transition-all cursor-pointer active:scale-95 ${item.cls}`}
              >
                <div className={`w-2.5 h-2.5 rounded-full transition-colors ${item.dot}`} />
                <span className={`text-[9px] text-gray-500 font-medium transition-colors ${item.txt}`}>{item.label}</span>
              </button>
            ))}
            <div className="w-px h-8 bg-white/10 mx-1" />
            <button
              onClick={() => { setShowEventForm(true); setEventType('day_end'); }}
              className="group/ev flex flex-col items-center gap-1 py-2 px-4 rounded-lg transition-all cursor-pointer active:scale-95 hover:bg-orange-500/10"
            >
              <div className="w-2.5 h-2.5 rounded-full bg-orange-400/60 group-hover/ev:bg-orange-400 transition-colors" />
              <span className="text-[9px] text-gray-500 font-medium transition-colors group-hover/ev:text-orange-400">End Day</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
