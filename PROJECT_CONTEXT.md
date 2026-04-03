# FOAI Project Context

## What this is
A web app for Ahmed's cement pumping business in Kenya. Ahmed runs 5 concrete pumps (A1-A4, S1), each with a team (1 operator + 5 pipe specialists). The app replaces his manual workflow of logging jobs in iPhone Notes then re-entering into Google Sheets.

## The approach
We originally built a prototype in `/Users/abdillahiabdillahi/omar/` with React + Tailwind + FastAPI + SQLite. That prototype explored many ideas — job creation, daily event logging, inventory tracking, insights, etc. We went broad to understand the full picture.

Now in `/Users/abdillahiabdillahi/omar2/` we're rebuilding from scratch, taking only the things we confirmed work. The old omar folder is a reference — we look at it for ideas but don't copy blindly. Every feature gets discussed and confirmed before building.

## Tech stack
- **Frontend:** React + Tailwind CSS + Vite (dark glassmorphism theme, blue/purple gradients)
- **Backend:** FastAPI + SQLite
- **Auth:** JWT (username: ahmed, password: jonsnow)
- **Ports:** Backend on 8000, Frontend on 5173 (Vite proxies /api to backend)

## What's built so far

### Backend (all tables + API)
**Auth:** users table, login/me endpoints

**Inventory system:**
- `pumps` — 5 pumps seeded (A1-A4, S1)
- `inventory_items` — 5 equipment types (5" Pipes, 4" Pipes, Clamps, Elbows, Reducers)
- `inventory_stock` — qty per item per location (pump or yard). 10 of each per pump + 10 in yard
- `inventory_movements` — audit log of every movement with job_id link
- API: GET inventory, GET pump inventory, POST move (handles transfers, purchases, broken/lost/stolen/sold)
- Golden rule: total inventory only changes on purchase (increase) or removal (decrease). Transfers just move things around.

**Jobs system:**
- `clients` — 3 seeded (Mr. Girnni, Ahmed Hassan/ABC Developers, Osman Ali)
- `suppliers` — 3 seeded (Margaret Concrete, Savannah Concrete, National Concrete)
- `locations` — 3 seeded (Kilimani, Westlands, Eastleigh)
- `sites` — 3 seeded, linked to clients + locations
- `agents` — with `default_rate` column (KSh/m³ — nullable, for special agent relationships)
- `employees` — 30 seeded (5 operators + 25 specialists, 6 per pump team)
- `jobs` — with `agent_rate` column, `mobilization`, status lifecycle (Created → In Progress → Completed → Invoiced → Closed)
- `job_pumps` — junction table (job can have multiple pumps)
- `job_suppliers` — junction table with rate per supplier
- `job_days` — day records per job
- `events` — event log per day (type, time, title, detail, data JSON)
- API: full CRUD for jobs, days, events. get_or_create pattern for lookup tables.

**Key decisions:**
- Job creation requires only: client + expected_start_date. Everything else optional, filled in later.
- Multiple suppliers per job, each with own rate
- Mobilization is job-level (one-time fee to client, not per supplier)
- Agent fee: 20 KSh/m³ for jobs < 200 m³, 50 KSh/m³ for ≥ 200 m³. Agents can have custom default_rate. Ahmed can override per job.
- Pumps optional at job creation — assigned later when job starts

### Frontend
**Login page:** Dark glassmorphism with blue/purple radial glows, centered card

**Dashboard:** Tab navigation (Jobs, Inventory)

**Inventory tab (V3 style):**
- Full stock table: items × locations (A1-A4, S1, Yard) with totals
- Expandable rows with progress bars showing distribution
- Action buttons: Transfer, Purchase, Report Issue (broken/lost/stolen/sold)
- Movement history timeline
- All data from API, actions update the database

**Jobs tab:**
- Job list with status badges, m³, pumps, suppliers
- Create job form: client + start date required, dropdowns for client/site/location with + Add New, supplier entries with rate buttons, pump toggles, project type pills, agent selection
- Job detail page: header (client/site/location/status), stat cards, collapsible sections with per-section Edit buttons
- Inline editing: dropdowns match create form (client, site, location from DB with add new), project type pills, source dropdown, date pickers, pump toggles, supplier cards with rate buttons
- "Start Logging →" button at bottom (placeholder — will navigate to Logging tab)

## What's NOT built yet

### Frontend: Agent rate logic
- When source = "Agent referral" and agent selected, auto-calculate rate based on expected m³
- Show rate with override option
- Show estimated fee
- Phone number field when adding new agent

### Logging tab
- Separate tab where Ahmed selects a job and logs daily events
- Events: truck loads (supplier, m³, truck number, time), fuel gauge readings, equipment movements, costs, crew attendance
- Each event updates relevant tables (e.g. equipment movement updates inventory_stock)
- Mini inventory view showing job's pump equipment
- Day start/end checks
- Discrepancy flagging when equipment counts don't match

### Other tabs planned
- Staff/People tab
- Insights tab (charts, analytics)

## Ahmed's workflow (for context)
1. Gets a call about a new job → creates job entry (client + start date minimum)
2. Before the job → fills in more details (pump assignment, supplier, site, etc.)
3. Day of the job → operator sends fuel gauge photo, crew arrives, work happens
4. Throughout the day → suppliers deliver concrete (truck loads), equipment may move between teams
5. End of day → operator sends equipment count, truck load records, fuel status
6. Ahmed logs everything → events update stats and inventory
7. Job completes → invoice supplier, track payment, close job

## Key pain points for Ahmed
1. **Equipment loss/theft** — needs to track where everything is and flag discrepancies
2. **Manual double-entry** — currently writes in Notes then re-enters in Sheets
3. **No visibility** — can't easily see total m³ pumped, revenue, costs, profit
4. **Supplier invoicing** — needs accurate truck load records to invoice suppliers

## Questions still to ask Ahmed
See `/Users/abdillahiabdillahi/.claude/projects/-Users-abdillahiabdillahi-omar/memory/project_questions_for_ahmed.md` for the full list (31 questions).

## File structure
```
omar2/
├── backend/
│   ├── main.py          # FastAPI app, all tables, all endpoints
│   ├── app.db           # SQLite database (auto-created)
│   ├── requirements.txt
│   └── venv/
├── frontend/
│   ├── src/
│   │   ├── api.js       # All API functions
│   │   ├── auth.jsx     # Auth context + useAuth hook
│   │   ├── App.jsx      # Router (login + protected dashboard)
│   │   ├── main.jsx     # Entry point
│   │   ├── index.css    # Tailwind import
│   │   └── pages/
│   │       ├── LoginPage.jsx
│   │       ├── DashboardPage.jsx    # Tabs: Jobs, Inventory
│   │       ├── Jobs.jsx             # Job list
│   │       ├── JobCreateForm.jsx    # Create job form
│   │       ├── JobDetail.jsx        # Job detail + inline editing
│   │       ├── InventoryV3.jsx      # Inventory table + actions
│   │       ├── InventoryV1.jsx      # (unused — item-focused view)
│   │       ├── InventoryV2.jsx      # (unused — pump-focused view)
│   │       └── Inventory.jsx        # (unused — combined view)
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── PROJECT_CONTEXT.md   # This file
└── TODO.md              # Current tasks
```

## How to run
```bash
# Backend
cd omar2/backend && source venv/bin/activate && uvicorn main:app --reload --port 8000

# Frontend
cd omar2/frontend && npm run dev

# Reset database
rm omar2/backend/app.db  # Backend auto-recreates with seed data on restart
```
