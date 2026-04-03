# TODO — omar2 (FOAI)

## Just completed
- Backend: Added `agent_rate` to jobs table, `default_rate` to agents table
- Backend: API returns `agent_rate` and `agent_default_rate` in job responses
- Backend: Create job accepts `agent_rate` field

## Next up — Frontend agent rate
- JobCreateForm: When source = "Agent referral" and agent selected:
  - Auto-calculate rate: 20 KSh/m³ if expected_m3 < 200, else 50 KSh/m³
  - If agent has default_rate, use that instead
  - Show calculated rate with option to override
  - Show estimated fee: rate × expected_m3
  - Send agent_rate in create job payload
- JobCreateForm: Add phone number field when adding new agent
- JobDetail: Show agent rate and estimated/actual fee in edit mode

## Backend done
- Auth (users table, JWT)
- Inventory (pumps, items, stock, movements + API)
- Jobs (jobs, job_pumps, job_suppliers, clients, suppliers, sites, locations, agents, employees + full CRUD API)
- Days & Events (job_days, events + CRUD API)
- Agent rate fields (agent_rate on jobs, default_rate on agents)

## Frontend done
- Login page (dark glassmorphism)
- Dashboard with tabs (Jobs, Inventory)
- Inventory tab (V3: table + actions + movement history + expandable rows with bars)
- Jobs tab (list + create form + detail page with inline editing)

## Future tabs
- Logging tab — select job, log daily events (truck loads, fuel, equipment, etc.)
  - "Start Logging" button on job detail navigates here
  - Mini inventory view for job's pumps
  - Events update inventory_stock table
  - Discrepancy flagging
- Staff tab
- Insights tab
