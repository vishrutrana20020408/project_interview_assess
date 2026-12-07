# Assessly

Assessly is an interview-assessment platform built with Next.js/React, TypeScript, CSS3, React Router, FastAPI, SQLAlchemy, and PostgreSQL. The frontend calls the API with Fetch. FastAPI exposes an OpenAPI contract at `/openapi.json` and interactive Swagger UI at `/docs`, which can also be used from Postman.

## Run locally on Windows

### 1. Create a PostgreSQL database

Start the PostgreSQL service, then connect to it as a database administrator (using pgAdmin or the PostgreSQL SQL Shell) and create an application role and database. Choose your own strong database password:

```sql
CREATE ROLE assessly LOGIN PASSWORD 'replace-with-a-strong-local-password';
CREATE DATABASE assessly OWNER assessly;
```

### 2. Configure and migrate the backend

From the repository root, create the Python environment if it does not exist, install dependencies, and copy the backend environment template:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env` and set `DATABASE_URL` to the PostgreSQL role/database you created. URL-encode special characters in the database password. For local HTTP development, use `SESSION_COOKIE_SECURE=false` and `FRONTEND_ORIGIN=http://localhost:3000`.

Run the schema migrations and create the first Admin:

```powershell
Set-Location backend
..\.venv\Scripts\python.exe -m alembic upgrade head
..\.venv\Scripts\python.exe -m app.bootstrap_admin
```

The bootstrap command prompts for the Admin’s name, email, and password. Password input is hidden and stored using Argon2id hashing. It can promote an existing Candidate account only when no Admin exists, after an explicit confirmation. Admin accounts cannot be created through public Candidate registration.

Start the API from the `backend` directory:

```powershell
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Check `http://localhost:8000/health` for API health, open `http://localhost:8000/docs` for Swagger UI, or import `http://localhost:8000/openapi.json` into Postman.

### 3. Start the frontend

In a second terminal at the repository root:

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Set `NEXT_PUBLIC_API_URL` in the root `.env.local` only if the API is hosted somewhere other than `http://localhost:8000/api`.

## Roles and workflows

- **Admin:** manage/search candidates, invite Candidates, create marked assessments, assign assessments, evaluate each answer, and view all results and database-driven dashboard statistics.
- **Candidate:** view assigned assessments, submit answers once, and view marks, pass/fail status, percentage, and feedback after evaluation.
- The login form requires selecting Admin or Candidate; the API verifies the selected role against the stored account.
- Candidate profiles include full name, unique email, optional mobile number and qualification, required primary skill, active status, and automatically generated creation time.
- Assessment questions are stored with their individual maximum marks. Question marks must add up to the assessment maximum. Evaluation marks are validated against each question, and the API calculates the total and percentage as `(obtained marks / maximum marks) * 100`; passing status uses the assessment’s passing-mark threshold.
- Candidate creation uses a one-time invitation; candidates set their own password. Submitted answers cannot be changed.

Candidate profiles and invitations are kept with the user records; assessment questions and submitted answers/marks are stored as JSON documents; assignments, submissions, and sessions use separate relational tables. This keeps assessment question sets and candidate answers together while enforcing assignment ownership and role checks in the API.

## Tests

Run the API test suite from the repository root:

```powershell
Set-Location backend
..\.venv\Scripts\python.exe -m pytest
```

The tests use an isolated in-memory SQLite database. Production/local application configuration uses PostgreSQL.
