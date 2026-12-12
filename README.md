# Campus Clinic Appointment and Service Queue System

A web-based system that replaces manual clinic appointment requests with one digital channel.
Students book appointments and track their status; clinic staff review requests, manage the
daily queue, and monitor service workload.

> Course project: Information Systems Agile Project Management with DevOps (IS 2026).  
> Path B (Simulated Client), Case 2.  
> Live Frontend Prototype: http://campus-clinic.infinityfree.me

## Problem
- Appointment requests arrive through many channels and get lost.
- Students cannot see whether a request is accepted.
- Slots clash and queue order is decided manually.
- Staff cannot see daily workload.

## Features (MVP)
| ID | Feature | Priority |
|----|---------|----------|
| PB-01 | Register, login, logout | Must |
| PB-02 | Role-based access (Student, Staff, Admin) | Must |
| PB-03 | Manage services and slots (capacity/quota) | Must |
| PB-04 | Student requests an appointment | Must |
| PB-05 | Student views own appointment status | Must |
| PB-06 | Staff accept, reject, reschedule | Must |
| PB-07 | Automatic queue number | Must |
| PB-08 | Staff manages today's queue status | Must |
| PB-09 | Dashboard: queue and service workload | Must |
| PB-10 | Student cancels appointment | Should |
| PB-11 | Visit history | Should |
| PB-12 | Health-check endpoint | Should |

Out of scope: medical records, payment/insurance, WhatsApp/SMS/email notifications, multi-clinic, native mobile app.

## Tech Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (`frontend/index.html`, hosted statically on InfinityFree)
- **Backend:** Node.js + Express REST API (`backend/`, JWT auth + bcryptjs + RBAC)
- **Database:** In-memory seed store (`backend/src/config/database.js`) currently being migrated to **PostgreSQL / Supabase** in Sprint 3
- **DevOps:** GitHub Actions (CI), Docker (`Dockerfile`), InfinityFree (static frontend)

## Project Status
| Sprint | Goal | Status |
|--------|------|--------|
| Sprint 1 (Week 12) | Prototype, repo setup, branching, initial CI, backlog | Completed |
| Sprint 2 (Week 13) | Backend REST API, change request, QA testing, frontend release | Completed |
| Sprint 3 (Week 14–15) | PostgreSQL migration, backend CI/tests, frontend-API integration, handover | In progress |

## Repository Structure
```text
frontend/            Static web interface (index.html + assets/)
backend/             Node.js + Express REST API (controllers, routes, middleware, config)
scripts/             CI helper scripts (check-frontend.js)
.github/workflows/   GitHub Actions CI pipeline (ci.yml)
docs/                Project documentation and evidence
Dockerfile           Container definition
.env.example         Environment variable template