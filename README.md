# Smart University Transportation System – University of Lahore

A web platform for managing university transport. Students look up routes and request a seat, the transport office manages the fleet and approves requests, and drivers see their own bus and route.

Final Year Project, Department of Technology, The University of Lahore
**Students:** Samavia Sabir (70148825), Maham Mahmood (70154545) · **Supervisor:** Imran Razzaq

## Contents

1. [Objectives](#objectives) · 2. [Features](#features) · 3. [Technologies](#technologies) · 4. [Architecture](#system-architecture) · 5. [Database](#database-design) · 6. [Installation](#installation) · 7. [Running](#running-the-project) · 8. [Accounts](#accounts) · 9. [API](#api-endpoints) · 10. [Security](#security) · 11. [Testing](#testing) · 12. [Important files](#important-files) · 13. [Limits and future work](#limits-and-future-work)

Presenting the project? See [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md). For how the proposal maps to the system, see [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md).

## Objectives

From the project proposal:

1. Develop a user-friendly website for university transport management.
2. Give students bus routes, schedules and pickup point information.
3. Let students register and submit transport requests online.
4. Let administrators manage student records, buses, routes and schedules.
5. Publish announcements about transport updates and schedule changes.
6. Store and manage transport data securely in MySQL.
7. Improve access to transport information and reduce manual administrative work.

## Features

| Student | Administrator | Driver |
|---|---|---|
| Register, log in, edit profile | Dashboard with live totals | Dashboard |
| Search routes, stops and areas | Manage buses, routes, pickup points, schedules | Assigned bus |
| Route map and time at each stop | Manage students and drivers | Assigned route and map |
| Buses with seats left | Approve or reject requests | Students boarding per stop |
| Request a seat, cancel, see history | Assign or move students | Schedule |
| Assigned bus, driver and timings | Fee records (no online payment) | Announcements |
| Fee records and announcements | Announcements, contact messages, reports, CSV export | Profile |

Visitors can search stops, read public notices and contact the transport office without an account.

## Technologies

| Layer | Used |
|---|---|
| Frontend | React 18, JavaScript, HTML5, CSS3, Bootstrap 5, React Router, Axios, Leaflet (maps), Vite |
| Backend | Python 3.12 or later, Django 5.2, Django REST Framework, Simple JWT |
| Database | MySQL 8 |

## System architecture

```
 Browser                        Django (port 8000)                      MySQL (port 3306)
┌───────────────────┐  JSON   ┌──────────────────────────────┐  SQL   ┌───────────────┐
│ React app         │ ──────► │ urls → permissions (role)    │ ─────► │ uol_transport │
│ pages, layouts    │ + JWT   │      → serializers (checks)  │        │               │
│ services/api.js   │ ◄────── │      → models / services     │ ◄───── │               │
└───────────────────┘         └──────────────────────────────┘        └───────────────┘
```

1. Logging in returns a 30-minute access token and a 1-day refresh token.
2. `services/api.js` adds the access token to each request and renews it when it expires.
3. Django checks the token, then the role, then the data, before reading or changing MySQL.

## Database design

```mermaid
erDiagram
    USER ||--o| STUDENT_PROFILE : "is"
    USER ||--o| DRIVER_PROFILE : "is"
    ROUTE ||--o{ PICKUP_POINT : "has"
    ROUTE ||--o{ BUS : "served by"
    DRIVER_PROFILE |o--o| BUS : "drives"
    BUS ||--o{ BUS_SCHEDULE : "runs"
    STUDENT_PROFILE ||--o{ TRANSPORT_REQUEST : "submits"
    PICKUP_POINT ||--o{ TRANSPORT_REQUEST : "requested at"
    STUDENT_PROFILE ||--o| TRANSPORT_ASSIGNMENT : "holds"
    BUS ||--o{ TRANSPORT_ASSIGNMENT : "seats"
    PICKUP_POINT ||--o{ TRANSPORT_ASSIGNMENT : "boards at"
    STUDENT_PROFILE ||--o{ FEE_RECORD : "owes"
    ROUTE |o--o{ ANNOUNCEMENT : "about"
```

| Table | Purpose | Main rules |
|---|---|---|
| `User` | Login account with a role | Unique email, hashed password |
| `StudentProfile` | Registration number, department, semester | Unique 8-digit registration number |
| `DriverProfile` | Licence and experience | Unique licence number |
| `Route` | Route code and name | Unique code |
| `PickupPoint` | Stop, area, fare, position | Unique name within a route |
| `Bus` | Number, plate, seats, status | Unique number and plate; one driver per bus |
| `BusSchedule` | Trips to and from campus | Arrival after departure; no overlapping trips |
| `TransportRequest` | Every request a student sends | One pending at a time |
| `TransportAssignment` | The seat a student holds now | One per student; never above capacity |
| `FeeRecord` | Monthly fee and payment date | One per student per month |
| `Announcement` | Notices by audience and route | |
| `ContactMessage` | Messages from the public site | |

**Normalisation.** A pickup point belongs to one route and a bus runs one route. Requests, assignments and schedules therefore do not store the route again; they reach it through the stop or the bus, so two records can never disagree about it.

**Deletion rules.** A bus, stop or route that students are using cannot be deleted (the API answers 409 and explains why). Deleting a driver leaves the bus without a driver. Deleting a student removes their requests, assignment and fees.

## Installation

You need [Python 3.12+](https://www.python.org/downloads/), [Node.js 20+](https://nodejs.org/) and [MySQL 8](https://dev.mysql.com/downloads/installer/). Commands are for Windows PowerShell; on macOS or Linux use `.venv/bin/python` in place of `.venv\Scripts\python`.

### 1. Backend

From the project folder:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
```

### 2. MySQL configuration

```powershell
.venv\Scripts\python setup_database.py
```

This asks for your MySQL root password, creates the `uol_transport` database with its own login, and writes `backend/.env`. The root password is not saved.

To do it by hand instead, run this in MySQL, then copy `.env.example` to `.env` and fill in the values:

```sql
CREATE DATABASE uol_transport CHARACTER SET utf8mb4;
CREATE USER 'uol_transport'@'localhost' IDENTIFIED BY 'choose-a-password';
GRANT ALL PRIVILEGES ON uol_transport.* TO 'uol_transport'@'localhost';
GRANT ALL PRIVILEGES ON test_uol_transport.* TO 'uol_transport'@'localhost';
```

### 3. Migrations and data

```powershell
.venv\Scripts\python manage.py migrate
.venv\Scripts\python manage.py seed_demo
```

`migrate` creates the tables. `seed_demo` loads the real UOL routes and adds fictional demo accounts. For real use, run `manage.py import_routes` instead, which loads the routes only.

After changing a model: `manage.py makemigrations`, then `manage.py migrate`.

### 4. Frontend

```powershell
cd ..\frontend
npm install
```

## Running the project

Use two terminals and keep both open.

```powershell
cd backend
.venv\Scripts\python manage.py runserver
```

```powershell
cd frontend
npm run dev
```

Open <http://localhost:5173>.

## Accounts

`seed_demo` creates these. They all use the `DEMO_PASSWORD` value in `backend/.env`.

| Role | Email |
|---|---|
| Administrator | `admin@uol.example` |
| Driver with a bus | `driver@uol.example` |
| Student with a bus | `student@uol.example` |
| Student with a pending request | `student5@uol.example` |
| Student with no requests | `student8@uol.example` |

**Create your own administrator:** `.venv\Scripts\python manage.py createsuperuser`. Administrators can also use Django's own admin at <http://127.0.0.1:8000/django-admin/>.

Students register on the website. Drivers are added by an administrator on the Drivers page.

## API endpoints

All paths start with `/api/`. Lists accept `search`, `page` and `page_size`.

| Endpoint | Methods | Who |
|---|---|---|
| `auth/register/`, `auth/login/`, `auth/refresh/`, `auth/logout/` | POST | Anyone |
| `auth/me/` | GET, PATCH | Signed in |
| `auth/change-password/` | POST | Signed in |
| `public/overview/` | GET | Anyone |
| `buses/`, `routes/`, `pickup-points/`, `schedules/` | GET | Students (in service), drivers (own bus) |
| same, and `/{id}/` | POST, PATCH, DELETE | Admin |
| `students/`, `students/{id}/` | GET, PATCH, DELETE | Admin |
| `drivers/`, `drivers/{id}/` | GET, POST, PATCH, DELETE | Admin |
| `requests/` | GET | Student (own), admin (all) |
| `requests/` and `requests/{id}/cancel/` | POST | Student |
| `requests/{id}/approve/` `{bus, remarks}` | POST | Admin |
| `requests/{id}/reject/` `{remarks}` | POST | Admin |
| `assignments/`, `assignments/{id}/` | GET, POST, PATCH, DELETE | Admin |
| `fees/` | GET | Student (own), admin (all) |
| `fees/`, `fees/generate/`, `fees/{id}/toggle-paid/` | POST | Admin |
| `announcements/` | GET | Signed in, filtered by role and route |
| `announcements/`, `announcements/{id}/` | POST, PATCH, DELETE | Admin |
| `contact-messages/` | POST | Anyone |
| `contact-messages/`, `contact-messages/{id}/` | GET, PATCH, DELETE | Admin |
| `dashboard/admin/`, `dashboard/student/`, `dashboard/driver/` | GET | That role only |
| `reports/` | GET | Admin |

Errors use standard codes: 400 (invalid data, with a message per field), 401 (not signed in), 403 (wrong role), 404, 409 (record in use), 429 (too many attempts).

## Security

- Passwords are hashed by Django and checked for strength.
- JWT access tokens are short-lived. Logging out or changing the password revokes refresh tokens.
- Every endpoint checks the role on the server; hiding pages in React is only for convenience.
- Registration always creates a student, whatever the request contains.
- Seats are allocated inside a database transaction with row locks, so a bus cannot be overfilled.
- Secrets and database credentials live in `backend/.env`, which git ignores.
- Only the addresses in `CORS_ALLOWED_ORIGINS` may call the API from a browser.
- Login, registration and the contact form are rate limited.

Before putting this on the internet: set `DJANGO_DEBUG=False`, set `DJANGO_ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS`, serve it over HTTPS, use a production server such as Gunicorn or Waitress, and do not run `seed_demo`.

## Testing

```powershell
cd backend
.venv\Scripts\python manage.py test
```

26 tests run against a temporary MySQL database. They cover registration, all three logins, role restrictions, bus/route/stop/schedule management, the request-to-assignment flow, capacity limits, announcements, fees and contact messages.

## Important files

| File | Purpose |
|---|---|
| `backend/setup_database.py` | Creates the database and `.env` |
| `backend/config/settings.py` | Django settings, read from `.env` |
| `backend/config/urls.py` | Every API address |
| `backend/accounts/` | User model, login, registration, role permissions |
| `backend/students/`, `backend/drivers/` | Student and driver records |
| `backend/transport/models.py` | Routes, stops, buses, schedules, requests, assignments, fees |
| `backend/transport/services.py` | Approving requests and allocating seats |
| `backend/transport/dashboards.py` | Dashboards, reports and home page data |
| `backend/transport/data/uol_stops_2025.csv` | The 2025 UOL stop list |
| `backend/announcements/` | Announcements and contact messages |
| `backend/tests/test_api.py` | Automated tests |
| `frontend/src/App.jsx` | Page addresses and role protection |
| `frontend/src/services/api.js` | API calls, tokens and error messages |
| `frontend/src/context/` | Signed-in user, notifications, confirmations |
| `frontend/src/components/CrudPage.jsx` | Shared list/add/edit/delete screen |
| `frontend/src/components/RouteMap.jsx` | Route map |
| `frontend/src/pages/` | Pages, grouped by role |
| `frontend/src/assets/styles.css` | Colours, layout and responsive rules |

## Limits and future work

- **The map is not live tracking.** Buses have no GPS devices reporting to this system.
- **Stop locations are approximate** and some are missing. They were looked up on OpenStreetMap by name. Correct them on the Pickup points page.
- **Return times at each stop are estimates**, assuming the trip home takes as long as the morning run.
- Fees are recorded, not collected.

Future work: live GPS tracking, email or SMS notifications, online payment and demand forecasting.

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
