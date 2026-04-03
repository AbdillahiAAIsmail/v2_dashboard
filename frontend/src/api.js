const API_BASE = '/api';

export async function login(username, password) {
  const formData = new URLSearchParams();
  formData.append('username', username);
  formData.append('password', password);

  const res = await fetch(`${API_BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'Login failed');
  }

  return res.json();
}

function getToken() {
  return localStorage.getItem('token');
}

function authHeaders() {
  return { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json' };
}

export async function fetchInventory() {
  const res = await fetch(`${API_BASE}/inventory`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function fetchPumps() {
  const res = await fetch(`${API_BASE}/pumps`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function fetchMovements() {
  const res = await fetch(`${API_BASE}/inventory/movements`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function moveInventory(data) {
  const res = await fetch(`${API_BASE}/inventory/move`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'Move failed');
  }
  return res.json();
}

// --- Jobs ---
export async function fetchJobs() {
  const res = await fetch(`${API_BASE}/jobs`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function createJob(data) {
  const res = await fetch(`${API_BASE}/jobs`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to create job'); }
  return res.json();
}

export async function fetchJob(jobId) {
  const res = await fetch(`${API_BASE}/jobs/${jobId}`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch job');
  return res.json();
}

export async function updateJob(jobId, data) {
  const res = await fetch(`${API_BASE}/jobs/${jobId}`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) throw new Error('Failed to update job');
  return res.json();
}

export async function deleteJob(jobId) {
  const res = await fetch(`${API_BASE}/jobs/${jobId}`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to delete job');
  return res.json();
}

// --- Lookups ---
export async function fetchClients() {
  const res = await fetch(`${API_BASE}/clients`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function fetchSuppliers() {
  const res = await fetch(`${API_BASE}/suppliers`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function fetchSites() {
  const res = await fetch(`${API_BASE}/sites`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function fetchLocations() {
  const res = await fetch(`${API_BASE}/locations`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function createClient(data) {
  const res = await fetch(`${API_BASE}/clients`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed'); }
  return res.json();
}

export async function updateClient(id, data) {
  const res = await fetch(`${API_BASE}/clients/${id}`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) throw new Error('Failed to update client');
  return res.json();
}

export async function deleteClient(id) {
  const res = await fetch(`${API_BASE}/clients/${id}`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to delete client'); }
  return res.json();
}

export async function createSupplier(data) {
  const res = await fetch(`${API_BASE}/suppliers`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed'); }
  return res.json();
}

export async function updateSupplier(id, data) {
  const res = await fetch(`${API_BASE}/suppliers/${id}`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) throw new Error('Failed to update supplier');
  return res.json();
}

export async function deleteSupplier(id) {
  const res = await fetch(`${API_BASE}/suppliers/${id}`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to delete supplier'); }
  return res.json();
}

export async function createSite(data) {
  const res = await fetch(`${API_BASE}/sites`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed'); }
  return res.json();
}

export async function updateSite(id, data) {
  const res = await fetch(`${API_BASE}/sites/${id}`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) throw new Error('Failed to update site');
  return res.json();
}

export async function deleteSite(id) {
  const res = await fetch(`${API_BASE}/sites/${id}`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to delete site'); }
  return res.json();
}

export async function fetchAgents() {
  const res = await fetch(`${API_BASE}/agents`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function createAgent(data) {
  const res = await fetch(`${API_BASE}/agents`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to create agent'); }
  return res.json();
}

export async function updateAgent(agentId, data) {
  const res = await fetch(`${API_BASE}/agents/${agentId}`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) throw new Error('Failed to update agent');
  return res.json();
}

export async function fetchRateTiers() {
  const res = await fetch(`${API_BASE}/agent-rate-tiers`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function createRateTier(data) {
  const res = await fetch(`${API_BASE}/agent-rate-tiers`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed'); }
  return res.json();
}

export async function updateRateTier(id, data) {
  const res = await fetch(`${API_BASE}/agent-rate-tiers/${id}`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed'); }
  return res.json();
}

export async function deleteRateTier(id) {
  const res = await fetch(`${API_BASE}/agent-rate-tiers/${id}`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to delete tier'); }
  return res.json();
}

export async function deleteAgent(agentId) {
  const res = await fetch(`${API_BASE}/agents/${agentId}`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to delete agent'); }
  return res.json();
}

export async function fetchEmployees(pump, status) {
  const params = new URLSearchParams();
  if (pump) params.append('pump', pump);
  if (status) params.append('status', status);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(`${API_BASE}/employees${qs}`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

// --- Job Days & Events ---
export async function fetchJobDays(jobId) {
  const res = await fetch(`${API_BASE}/jobs/${jobId}/days`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function createJobDay(jobId, data) {
  const res = await fetch(`${API_BASE}/jobs/${jobId}/days`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed'); }
  return res.json();
}

export async function createEvent(dayId, data) {
  const res = await fetch(`${API_BASE}/days/${dayId}/events`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed'); }
  return res.json();
}

export async function createBulkEvents(dayId, events) {
  const res = await fetch(`${API_BASE}/days/${dayId}/events/bulk`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(events) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed'); }
  return res.json();
}

export async function updateEvent(eventId, data) {
  const res = await fetch(`${API_BASE}/events/${eventId}`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed'); }
  return res.json();
}

export async function deleteEvent(eventId) {
  const res = await fetch(`${API_BASE}/events/${eventId}`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to delete event');
  return res.json();
}

export async function deleteDay(dayId) {
  const res = await fetch(`${API_BASE}/days/${dayId}`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to delete day');
  return res.json();
}

// --- Equipment Issues ---
export async function fetchEquipmentIssues(status) {
  const qs = status ? `?status=${status}` : '';
  const res = await fetch(`${API_BASE}/equipment-issues${qs}`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function resolveEquipmentIssue(issueId, data) {
  const res = await fetch(`${API_BASE}/equipment-issues/${issueId}/resolve`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(data) });
  if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed'); }
  return res.json();
}

export async function getMe(token) {
  const res = await fetch(`${API_BASE}/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error('Unauthorized');
  }

  return res.json();
}
