import os
import sqlite3
from datetime import datetime, timedelta, timezone
from contextlib import contextmanager

import bcrypt
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt
from pydantic import BaseModel

SECRET_KEY = os.environ.get("SECRET_KEY", "change-me-in-production-use-a-real-secret")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24
DB_PATH = os.path.join(os.path.dirname(__file__), "app.db")

app = FastAPI(title="Cement Dashboard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/login")


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())


@contextmanager
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def init_db():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                hashed_password TEXT NOT NULL
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS pumps (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                status TEXT DEFAULT 'Active'
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS inventory_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS inventory_stock (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                item_id INTEGER NOT NULL REFERENCES inventory_items(id),
                location_type TEXT NOT NULL,
                location_id INTEGER,
                qty INTEGER DEFAULT 0,
                UNIQUE(item_id, location_type, location_id)
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS inventory_movements (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                item_id INTEGER NOT NULL REFERENCES inventory_items(id),
                movement_type TEXT NOT NULL,
                from_location_type TEXT,
                from_location_id INTEGER,
                to_location_type TEXT,
                to_location_id INTEGER,
                qty INTEGER NOT NULL,
                reason TEXT,
                job_id INTEGER REFERENCES jobs(id),
                job_day_id INTEGER REFERENCES job_days(id),
                equipment_issue_id INTEGER REFERENCES equipment_issues(id),
                event_id INTEGER REFERENCES events(id),
                date TEXT NOT NULL,
                created_at TEXT DEFAULT (datetime('now', 'localtime'))
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS clients (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_name TEXT NOT NULL,
                contact_name TEXT,
                phone TEXT,
                location TEXT,
                created_at TEXT DEFAULT (datetime('now', 'localtime'))
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS suppliers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_name TEXT NOT NULL,
                contact_name TEXT,
                code TEXT,
                phone TEXT,
                location TEXT,
                created_at TEXT DEFAULT (datetime('now', 'localtime'))
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS locations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS sites (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                client_id INTEGER REFERENCES clients(id),
                location_id INTEGER NOT NULL REFERENCES locations(id),
                google_maps_link TEXT,
                created_at TEXT DEFAULT (datetime('now', 'localtime'))
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS agents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                phone TEXT,
                default_rate INTEGER,
                created_at TEXT DEFAULT (datetime('now', 'localtime'))
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS agent_rate_tiers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                min_m3 INTEGER NOT NULL,
                rate INTEGER NOT NULL,
                created_at TEXT DEFAULT (datetime('now', 'localtime'))
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS employees (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                role TEXT,
                default_pump_id INTEGER REFERENCES pumps(id),
                phone TEXT,
                id_number TEXT,
                daily_wage INTEGER,
                start_date TEXT,
                end_date TEXT,
                status TEXT DEFAULT 'Active',
                created_at TEXT DEFAULT (datetime('now', 'localtime'))
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS jobs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                client_id INTEGER REFERENCES clients(id),
                site_id INTEGER REFERENCES sites(id),
                agent_id INTEGER REFERENCES agents(id),
                project_type TEXT,
                agent_rate INTEGER,
                mobilization INTEGER DEFAULT 0,
                expected_start_date TEXT,
                expected_duration INTEGER,
                expected_m3 INTEGER,
                actual_start_date TEXT,
                end_date TEXT,
                actual_m3 INTEGER DEFAULT 0,
                status TEXT DEFAULT 'Created',
                source TEXT,
                site_contact TEXT,
                site_phone TEXT,
                notes TEXT,
                created_at TEXT DEFAULT (datetime('now', 'localtime'))
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS job_pumps (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id INTEGER NOT NULL REFERENCES jobs(id),
                pump_id INTEGER NOT NULL REFERENCES pumps(id)
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS job_suppliers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id INTEGER NOT NULL REFERENCES jobs(id),
                supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
                rate INTEGER
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS job_days (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id INTEGER NOT NULL REFERENCES jobs(id),
                day_number INTEGER NOT NULL,
                date TEXT NOT NULL,
                created_at TEXT DEFAULT (datetime('now', 'localtime'))
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS equipment_issues (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id INTEGER NOT NULL REFERENCES jobs(id),
                job_day_id INTEGER NOT NULL REFERENCES job_days(id),
                item_id INTEGER NOT NULL REFERENCES inventory_items(id),
                pump_id INTEGER NOT NULL REFERENCES pumps(id),
                expected_qty INTEGER NOT NULL,
                actual_qty INTEGER NOT NULL,
                discrepancy INTEGER NOT NULL,
                reason TEXT,
                status TEXT DEFAULT 'pending',
                responsible_employees TEXT,
                resolved_at TEXT,
                notes TEXT,
                created_at TEXT DEFAULT (datetime('now', 'localtime'))
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_day_id INTEGER NOT NULL REFERENCES job_days(id),
                type TEXT NOT NULL,
                time TEXT,
                title TEXT,
                detail TEXT,
                data TEXT,
                created_at TEXT DEFAULT (datetime('now', 'localtime'))
            )
        """)

        conn.commit()

        # Seed user
        if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
            hashed = hash_password("jonsnow")
            conn.execute("INSERT INTO users (username, hashed_password) VALUES (?, ?)", ("ahmed", hashed))
            conn.commit()

        # Seed pumps
        if conn.execute("SELECT COUNT(*) FROM pumps").fetchone()[0] == 0:
            for name in ['A1', 'A2', 'A3', 'A4', 'S1']:
                conn.execute("INSERT INTO pumps (name) VALUES (?)", (name,))
            conn.commit()

        # Seed inventory items
        if conn.execute("SELECT COUNT(*) FROM inventory_items").fetchone()[0] == 0:
            for name in ['5" Pipes', '4" Pipes', 'Clamps', 'Elbows', 'Reducers']:
                conn.execute("INSERT INTO inventory_items (name) VALUES (?)", (name,))
            conn.commit()

        # Seed inventory stock
        if conn.execute("SELECT COUNT(*) FROM inventory_stock").fetchone()[0] == 0:
            items = {r["name"]: r["id"] for r in conn.execute("SELECT * FROM inventory_items").fetchall()}
            pumps_map = {r["name"]: r["id"] for r in conn.execute("SELECT * FROM pumps").fetchall()}
            for pump_name, pump_id in pumps_map.items():
                for item_name, item_id in items.items():
                    conn.execute("INSERT INTO inventory_stock (item_id, location_type, location_id, qty) VALUES (?, 'pump', ?, 10)", (item_id, pump_id))
            for item_name, item_id in items.items():
                conn.execute("INSERT INTO inventory_stock (item_id, location_type, location_id, qty) VALUES (?, 'yard', NULL, 10)", (item_id,))
            conn.commit()

        # Seed clients
        if conn.execute("SELECT COUNT(*) FROM clients").fetchone()[0] == 0:
            for company_name, contact_name, phone, loc in [
                ('Girnni', 'Mr. Girnni', '+254 722 111 222', 'Kilimani'),
                ('ABC Developers', 'Ahmed Hassan', '+254 733 222 333', 'Westlands'),
                ('Osman Construction', 'Osman Ali', '+254 744 333 444', 'Eastleigh'),
            ]:
                conn.execute("INSERT INTO clients (contact_name, company_name, phone, location) VALUES (?, ?, ?, ?)", (contact_name, company_name, phone, loc))
            conn.commit()

        # Seed suppliers
        if conn.execute("SELECT COUNT(*) FROM suppliers").fetchone()[0] == 0:
            for company_name, code, contact_name, phone in [
                ('Margaret Concrete', 'M', 'Margaret Wanjiku', '+254 722 999 111'),
                ('Savannah Concrete', 'S', 'Daniel Oloo', '+254 733 888 222'),
                ('National Concrete', 'N', 'Peter Njeru', '+254 744 777 333'),
            ]:
                conn.execute("INSERT INTO suppliers (company_name, code, contact_name, phone) VALUES (?, ?, ?, ?)", (company_name, code, contact_name, phone))
            conn.commit()

        # Seed locations
        if conn.execute("SELECT COUNT(*) FROM locations").fetchone()[0] == 0:
            for name in ['Kilimani', 'Westlands', 'Eastleigh']:
                conn.execute("INSERT INTO locations (name) VALUES (?)", (name,))
            conn.commit()

        # Seed sites
        if conn.execute("SELECT COUNT(*) FROM sites").fetchone()[0] == 0:
            for site_name, client_name, loc_name in [
                ('Girnni Residence', 'Girnni', 'Kilimani'),
                ('Sunrise Mall Phase 2', 'ABC Developers', 'Westlands'),
                ('Osman Commercial', 'Osman Construction', 'Eastleigh'),
            ]:
                cid = conn.execute("SELECT id FROM clients WHERE company_name = ?", (client_name,)).fetchone()["id"]
                lid = conn.execute("SELECT id FROM locations WHERE name = ?", (loc_name,)).fetchone()["id"]
                conn.execute("INSERT INTO sites (name, client_id, location_id) VALUES (?, ?, ?)", (site_name, cid, lid))
            conn.commit()

        # Seed agent rate tiers
        if conn.execute("SELECT COUNT(*) FROM agent_rate_tiers").fetchone()[0] == 0:
            for min_m3, rate in [(0, 20), (200, 50)]:
                conn.execute("INSERT INTO agent_rate_tiers (min_m3, rate) VALUES (?, ?)", (min_m3, rate))
            conn.commit()

        # Seed agents
        if conn.execute("SELECT COUNT(*) FROM agents").fetchone()[0] == 0:
            for name, phone, default_rate in [
                ('Yusuf Abdi', '+254712345678', None),
                ('Fatima Hassan', '+254723456789', 50),
                ('Musa Ibrahim', '+254734567890', None),
            ]:
                conn.execute("INSERT INTO agents (name, phone, default_rate) VALUES (?, ?, ?)", (name, phone, default_rate))
            conn.commit()

        # Seed employees (5 operators + 25 specialists)
        if conn.execute("SELECT COUNT(*) FROM employees").fetchone()[0] == 0:
            pumps_map = {r["name"]: r["id"] for r in conn.execute("SELECT * FROM pumps").fetchall()}
            employees_data = [
                ('James Ochieng', 'Pump Operator', 'A1', 1500), ('Samuel Kiprop', 'Pipe Specialist', 'A1', 800),
                ('Joseph Mutua', 'Pipe Specialist', 'A1', 800), ('Daniel Kibet', 'Pipe Specialist', 'A1', 800),
                ('Stephen Wanyama', 'Pipe Specialist', 'A1', 800), ('Kevin Omondi', 'Pipe Specialist', 'A1', 800),
                ('Hassan Omar', 'Pump Operator', 'A2', 1500), ('Michael Wafula', 'Pipe Specialist', 'A2', 800),
                ('George Onyango', 'Pipe Specialist', 'A2', 800), ('Patrick Kimani', 'Pipe Specialist', 'A2', 800),
                ('Robert Maina', 'Pipe Specialist', 'A2', 800), ('Francis Njuguna', 'Pipe Specialist', 'A2', 800),
                ('Peter Kamau', 'Pump Operator', 'A3', 1500), ('Brian Otieno', 'Pipe Specialist', 'A3', 800),
                ('Charles Wekesa', 'Pipe Specialist', 'A3', 800), ('Dennis Rotich', 'Pipe Specialist', 'A3', 800),
                ('Eric Cheruiyot', 'Pipe Specialist', 'A3', 800), ('Felix Barasa', 'Pipe Specialist', 'A3', 800),
                ('Isaac Mwangi', 'Pump Operator', 'A4', 1500), ('David Njoroge', 'Pipe Specialist', 'A4', 800),
                ('Andrew Kiptoo', 'Pipe Specialist', 'A4', 800), ('Martin Simiyu', 'Pipe Specialist', 'A4', 800),
                ('Victor Odhiambo', 'Pipe Specialist', 'A4', 800), ('William Korir', 'Pipe Specialist', 'A4', 800),
                ('Ali Abdi', 'Pump Operator', 'S1', 1500), ('Abdul Mohamed', 'Pipe Specialist', 'S1', 800),
                ('Omar Hussein', 'Pipe Specialist', 'S1', 800), ('Yusuf Adan', 'Pipe Specialist', 'S1', 800),
                ('Ibrahim Noor', 'Pipe Specialist', 'S1', 800), ('Abdi Rashid', 'Pipe Specialist', 'S1', 800),
            ]
            for name, role, pump, wage in employees_data:
                pid = pumps_map.get(pump)
                conn.execute("INSERT INTO employees (name, role, default_pump_id, daily_wage) VALUES (?, ?, ?, ?)", (name, role, pid, wage))
            conn.commit()


init_db()

# Migrations for existing databases
with get_db() as conn:
    cols = [r["name"] for r in conn.execute("PRAGMA table_info(inventory_movements)").fetchall()]
    if "equipment_issue_id" not in cols:
        conn.execute("ALTER TABLE inventory_movements ADD COLUMN equipment_issue_id INTEGER REFERENCES equipment_issues(id)")
        conn.commit()
    if "job_day_id" not in cols:
        conn.execute("ALTER TABLE inventory_movements ADD COLUMN job_day_id INTEGER REFERENCES job_days(id)")
        conn.commit()
    if "event_id" not in cols:
        conn.execute("ALTER TABLE inventory_movements ADD COLUMN event_id INTEGER REFERENCES events(id)")
        conn.commit()


# --- Event effect helpers ---

def reverse_equipment_transfer(conn, event_id, event_data, job_id, day_id):
    """Reverse stock changes and delete movement record for an equipment_transfer event."""
    if not event_data:
        return
    d = event_data if isinstance(event_data, dict) else json.loads(event_data)
    item_row = conn.execute("SELECT id FROM inventory_items WHERE name = ?", (d.get("item"),)).fetchone()
    if not item_row:
        return
    item_id = item_row["id"]
    qty = d.get("qty", 0)
    if qty <= 0:
        return
    from_loc = d.get("from", "")
    to_loc = d.get("to", "")
    from_type = "yard" if from_loc == "Yard" else "pump"
    to_type = "yard" if to_loc == "Yard" else "pump"
    from_id = None if from_loc == "Yard" else conn.execute("SELECT id FROM pumps WHERE name = ?", (from_loc,)).fetchone()
    to_id = None if to_loc == "Yard" else conn.execute("SELECT id FROM pumps WHERE name = ?", (to_loc,)).fetchone()
    from_pump_id = from_id["id"] if from_id else None
    to_pump_id = to_id["id"] if to_id else None

    # Reverse: increment source back, decrement destination back
    conn.execute("UPDATE inventory_stock SET qty = qty + ? WHERE item_id = ? AND location_type = ? AND location_id IS ?",
                 (qty, item_id, from_type, from_pump_id))
    conn.execute("UPDATE inventory_stock SET qty = qty - ? WHERE item_id = ? AND location_type = ? AND location_id IS ?",
                 (qty, item_id, to_type, to_pump_id))

    # Delete the movement record
    if event_id:
        conn.execute("DELETE FROM inventory_movements WHERE event_id = ?", (event_id,))
    else:
        conn.execute("DELETE FROM inventory_movements WHERE id = (SELECT id FROM inventory_movements WHERE item_id = ? AND job_id IS ? AND job_day_id IS ? AND from_location_type = ? AND from_location_id IS ? AND to_location_type = ? AND to_location_id IS ? AND qty = ? LIMIT 1)",
                     (item_id, job_id, day_id, from_type, from_pump_id, to_type, to_pump_id, qty))


def reverse_day_end(conn, event_data, job_id, day_id):
    """Delete PENDING equipment_issues created by a day_end event. Resolved issues are preserved."""
    if not event_data:
        return
    d = event_data if isinstance(event_data, dict) else json.loads(event_data)
    pump_name = d.get("pump")
    if pump_name:
        pump_row = conn.execute("SELECT id FROM pumps WHERE name = ?", (pump_name,)).fetchone()
    else:
        pump_row = conn.execute("SELECT p.id FROM job_pumps jp JOIN pumps p ON jp.pump_id = p.id WHERE jp.job_id = ? LIMIT 1", (job_id,)).fetchone()
    if not pump_row:
        return
    conn.execute("DELETE FROM equipment_issues WHERE job_day_id = ? AND pump_id = ? AND status = 'pending'", (day_id, pump_row["id"]))


def adjust_day_end_expected(conn, day_id, item_name, pump_name, delta):
    """Adjust day_end event expected values when a transfer on the same day changes.
    delta is positive if pump gained stock, negative if lost."""
    if delta == 0 or not pump_name or pump_name == "Yard":
        return
    day_ends = conn.execute("SELECT * FROM events WHERE job_day_id = ? AND type = 'day_end'", (day_id,)).fetchall()
    for de in day_ends:
        if not de["data"]:
            continue
        data = json.loads(de["data"])
        if data.get("pump") != pump_name:
            continue
        equipment = data.get("equipment", [])
        updated = False
        for eq in equipment:
            if eq.get("item") == item_name:
                eq["expected"] = eq.get("expected", 0) + delta
                updated = True
        if updated:
            conn.execute("UPDATE events SET data = ? WHERE id = ?", (json.dumps(data), de["id"]))
            # Re-run equipment issues: reverse old pending, create new
            day_row = conn.execute("SELECT * FROM job_days WHERE id = ?", (day_id,)).fetchone()
            if day_row:
                reverse_day_end(conn, data, day_row["job_id"], day_id)
                pump_row = conn.execute("SELECT id FROM pumps WHERE name = ?", (pump_name,)).fetchone()
                if pump_row:
                    for eq in equipment:
                        expected = eq.get("expected", 0)
                        actual = eq.get("actual", 0)
                        if expected != actual:
                            item_row = conn.execute("SELECT id FROM inventory_items WHERE name = ?", (eq.get("item"),)).fetchone()
                            if item_row:
                                existing = conn.execute("SELECT id FROM equipment_issues WHERE job_day_id = ? AND item_id = ? AND pump_id = ? AND status = 'resolved'", (day_id, item_row["id"], pump_row["id"])).fetchone()
                                if not existing:
                                    conn.execute("INSERT INTO equipment_issues (job_id, job_day_id, item_id, pump_id, expected_qty, actual_qty, discrepancy) VALUES (?, ?, ?, ?, ?, ?, ?)",
                                                 (day_row["job_id"], day_id, item_row["id"], pump_row["id"], expected, actual, expected - actual))


def recalculate_job_m3(conn, job_id):
    """Recalculate actual_m3 for a job by summing all truck event m3 values."""
    total_m3 = 0
    all_days = conn.execute("SELECT id FROM job_days WHERE job_id = ?", (job_id,)).fetchall()
    for d in all_days:
        evts = conn.execute("SELECT data FROM events WHERE job_day_id = ? AND type = 'truck'", (d["id"],)).fetchall()
        for e in evts:
            if e["data"]:
                edata = json.loads(e["data"])
                total_m3 += edata.get("m3", 0)
    conn.execute("UPDATE jobs SET actual_m3 = ? WHERE id = ?", (total_m3, job_id))


def reverse_event_effects(conn, event_row):
    """Reverse all side effects of an event."""
    event_id = event_row["id"]
    event_type = event_row["type"]
    event_data = json.loads(event_row["data"]) if event_row["data"] else None
    day_row = conn.execute("SELECT * FROM job_days WHERE id = ?", (event_row["job_day_id"],)).fetchone()
    if not day_row:
        return
    job_id = day_row["job_id"]
    day_id = day_row["id"]

    if event_type == "equipment_transfer":
        reverse_equipment_transfer(conn, event_id, event_data, job_id, day_id)
    elif event_type == "day_end":
        reverse_day_end(conn, event_data, job_id, day_id)


def apply_event_effects(conn, event_id, event_type, event_data, day_id):
    """Apply side effects for an event (truck m3, day_end equipment issues, transfer stock)."""
    day_row = conn.execute("SELECT * FROM job_days WHERE id = ?", (day_id,)).fetchone()
    job_id = day_row["job_id"] if day_row else None
    if not job_id:
        return

    if event_type == "truck" and event_data:
        recalculate_job_m3(conn, job_id)

    elif event_type == "day_end" and event_data and event_data.get("equipment"):
        pump_name = event_data.get("pump")
        if pump_name:
            pump_row = conn.execute("SELECT id FROM pumps WHERE name = ?", (pump_name,)).fetchone()
        else:
            pump_row = conn.execute("SELECT p.id FROM job_pumps jp JOIN pumps p ON jp.pump_id = p.id WHERE jp.job_id = ? LIMIT 1", (job_id,)).fetchone()
        for eq in event_data["equipment"]:
            expected = eq.get("expected", 0)
            actual = eq.get("actual", 0)
            if expected != actual:
                item_row = conn.execute("SELECT id FROM inventory_items WHERE name = ?", (eq.get("item"),)).fetchone()
                if item_row and pump_row:
                    # Skip if a resolved issue already exists for this combination
                    existing = conn.execute("SELECT id FROM equipment_issues WHERE job_day_id = ? AND item_id = ? AND pump_id = ? AND status = 'resolved'", (day_id, item_row["id"], pump_row["id"])).fetchone()
                    if not existing:
                        conn.execute("INSERT INTO equipment_issues (job_id, job_day_id, item_id, pump_id, expected_qty, actual_qty, discrepancy) VALUES (?, ?, ?, ?, ?, ?, ?)",
                                     (job_id, day_id, item_row["id"], pump_row["id"], expected, actual, expected - actual))

    elif event_type == "equipment_transfer" and event_data:
        d = event_data
        item_row = conn.execute("SELECT id FROM inventory_items WHERE name = ?", (d.get("item"),)).fetchone()
        if item_row:
            item_id = item_row["id"]
            qty = d.get("qty", 0)
            from_loc = d.get("from", "")
            to_loc = d.get("to", "")
            from_type = "yard" if from_loc == "Yard" else "pump"
            to_type = "yard" if to_loc == "Yard" else "pump"
            from_id = None if from_loc == "Yard" else conn.execute("SELECT id FROM pumps WHERE name = ?", (from_loc,)).fetchone()
            to_id = None if to_loc == "Yard" else conn.execute("SELECT id FROM pumps WHERE name = ?", (to_loc,)).fetchone()
            from_pump_id = from_id["id"] if from_id else None
            to_pump_id = to_id["id"] if to_id else None

            # Check stock
            stock = conn.execute("SELECT qty FROM inventory_stock WHERE item_id = ? AND location_type = ? AND location_id IS ?", (item_id, from_type, from_pump_id)).fetchone()
            if not stock or stock["qty"] < qty:
                have = stock["qty"] if stock else 0
                raise HTTPException(status_code=400, detail=f"Not enough {d.get('item')} at {from_loc} (have {have}, need {qty})")

            # Decrement source
            conn.execute("UPDATE inventory_stock SET qty = qty - ? WHERE item_id = ? AND location_type = ? AND location_id IS ?", (qty, item_id, from_type, from_pump_id))
            # Increment destination
            existing = conn.execute("SELECT id FROM inventory_stock WHERE item_id = ? AND location_type = ? AND location_id IS ?", (item_id, to_type, to_pump_id)).fetchone()
            if existing:
                conn.execute("UPDATE inventory_stock SET qty = qty + ? WHERE item_id = ? AND location_type = ? AND location_id IS ?", (qty, item_id, to_type, to_pump_id))
            else:
                conn.execute("INSERT INTO inventory_stock (item_id, location_type, location_id, qty) VALUES (?, ?, ?, ?)", (item_id, to_type, to_pump_id, qty))
            # Log movement with event_id
            conn.execute("""INSERT INTO inventory_movements (item_id, movement_type, from_location_type, from_location_id,
                            to_location_type, to_location_id, qty, reason, job_id, job_day_id, event_id, date)
                            VALUES (?, 'transfer', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                         (item_id, from_type, from_pump_id, to_type, to_pump_id, qty,
                          d.get("reason"), job_id, day_id, event_id, day_row["date"] if day_row else None))


class Token(BaseModel):
    access_token: str
    token_type: str


class UserOut(BaseModel):
    id: int
    username: str


def authenticate_user(username: str, password: str):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
        if row is None:
            return None
        if not verify_password(password, row["hashed_password"]):
            return None
        return dict(row)


def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(token: str = Depends(oauth2_scheme)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
        if row is None:
            raise credentials_exception
        return dict(row)


@app.post("/api/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends()):
    user = authenticate_user(form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = create_access_token(data={"sub": user["username"]})
    return {"access_token": access_token, "token_type": "bearer"}


@app.get("/api/me", response_model=UserOut)
def read_current_user(current_user: dict = Depends(get_current_user)):
    return UserOut(id=current_user["id"], username=current_user["username"])


# --- Pumps ---
@app.get("/api/pumps")
def list_pumps(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM pumps ORDER BY name").fetchall()]


# --- Inventory ---
@app.get("/api/inventory")
def list_inventory(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        rows = conn.execute("""
            SELECT s.id, i.name as item, s.location_type, s.location_id, p.name as pump_name, s.qty
            FROM inventory_stock s
            JOIN inventory_items i ON s.item_id = i.id
            LEFT JOIN pumps p ON s.location_type = 'pump' AND s.location_id = p.id
            ORDER BY s.location_type, p.name, i.name
        """).fetchall()
        return [dict(r) for r in rows]


@app.get("/api/inventory/pump/{pump_name}")
def get_pump_inventory(pump_name: str, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        pump = conn.execute("SELECT id FROM pumps WHERE name = ?", (pump_name,)).fetchone()
        if not pump:
            raise HTTPException(status_code=404, detail="Pump not found")
        rows = conn.execute("""
            SELECT i.name as item, s.qty
            FROM inventory_stock s
            JOIN inventory_items i ON s.item_id = i.id
            WHERE s.location_type = 'pump' AND s.location_id = ?
            ORDER BY i.name
        """, (pump["id"],)).fetchall()
        return [dict(r) for r in rows]


@app.get("/api/inventory/items")
def list_inventory_items(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM inventory_items ORDER BY name").fetchall()]


class InventoryMove(BaseModel):
    item: str
    qty: int
    movement_type: str  # transfer, purchase, broken, lost, stolen, decommissioned
    from_location_type: str | None = None  # pump, yard
    from_location_id: str | None = None    # pump name (resolved to id)
    to_location_type: str | None = None    # pump, yard
    to_location_id: str | None = None      # pump name (resolved to id)
    reason: str | None = None
    date: str | None = None


@app.post("/api/inventory/move")
def move_inventory(move: InventoryMove, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        # Resolve item
        item_row = conn.execute("SELECT id FROM inventory_items WHERE name = ?", (move.item,)).fetchone()
        if not item_row:
            raise HTTPException(status_code=404, detail=f"Item '{move.item}' not found")
        item_id = item_row["id"]

        # Resolve pump IDs
        from_id = None
        if move.from_location_type == 'pump' and move.from_location_id:
            pump_row = conn.execute("SELECT id FROM pumps WHERE name = ?", (move.from_location_id,)).fetchone()
            if not pump_row:
                raise HTTPException(status_code=404, detail=f"Pump '{move.from_location_id}' not found")
            from_id = pump_row["id"]

        to_id = None
        if move.to_location_type == 'pump' and move.to_location_id:
            pump_row = conn.execute("SELECT id FROM pumps WHERE name = ?", (move.to_location_id,)).fetchone()
            if not pump_row:
                raise HTTPException(status_code=404, detail=f"Pump '{move.to_location_id}' not found")
            to_id = pump_row["id"]

        # Decrease source stock
        if move.from_location_type:
            from_loc_id = from_id if move.from_location_type == 'pump' else None
            stock = conn.execute(
                "SELECT qty FROM inventory_stock WHERE item_id = ? AND location_type = ? AND location_id IS ?",
                (item_id, move.from_location_type, from_loc_id)
            ).fetchone()
            if not stock or stock["qty"] < move.qty:
                raise HTTPException(status_code=400, detail=f"Not enough {move.item} at {move.from_location_type}/{move.from_location_id or 'yard'} (have {stock['qty'] if stock else 0}, need {move.qty})")
            conn.execute(
                "UPDATE inventory_stock SET qty = qty - ? WHERE item_id = ? AND location_type = ? AND location_id IS ?",
                (move.qty, item_id, move.from_location_type, from_loc_id)
            )

        # Increase destination stock
        if move.to_location_type:
            to_loc_id = to_id if move.to_location_type == 'pump' else None
            existing = conn.execute(
                "SELECT id FROM inventory_stock WHERE item_id = ? AND location_type = ? AND location_id IS ?",
                (item_id, move.to_location_type, to_loc_id)
            ).fetchone()
            if existing:
                conn.execute(
                    "UPDATE inventory_stock SET qty = qty + ? WHERE item_id = ? AND location_type = ? AND location_id IS ?",
                    (move.qty, item_id, move.to_location_type, to_loc_id)
                )
            else:
                conn.execute(
                    "INSERT INTO inventory_stock (item_id, location_type, location_id, qty) VALUES (?, ?, ?, ?)",
                    (item_id, move.to_location_type, to_loc_id, move.qty)
                )

        # Log the movement
        move_date = move.date or datetime.now().strftime('%Y-%m-%d')
        conn.execute(
            """INSERT INTO inventory_movements (item_id, movement_type, from_location_type, from_location_id,
               to_location_type, to_location_id, qty, reason, date)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (item_id, move.movement_type, move.from_location_type, from_id,
             move.to_location_type, to_id, move.qty, move.reason, move_date)
        )

        conn.commit()
        return {"ok": True}


@app.get("/api/inventory/movements")
def list_movements(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        rows = conn.execute("""
            SELECT m.id, i.name as item, m.movement_type, m.from_location_type,
                   fp.name as from_pump, m.to_location_type, tp.name as to_pump,
                   m.qty, m.reason, m.date, m.created_at, m.job_id,
                   s.name as job_site, c.company_name as job_client,
                   jd.day_number, m.job_day_id,
                   ei.expected_qty, ei.actual_qty, ei.discrepancy as ei_discrepancy,
                   ei.responsible_employees as ei_responsible, ei.notes as ei_notes
            FROM inventory_movements m
            JOIN inventory_items i ON m.item_id = i.id
            LEFT JOIN pumps fp ON m.from_location_id = fp.id
            LEFT JOIN pumps tp ON m.to_location_id = tp.id
            LEFT JOIN jobs j ON m.job_id = j.id
            LEFT JOIN sites st ON j.site_id = st.id
            LEFT JOIN clients c ON j.client_id = c.id
            LEFT JOIN sites s ON j.site_id = s.id
            LEFT JOIN job_days jd ON m.job_day_id = jd.id
            LEFT JOIN equipment_issues ei ON m.equipment_issue_id = ei.id
            ORDER BY m.id DESC
        """).fetchall()
        results = []
        for r in rows:
            d = dict(r)
            if d.get("ei_responsible"):
                try:
                    emp_ids = json.loads(d["ei_responsible"])
                    names = conn.execute(
                        f"SELECT name FROM employees WHERE id IN ({','.join('?' * len(emp_ids))})", emp_ids
                    ).fetchall()
                    d["ei_responsible_names"] = [n["name"] for n in names]
                except Exception:
                    d["ei_responsible_names"] = []
            else:
                d["ei_responsible_names"] = []
            results.append(d)
        return results


# --- Lookup table endpoints ---
import json

_lookup_columns = {
    "clients": "company_name",
    "suppliers": "company_name",
}

def get_or_create(conn, table, name):
    if not name:
        return None
    col = _lookup_columns.get(table, "name")
    row = conn.execute(f"SELECT id FROM {table} WHERE {col} = ?", (name,)).fetchone()
    if row:
        return row["id"]
    cursor = conn.execute(f"INSERT INTO {table} ({col}) VALUES (?)", (name,))
    conn.commit()
    return cursor.lastrowid


@app.get("/api/clients")
def list_clients(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM clients ORDER BY company_name").fetchall()]

@app.get("/api/suppliers")
def list_suppliers(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM suppliers ORDER BY company_name").fetchall()]

@app.post("/api/clients")
def create_client(data: dict, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM clients WHERE company_name = ?", (data["company_name"],)).fetchone()
        if existing:
            return dict(existing)
        cursor = conn.execute("INSERT INTO clients (contact_name, company_name, phone, location) VALUES (?, ?, ?, ?)",
                              (data.get("contact_name"), data.get("company_name"), data.get("phone"), data.get("location")))
        conn.commit()
        return dict(conn.execute("SELECT * FROM clients WHERE id = ?", (cursor.lastrowid,)).fetchone())

@app.patch("/api/clients/{client_id}")
def update_client(client_id: int, data: dict, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        for field in ["contact_name", "company_name", "phone", "location"]:
            if field in data:
                conn.execute(f"UPDATE clients SET {field} = ? WHERE id = ?", (data[field], client_id))
        conn.commit()
        return dict(conn.execute("SELECT * FROM clients WHERE id = ?", (client_id,)).fetchone())

@app.delete("/api/clients/{client_id}")
def delete_client(client_id: int, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        job_count = conn.execute("SELECT COUNT(*) FROM jobs WHERE client_id = ?", (client_id,)).fetchone()[0]
        if job_count:
            raise HTTPException(status_code=409, detail=f"Cannot delete: client is used by {job_count} job(s)")
        site_count = conn.execute("SELECT COUNT(*) FROM sites WHERE client_id = ?", (client_id,)).fetchone()[0]
        if site_count:
            raise HTTPException(status_code=409, detail=f"Cannot delete: client is linked to {site_count} site(s)")
        conn.execute("DELETE FROM clients WHERE id = ?", (client_id,))
        conn.commit()
        return {"ok": True}

@app.post("/api/suppliers")
def create_supplier(data: dict, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM suppliers WHERE company_name = ?", (data["company_name"],)).fetchone()
        if existing:
            return dict(existing)
        cursor = conn.execute("INSERT INTO suppliers (company_name, code, contact_name, phone, location) VALUES (?, ?, ?, ?, ?)",
                              (data["company_name"], data.get("code"), data.get("contact_name"), data.get("phone"), data.get("location")))
        conn.commit()
        return dict(conn.execute("SELECT * FROM suppliers WHERE id = ?", (cursor.lastrowid,)).fetchone())

@app.patch("/api/suppliers/{supplier_id}")
def update_supplier(supplier_id: int, data: dict, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        for field in ["company_name", "code", "contact_name", "phone", "location"]:
            if field in data:
                conn.execute(f"UPDATE suppliers SET {field} = ? WHERE id = ?", (data[field], supplier_id))
        conn.commit()
        return dict(conn.execute("SELECT * FROM suppliers WHERE id = ?", (supplier_id,)).fetchone())

@app.delete("/api/suppliers/{supplier_id}")
def delete_supplier(supplier_id: int, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        job_count = conn.execute("SELECT COUNT(*) FROM job_suppliers js JOIN jobs j ON js.job_id = j.id WHERE js.supplier_id = ?", (supplier_id,)).fetchone()[0]
        if job_count:
            raise HTTPException(status_code=409, detail=f"Cannot delete: supplier is used by {job_count} job(s)")
        conn.execute("DELETE FROM suppliers WHERE id = ?", (supplier_id,))
        conn.commit()
        return {"ok": True}

@app.get("/api/agents")
def list_agents(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM agents ORDER BY name").fetchall()]

@app.post("/api/agents")
def create_agent(data: dict, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM agents WHERE name = ?", (data["name"],)).fetchone()
        if existing:
            return dict(existing)
        cursor = conn.execute("INSERT INTO agents (name, phone, default_rate) VALUES (?, ?, ?)",
                              (data["name"], data.get("phone"), data.get("default_rate")))
        conn.commit()
        return dict(conn.execute("SELECT * FROM agents WHERE id = ?", (cursor.lastrowid,)).fetchone())

@app.patch("/api/agents/{agent_id}")
def update_agent(agent_id: int, data: dict, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        agent = conn.execute("SELECT * FROM agents WHERE id = ?", (agent_id,)).fetchone()
        if not agent:
            raise HTTPException(status_code=404, detail="Agent not found")
        for field in ["name", "phone", "default_rate"]:
            if field in data:
                conn.execute(f"UPDATE agents SET {field} = ? WHERE id = ?", (data[field], agent_id))
        conn.commit()
        return dict(conn.execute("SELECT * FROM agents WHERE id = ?", (agent_id,)).fetchone())

@app.delete("/api/agents/{agent_id}")
def delete_agent(agent_id: int, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        job_count = conn.execute("SELECT COUNT(*) FROM jobs WHERE agent_id = ?", (agent_id,)).fetchone()[0]
        if job_count:
            raise HTTPException(status_code=409, detail=f"Cannot delete: agent is assigned to {job_count} job(s)")
        conn.execute("DELETE FROM agents WHERE id = ?", (agent_id,))
        conn.commit()
        return {"ok": True}

@app.get("/api/agent-rate-tiers")
def list_rate_tiers(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM agent_rate_tiers ORDER BY min_m3").fetchall()]

@app.post("/api/agent-rate-tiers")
def create_rate_tier(data: dict, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM agent_rate_tiers WHERE min_m3 = ?", (data["min_m3"],)).fetchone()
        if existing:
            raise HTTPException(status_code=409, detail=f"A tier for {data['min_m3']} m³ already exists")
        cursor = conn.execute("INSERT INTO agent_rate_tiers (min_m3, rate) VALUES (?, ?)",
                              (data["min_m3"], data["rate"]))
        conn.commit()
        return dict(conn.execute("SELECT * FROM agent_rate_tiers WHERE id = ?", (cursor.lastrowid,)).fetchone())

@app.patch("/api/agent-rate-tiers/{tier_id}")
def update_rate_tier(tier_id: int, data: dict, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        tier = conn.execute("SELECT * FROM agent_rate_tiers WHERE id = ?", (tier_id,)).fetchone()
        if not tier:
            raise HTTPException(status_code=404, detail="Tier not found")
        if "min_m3" in data:
            conn.execute("UPDATE agent_rate_tiers SET min_m3 = ? WHERE id = ?", (data["min_m3"], tier_id))
        if "rate" in data:
            conn.execute("UPDATE agent_rate_tiers SET rate = ? WHERE id = ?", (data["rate"], tier_id))
        conn.commit()
        return dict(conn.execute("SELECT * FROM agent_rate_tiers WHERE id = ?", (tier_id,)).fetchone())

@app.delete("/api/agent-rate-tiers/{tier_id}")
def delete_rate_tier(tier_id: int, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        count = conn.execute("SELECT COUNT(*) FROM agent_rate_tiers").fetchone()[0]
        if count <= 1:
            raise HTTPException(status_code=409, detail="Cannot delete: at least one rate tier is required")
        conn.execute("DELETE FROM agent_rate_tiers WHERE id = ?", (tier_id,))
        conn.commit()
        return {"ok": True}

@app.get("/api/sites")
def list_sites(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        rows = conn.execute("""
            SELECT s.*, c.contact_name as client_name, c.company_name as client_company, l.name as location_name
            FROM sites s
            LEFT JOIN clients c ON s.client_id = c.id
            LEFT JOIN locations l ON s.location_id = l.id
            ORDER BY s.name
        """).fetchall()
        return [dict(r) for r in rows]

@app.post("/api/sites")
def create_site(data: dict, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM sites WHERE name = ?", (data["name"],)).fetchone()
        if existing:
            return dict(existing)
        client_id = get_or_create(conn, "clients", data.get("client")) if data.get("client") else None
        location_id = get_or_create(conn, "locations", data.get("location")) if data.get("location") else None
        cursor = conn.execute("INSERT INTO sites (name, client_id, location_id, google_maps_link) VALUES (?, ?, ?, ?)",
                              (data["name"], client_id, location_id, data.get("google_maps_link")))
        conn.commit()
        row = conn.execute("""
            SELECT s.*, c.contact_name as client_name, c.company_name as client_company, l.name as location_name
            FROM sites s LEFT JOIN clients c ON s.client_id = c.id LEFT JOIN locations l ON s.location_id = l.id
            WHERE s.id = ?
        """, (cursor.lastrowid,)).fetchone()
        return dict(row)

@app.patch("/api/sites/{site_id}")
def update_site(site_id: int, data: dict, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        if "name" in data:
            conn.execute("UPDATE sites SET name = ? WHERE id = ?", (data["name"], site_id))
        if "client" in data:
            client_id = get_or_create(conn, "clients", data["client"]) if data["client"] else None
            conn.execute("UPDATE sites SET client_id = ? WHERE id = ?", (client_id, site_id))
        if "location" in data:
            location_id = get_or_create(conn, "locations", data["location"]) if data["location"] else None
            conn.execute("UPDATE sites SET location_id = ? WHERE id = ?", (location_id, site_id))
        if "google_maps_link" in data:
            conn.execute("UPDATE sites SET google_maps_link = ? WHERE id = ?", (data["google_maps_link"], site_id))
        conn.commit()
        row = conn.execute("""
            SELECT s.*, c.contact_name as client_name, c.company_name as client_company, l.name as location_name
            FROM sites s LEFT JOIN clients c ON s.client_id = c.id LEFT JOIN locations l ON s.location_id = l.id
            WHERE s.id = ?
        """, (site_id,)).fetchone()
        return dict(row)

@app.delete("/api/sites/{site_id}")
def delete_site(site_id: int, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        job_count = conn.execute("SELECT COUNT(*) FROM jobs WHERE site_id = ?", (site_id,)).fetchone()[0]
        if job_count:
            raise HTTPException(status_code=409, detail=f"Cannot delete: site is used by {job_count} job(s)")
        conn.execute("DELETE FROM sites WHERE id = ?", (site_id,))
        conn.commit()
        return {"ok": True}

@app.get("/api/locations")
def list_locations(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM locations ORDER BY name").fetchall()]

@app.get("/api/employees")
def list_employees(pump: str | None = None, status: str | None = None, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        query = """
            SELECT e.*, p.name as pump_name
            FROM employees e
            LEFT JOIN pumps p ON e.default_pump_id = p.id
            WHERE 1=1
        """
        params = []
        if pump:
            query += " AND p.name = ?"
            params.append(pump)
        if status:
            query += " AND e.status = ?"
            params.append(status)
        query += " ORDER BY e.role DESC, e.name"
        return [dict(r) for r in conn.execute(query, params).fetchall()]


# --- Job models ---
class SupplierEntry(BaseModel):
    name: str
    rate: int | None = None

class JobCreate(BaseModel):
    client: str
    expected_start_date: str | None = None
    site: str | None = None
    location: str | None = None
    project_type: str | None = None
    mobilization: int | None = 0
    suppliers: list[SupplierEntry] | None = None
    pumps: list[str] | None = None
    expected_duration: int | None = None
    expected_m3: int | None = None
    site_contact: str | None = None
    site_phone: str | None = None
    google_maps_link: str | None = None
    source: str | None = None
    agent: str | None = None
    agent_rate: int | None = None
    notes: str | None = None

class JobUpdate(BaseModel):
    client: str | None = None
    expected_start_date: str | None = None
    site: str | None = None
    location: str | None = None
    project_type: str | None = None
    mobilization: int | None = None
    suppliers: list[SupplierEntry] | None = None
    pumps: list[str] | None = None
    expected_duration: int | None = None
    expected_m3: int | None = None
    actual_start_date: str | None = None
    end_date: str | None = None
    actual_m3: int | None = None
    status: str | None = None
    site_contact: str | None = None
    site_phone: str | None = None
    google_maps_link: str | None = None
    source: str | None = None
    agent: str | None = None
    agent_rate: int | None = None
    notes: str | None = None


def job_row_to_dict(conn, row) -> dict:
    d = dict(row)
    client = conn.execute("SELECT company_name, contact_name FROM clients WHERE id = ?", (d.get("client_id"),)).fetchone() if d.get("client_id") else None
    agent = conn.execute("SELECT name, default_rate FROM agents WHERE id = ?", (d.get("agent_id"),)).fetchone() if d.get("agent_id") else None
    site_row = conn.execute("SELECT s.name, s.google_maps_link, l.name as location_name FROM sites s LEFT JOIN locations l ON s.location_id = l.id WHERE s.id = ?", (d.get("site_id"),)).fetchone() if d.get("site_id") else None
    pump_rows = conn.execute("SELECT p.name FROM job_pumps jp JOIN pumps p ON jp.pump_id = p.id WHERE jp.job_id = ?", (d["id"],)).fetchall()
    supplier_rows = conn.execute("SELECT s.company_name as name, js.rate FROM job_suppliers js JOIN suppliers s ON js.supplier_id = s.id WHERE js.job_id = ?", (d["id"],)).fetchall()

    return {
        "id": d["id"],
        "client": client["company_name"] if client else None,
        "client_contact": client["contact_name"] if client else None,
        "site": site_row["name"] if site_row else None,
        "location": site_row["location_name"] if site_row else None,
        "google_maps_link": site_row["google_maps_link"] if site_row else None,
        "project_type": d.get("project_type"),
        "mobilization": d.get("mobilization", 0),
        "suppliers": [{"name": r["name"], "rate": r["rate"]} for r in supplier_rows],
        "pumps": [r["name"] for r in pump_rows],
        "expected_start_date": d.get("expected_start_date"),
        "expected_duration": d.get("expected_duration"),
        "expected_m3": d.get("expected_m3"),
        "actual_start_date": d.get("actual_start_date"),
        "end_date": d.get("end_date"),
        "actual_m3": d.get("actual_m3", 0),
        "status": d.get("status", "Created"),
        "source": d.get("source"),
        "site_contact": d.get("site_contact"),
        "site_phone": d.get("site_phone"),
        "agent": agent["name"] if agent else None,
        "agent_default_rate": agent["default_rate"] if agent else None,
        "agent_rate": d.get("agent_rate"),
        "notes": d.get("notes"),
        "created_at": d.get("created_at"),
    }


@app.post("/api/jobs")
def create_job(job: JobCreate, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        client_id = get_or_create(conn, "clients", job.client)
        agent_id = get_or_create(conn, "agents", job.agent)
        location_id = get_or_create(conn, "locations", job.location)

        site_id = None
        if job.site:
            site_row = conn.execute("SELECT id FROM sites WHERE name = ?", (job.site,)).fetchone()
            if site_row:
                site_id = site_row["id"]
                conn.execute("UPDATE sites SET client_id = COALESCE(?, client_id), location_id = COALESCE(?, location_id), google_maps_link = COALESCE(?, google_maps_link) WHERE id = ?",
                             (client_id, location_id, job.google_maps_link, site_id))
            else:
                cursor = conn.execute("INSERT INTO sites (name, client_id, location_id, google_maps_link) VALUES (?, ?, ?, ?)",
                                      (job.site, client_id, location_id, job.google_maps_link))
                site_id = cursor.lastrowid

        cursor = conn.execute(
            """INSERT INTO jobs (client_id, site_id, agent_id, project_type, source, agent_rate, mobilization,
               expected_start_date, expected_duration, expected_m3, site_contact, site_phone, notes)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (client_id, site_id, agent_id, job.project_type, job.source, job.agent_rate, job.mobilization or 0,
             job.expected_start_date, job.expected_duration, job.expected_m3,
             job.site_contact, job.site_phone, job.notes))
        job_id = cursor.lastrowid

        if job.pumps:
            for pump_name in job.pumps:
                pump_id = get_or_create(conn, "pumps", pump_name)
                conn.execute("INSERT INTO job_pumps (job_id, pump_id) VALUES (?, ?)", (job_id, pump_id))

        if job.suppliers:
            for s in job.suppliers:
                supplier_id = get_or_create(conn, "suppliers", s.name)
                conn.execute("INSERT INTO job_suppliers (job_id, supplier_id, rate) VALUES (?, ?, ?)", (job_id, supplier_id, s.rate))

        conn.commit()
        row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
        return job_row_to_dict(conn, row)


@app.get("/api/jobs")
def list_jobs(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM jobs ORDER BY id DESC").fetchall()
        return [job_row_to_dict(conn, r) for r in rows]


@app.get("/api/jobs/{job_id}")
def get_job(job_id: int, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Job not found")
        return job_row_to_dict(conn, row)


@app.patch("/api/jobs/{job_id}")
def update_job(job_id: int, updates: JobUpdate, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Job not found")

        data = updates.model_dump(exclude_unset=True)

        if "client" in data:
            data["client_id"] = get_or_create(conn, "clients", data.pop("client"))
        if "agent" in data:
            data["agent_id"] = get_or_create(conn, "agents", data.pop("agent"))

        if "pumps" in data:
            pump_names = data.pop("pumps")
            conn.execute("DELETE FROM job_pumps WHERE job_id = ?", (job_id,))
            if pump_names:
                for name in pump_names:
                    pump_id = get_or_create(conn, "pumps", name)
                    conn.execute("INSERT INTO job_pumps (job_id, pump_id) VALUES (?, ?)", (job_id, pump_id))

        if "suppliers" in data:
            supplier_entries = data.pop("suppliers")
            conn.execute("DELETE FROM job_suppliers WHERE job_id = ?", (job_id,))
            if supplier_entries:
                for s in supplier_entries:
                    supplier_id = get_or_create(conn, "suppliers", s["name"])
                    conn.execute("INSERT INTO job_suppliers (job_id, supplier_id, rate) VALUES (?, ?, ?)", (job_id, supplier_id, s.get("rate")))

        if "site" in data or "location" in data or "google_maps_link" in data:
            site_name = data.pop("site", None)
            location_name = data.pop("location", None)
            google_maps = data.pop("google_maps_link", None)
            location_id = get_or_create(conn, "locations", location_name) if location_name else None
            if site_name:
                site_row = conn.execute("SELECT id FROM sites WHERE name = ?", (site_name,)).fetchone()
                if site_row:
                    data["site_id"] = site_row["id"]
                else:
                    site_client_id = data.get("client_id") or conn.execute("SELECT client_id FROM jobs WHERE id = ?", (job_id,)).fetchone()["client_id"]
                    cursor = conn.execute("INSERT INTO sites (name, client_id, location_id, google_maps_link) VALUES (?, ?, ?, ?)", (site_name, site_client_id, location_id, google_maps))
                    data["site_id"] = cursor.lastrowid

        data.pop("site", None)
        data.pop("location", None)
        data.pop("google_maps_link", None)

        allowed_job_fields = {"client_id", "site_id", "agent_id", "project_type", "agent_rate",
                              "mobilization", "expected_start_date", "expected_duration", "expected_m3",
                              "actual_start_date", "end_date", "actual_m3", "status", "source",
                              "site_contact", "site_phone", "notes"}
        data = {k: v for k, v in data.items() if k in allowed_job_fields}
        if data:
            set_clause = ", ".join(f"{k} = ?" for k in data)
            conn.execute(f"UPDATE jobs SET {set_clause} WHERE id = ?", (*data.values(), job_id))

        conn.commit()
        row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
        return job_row_to_dict(conn, row)


@app.delete("/api/jobs/{job_id}")
def delete_job(job_id: int, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Job not found")
        day_ids = [r["id"] for r in conn.execute("SELECT id FROM job_days WHERE job_id = ?", (job_id,)).fetchall()]
        for day_id in day_ids:
            conn.execute("DELETE FROM events WHERE job_day_id = ?", (day_id,))
        conn.execute("DELETE FROM job_days WHERE job_id = ?", (job_id,))
        conn.execute("DELETE FROM job_pumps WHERE job_id = ?", (job_id,))
        conn.execute("DELETE FROM job_suppliers WHERE job_id = ?", (job_id,))
        conn.execute("DELETE FROM jobs WHERE id = ?", (job_id,))
        conn.commit()
        return {"ok": True}


# --- Days & Events ---
class DayCreate(BaseModel):
    date: str
    day_number: int

class EventCreate(BaseModel):
    type: str
    time: str | None = None
    title: str | None = None
    detail: str | None = None
    data: dict | None = None

@app.post("/api/jobs/{job_id}/days")
def create_day(job_id: int, day: DayCreate, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        cursor = conn.execute("INSERT INTO job_days (job_id, day_number, date) VALUES (?, ?, ?)", (job_id, day.day_number, day.date))
        # Day 1 → set status to In Progress and actual_start_date
        if day.day_number == 1:
            conn.execute("UPDATE jobs SET status = 'In Progress', actual_start_date = COALESCE(actual_start_date, ?) WHERE id = ?",
                         (day.date, job_id))
        conn.commit()
        return {"id": cursor.lastrowid, "job_id": job_id, "dayNumber": day.day_number, "date": day.date, "events": []}

@app.get("/api/jobs/{job_id}/days")
def list_days(job_id: int, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        days = conn.execute("SELECT * FROM job_days WHERE job_id = ? ORDER BY day_number", (job_id,)).fetchall()
        result = []
        for d in days:
            events = conn.execute("SELECT * FROM events WHERE job_day_id = ? ORDER BY time, id", (d["id"],)).fetchall()
            result.append({
                "id": d["id"], "dayNumber": d["day_number"], "date": d["date"],
                "events": [{"id": e["id"], "type": e["type"], "time": e["time"], "title": e["title"], "detail": e["detail"], "data": json.loads(e["data"]) if e["data"] else None} for e in events],
            })
        return result

@app.delete("/api/days/{day_id}")
def delete_day(day_id: int, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        day_row = conn.execute("SELECT * FROM job_days WHERE id = ?", (day_id,)).fetchone()
        if not day_row:
            raise HTTPException(status_code=404, detail="Day not found")

        # Reverse all events in this day (reverse order for correctness)
        events = conn.execute("SELECT * FROM events WHERE job_day_id = ? ORDER BY id DESC", (day_id,)).fetchall()
        for ev in events:
            reverse_event_effects(conn, ev)

        conn.execute("DELETE FROM events WHERE job_day_id = ?", (day_id,))
        conn.execute("DELETE FROM job_days WHERE id = ?", (day_id,))

        # Recalculate m3 for the job
        recalculate_job_m3(conn, day_row["job_id"])

        conn.commit()
        return {"ok": True}

@app.post("/api/days/{day_id}/events")
def create_event(day_id: int, event: EventCreate, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        data_json = json.dumps(event.data) if event.data else None
        cursor = conn.execute("INSERT INTO events (job_day_id, type, time, title, detail, data) VALUES (?, ?, ?, ?, ?, ?)",
                              (day_id, event.type, event.time, event.title, event.detail, data_json))

        new_event_id = cursor.lastrowid
        apply_event_effects(conn, new_event_id, event.type, event.data, day_id)

        conn.commit()
        return {"id": new_event_id, "type": event.type, "time": event.time, "title": event.title, "detail": event.detail, "data": event.data}

@app.post("/api/days/{day_id}/events/bulk")
def create_events_bulk(day_id: int, events: list[EventCreate], current_user: dict = Depends(get_current_user)):
    results = []
    for event in events:
        result = create_event(day_id, event, current_user)
        results.append(result)
    return results

@app.patch("/api/events/{event_id}")
def update_event(event_id: int, event: EventCreate, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Event not found")

        old_data = json.loads(row["data"]) if row["data"] else None

        # Reverse old side effects
        if row["type"] in ("equipment_transfer", "day_end", "truck"):
            reverse_event_effects(conn, row)

        # Update the event record
        data_json = json.dumps(event.data) if event.data else None
        conn.execute("UPDATE events SET type = ?, time = ?, title = ?, detail = ?, data = ? WHERE id = ?",
                     (event.type, event.time, event.title, event.detail, data_json, event_id))

        # Apply new side effects
        if event.type in ("equipment_transfer", "day_end", "truck"):
            apply_event_effects(conn, event_id, event.type, event.data, row["job_day_id"])

        # Adjust day_end expected values when transfers change
        if row["type"] == "equipment_transfer" or event.type == "equipment_transfer":
            day_id = row["job_day_id"]
            # Reverse old transfer's effect on day_end expected
            if old_data and row["type"] == "equipment_transfer":
                old_to = old_data.get("to", "")
                old_from = old_data.get("from", "")
                old_qty = old_data.get("qty", 0)
                old_item = old_data.get("item", "")
                if old_to != "Yard":
                    adjust_day_end_expected(conn, day_id, old_item, old_to, -old_qty)
                if old_from != "Yard":
                    adjust_day_end_expected(conn, day_id, old_item, old_from, old_qty)
            # Apply new transfer's effect on day_end expected
            if event.data and event.type == "equipment_transfer":
                new_to = event.data.get("to", "")
                new_from = event.data.get("from", "")
                new_qty = event.data.get("qty", 0)
                new_item = event.data.get("item", "")
                if new_to != "Yard":
                    adjust_day_end_expected(conn, day_id, new_item, new_to, new_qty)
                if new_from != "Yard":
                    adjust_day_end_expected(conn, day_id, new_item, new_from, -new_qty)

        conn.commit()
        return {"id": event_id, "type": event.type, "time": event.time, "title": event.title, "detail": event.detail, "data": event.data}

@app.delete("/api/events/{event_id}")
def delete_event(event_id: int, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Event not found")

        # Reverse side effects before deletion
        reverse_event_effects(conn, row)

        # Adjust day_end expected if deleting a transfer
        if row["type"] == "equipment_transfer":
            old_data = json.loads(row["data"]) if row["data"] else None
            if old_data:
                day_id = row["job_day_id"]
                old_to = old_data.get("to", "")
                old_from = old_data.get("from", "")
                old_qty = old_data.get("qty", 0)
                old_item = old_data.get("item", "")
                if old_to != "Yard":
                    adjust_day_end_expected(conn, day_id, old_item, old_to, -old_qty)
                if old_from != "Yard":
                    adjust_day_end_expected(conn, day_id, old_item, old_from, old_qty)

        # Delete the event
        conn.execute("DELETE FROM events WHERE id = ?", (event_id,))

        # Recalculate m3 if it was a truck event
        if row["type"] == "truck":
            day_row = conn.execute("SELECT * FROM job_days WHERE id = ?", (row["job_day_id"],)).fetchone()
            if day_row:
                recalculate_job_m3(conn, day_row["job_id"])

        conn.commit()
        return {"ok": True}

# --- Equipment Issues ---
@app.get("/api/equipment-issues")
def list_equipment_issues(status: str | None = None, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        query = """
            SELECT ei.*, i.name as item_name, p.name as pump_name,
                   s.name as site_name, c.company_name as client_name,
                   jd.day_number, jd.date as day_date
            FROM equipment_issues ei
            JOIN inventory_items i ON ei.item_id = i.id
            JOIN pumps p ON ei.pump_id = p.id
            JOIN job_days jd ON ei.job_day_id = jd.id
            JOIN jobs j ON ei.job_id = j.id
            LEFT JOIN sites s ON j.site_id = s.id
            LEFT JOIN clients c ON j.client_id = c.id
            WHERE 1=1
        """
        params = []
        if status:
            query += " AND ei.status = ?"
            params.append(status)
        query += " ORDER BY ei.created_at DESC"
        rows = conn.execute(query, params).fetchall()
        result = []
        for r in rows:
            d = dict(r)
            d["responsible_employees"] = json.loads(d["responsible_employees"]) if d["responsible_employees"] else None
            result.append(d)
        return result

@app.patch("/api/equipment-issues/{issue_id}/resolve")
def resolve_equipment_issue(issue_id: int, data: dict, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        issue = conn.execute("SELECT * FROM equipment_issues WHERE id = ?", (issue_id,)).fetchone()
        if not issue:
            raise HTTPException(status_code=404, detail="Issue not found")

        reason = data.get("reason")  # broken, lost, stolen, counting_error
        responsible = json.dumps(data.get("responsible_employees")) if data.get("responsible_employees") else None
        notes = data.get("notes")

        conn.execute("""
            UPDATE equipment_issues SET reason = ?, status = 'resolved', responsible_employees = ?,
                   resolved_at = datetime('now', 'localtime'), notes = ? WHERE id = ?
        """, (reason, responsible, notes, issue_id))

        # If truly lost/broken/stolen → create inventory movement to decrement stock
        if reason and reason != "counting_error":
            discrepancy = issue["discrepancy"]
            conn.execute("""
                INSERT INTO inventory_movements (item_id, movement_type, from_location_type, from_location_id,
                                                 qty, reason, job_id, job_day_id, equipment_issue_id, date)
                VALUES (?, ?, 'pump', ?, ?, ?, ?, ?, ?, date('now'))
            """, (issue["item_id"], reason, issue["pump_id"], discrepancy, notes, issue["job_id"], issue["job_day_id"], issue_id))

            # Decrement inventory_stock
            conn.execute("""
                UPDATE inventory_stock SET qty = qty - ? WHERE item_id = ? AND location_type = 'pump' AND location_id = ?
            """, (discrepancy, issue["item_id"], issue["pump_id"]))

        conn.commit()
        return {"ok": True}
