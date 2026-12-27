# CargoLink Setup & Execution Guide (Windows / Native Development)

This document provides step-by-step instructions for running CargoLink natively without Docker and without Redis.

---

## Prerequisites
- **Python 3.11+** (Verify with `python --version`)
- **Node.js 18+** & **npm** (Verify with `node --version`)
- **PostgreSQL 16** (Local installation or free cloud database from [Neon.tech](https://neon.tech) / [Supabase.com](https://supabase.com))

---

## 1. PostgreSQL Setup

### Option A: Local PostgreSQL
1. Open **psql** (SQL Shell) or **pgAdmin 4**.
2. Run:
   ```sql
   CREATE DATABASE cargolink;
   ```
3. Update `backend/.env`:
   ```env
   DATABASE_URL=postgresql+asyncpg://postgres:YOUR_PASSWORD@localhost:5432/cargolink
   ```

### Option B: Free Cloud PostgreSQL (Zero-Install)
1. Sign up on [Neon.tech](https://neon.tech) or [Supabase.com](https://supabase.com).
2. Copy your database connection string and replace the scheme with `postgresql+asyncpg://`:
   ```env
   DATABASE_URL=postgresql+asyncpg://user:pass@your-db-host.neon.tech/cargolink?ssl=require
   ```

---

## 2. Backend Setup

1. **Navigate to the backend directory**:
   ```powershell
   cd d:\cargo\backend
   ```

2. **Create and activate a virtual environment (Recommended)**:
   ```powershell
   python -m venv venv
   .\venv\Scripts\activate
   ```

3. **Install dependencies**:
   ```powershell
   pip install -r requirements.txt
   ```

4. **Initialize tables & Seed initial data**:
   ```powershell
   # Option 1: Run the python scripts
   python scripts/create_tables.py
   python scripts/seed.py

   # Option 2: Double click init_db.bat and seed_db.bat
   ```

5. **Start the FastAPI backend server**:
   ```powershell
   uvicorn app.main:app --reload --port 8000
   # Or run: .\run_backend.bat
   ```

6. **Verify Server**:
   - Interactive OpenAPI documentation: [http://localhost:8000/docs](http://localhost:8000/docs)
   - Health check: [http://localhost:8000/health](http://localhost:8000/health)

---

## 3. Seeded Demo Credentials

| Role | Email | Password | Details |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@cargolink.com` | `adminpassword123` | Platform administration & provider approvals |
| **Provider** | `provider@maersk-logistics.com` | `providerpassword123` | Verified provider with 3 active listed containers |
| **Trader** | `trader@globalexports.com` | `traderpassword123` | Exporter/importer searching and holding space |
