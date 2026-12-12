# Campus Clinic
## Technical Handover Document

**Project:** Campus Clinic Appointment and Service Queue System
**Repository:** https://github.com/radellagehan/campus-clinic
**Branch Structure:** `main` and `develop`
**Sprint:** Sprint 3 â€“ PostgreSQL Migration
**Document Owner:** Development Lead
**Version:** 1.0

---

## 1. Project Overview

Campus Clinic is a web-based appointment and service queue management system designed to support campus clinic operations.

The system provides functionality for:
- User registration and authentication.
- Clinic service management.
- Appointment slot management.
- Appointment booking and status management.
- Queue management.
- Dashboard information.

The application uses a Node.js and Express backend with PostgreSQL integration.

## 2. Repository Information

**GitHub Repository:**
https://github.com/radellagehan/campus-clinic

**Main branches:**

| Branch | Purpose |
|---|---|
| `main` | Main project branch. |
| `develop` | Development and integration branch. |

The project uses GitHub for source code management and GitHub Actions for automated backend checks.

The README and CI workflow configuration have been revised as part of the development work.

## 3. Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime environment. |
| Express.js | Backend web framework. |
| PostgreSQL | Relational database management system. |
| `pg` | PostgreSQL client for Node.js. |
| `bcryptjs` | Password hashing and verification. |
| `jsonwebtoken` | JWT-based authentication. |
| `dotenv` | Environment variable configuration. |
| `cors` | Cross-origin resource sharing. |
| GitHub Actions | Automated CI checks. |

## 4. Backend Project Structure

The relevant backend structure is:

```text
campus-clinic/
â”œâ”€â”€ backend/
â”‚   â”œâ”€â”€ database/
â”‚   â”‚   â”œâ”€â”€ schema.sql
â”‚   â”‚   â””â”€â”€ seed.sql
â”‚   â”œâ”€â”€ src/
â”‚   â”‚   â”œâ”€â”€ config/
â”‚   â”‚   â”‚   â””â”€â”€ db.js
â”‚   â”‚   â”œâ”€â”€ controllers/
â”‚   â”‚   â”‚   â”œâ”€â”€ authController.js
â”‚   â”‚   â”‚   â”œâ”€â”€ serviceController.js
â”‚   â”‚   â”‚   â”œâ”€â”€ slotController.js
â”‚   â”‚   â”‚   â”œâ”€â”€ appointmentController.js
â”‚   â”‚   â”‚   â”œâ”€â”€ queueController.js
â”‚   â”‚   â”‚   â””â”€â”€ dashboardController.js
â”‚   â”‚   â”œâ”€â”€ middleware/
â”‚   â”‚   â”‚   â””â”€â”€ authMiddleware.js
â”‚   â”‚   â”œâ”€â”€ routes/
â”‚   â”‚   â”‚   â”œâ”€â”€ authRoutes.js
â”‚   â”‚   â”‚   â”œâ”€â”€ serviceRoutes.js
â”‚   â”‚   â”‚   â”œâ”€â”€ slotRoutes.js
â”‚   â”‚   â”‚   â”œâ”€â”€ appointmentRoutes.js
â”‚   â”‚   â”‚   â”œâ”€â”€ queueRoutes.js
â”‚   â”‚   â”‚   â””â”€â”€ dashboardRoutes.js
â”‚   â”‚   â””â”€â”€ app.js
â”‚   â”œâ”€â”€ .env.example
â”‚   â”œâ”€â”€ package.json
â”‚   â””â”€â”€ server.js
â”œâ”€â”€ docs/
â”‚   â”œâ”€â”€ database-design.md
â”‚   â””â”€â”€ technical-handover.md
â”œâ”€â”€ .github/
â”‚   â””â”€â”€ workflows/
â””â”€â”€ README.md
```

*Note: This is a relevant project structure overview, not an exhaustive listing of every repository file.*

## 5. Application Architecture

The backend follows a controller-based Express architecture.

### 5.1 Server Entry Point

`backend/server.js`

Responsibilities:
- Loads environment variables.
- Imports the Express application.
- Starts the HTTP server.
- Uses the configured `PORT` value, defaulting to port `5000`.

### 5.2 Express Application

`backend/src/app.js`

Responsibilities:
- Configures Express.
- Enables CORS.
- Parses JSON request bodies.
- Provides the health-check endpoint.
- Mounts API route groups.
- Handles unknown routes and application errors.

### 5.3 Database Configuration

`backend/src/config/db.js`

Uses the PostgreSQL `Pool` provided by the `pg` package.

The connection is configured through:

`process.env.DATABASE_URL`

The current configuration also enables SSL with `rejectUnauthorized: false`.

### 5.4 Controllers and Routes

Controllers handle application logic, while route files define the corresponding API endpoints.

The application mounts these API groups:

| API Base Path | Responsibility |
|---|---|
| `/api/auth` | Registration, login, and user profile. |
| `/api/services` | Clinic service management. |
| `/api/slots` | Appointment slot management. |
| `/api/appointments` | Appointment operations. |
| `/api/queue` | Queue operations. |
| `/api/dashboard` | Dashboard information. |

## 6. Environment Configuration

The backend uses environment variables to configure the application.

Create a local `.env` file inside the `backend/` directory based on `backend/.env.example`.

Required configuration includes:

| Variable | Purpose |
|---|---|
| `PORT` | Backend server port. |
| `NODE_ENV` | Application environment. |
| `JWT_SECRET` | Secret used to sign and verify JWTs. |
| `JWT_EXPIRES_IN` | JWT expiration duration. |
| `CORS_ORIGIN` | Allowed frontend origin. |
| `DATABASE_URL` | PostgreSQL connection string. |

Example configuration:

```env
PORT=5000
NODE_ENV=development
JWT_SECRET=replace-with-a-strong-secret
JWT_EXPIRES_IN=24h
CORS_ORIGIN=*
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
```

**Important security guidelines:**
- Never commit the actual `.env` file.
- Never expose database credentials or JWT secrets.
- Use a strong JWT secret outside local development.
- Keep `.env.example` limited to placeholder values and non-sensitive configuration.
- Replace the example database connection string with the authorized PostgreSQL connection string in the local `.env` file.

## 7. Installation and Setup

### Prerequisites

- Node.js installed.
- npm installed.
- Access to the configured PostgreSQL database.
- Git installed.

### Step 1: Clone the Repository

```bash
git clone https://github.com/radellagehan/campus-clinic.git
cd campus-clinic
```

### Step 2: Install Backend Dependencies

```bash
cd backend
npm install
```

### Step 3: Configure Environment Variables

Create `backend/.env` using `backend/.env.example` as a reference.

Configure the required database connection and authentication settings.

### Step 4: Database Setup

The PostgreSQL database scripts are located in:

```text
backend/database/
â”œâ”€â”€ schema.sql
â””â”€â”€ seed.sql
```

- `schema.sql` defines the database tables, ENUM types, constraints, and indexes.
- `seed.sql` provides initial development records.

The current Campus Clinic Supabase database has been checked and contains the five core tables and the initial service, appointment, and queue records.

Do not execute the migration scripts against an existing database without first checking the current database state.

### Step 5: Run the Backend

For development:

```bash
npm run dev
```

For normal execution:

```bash
npm start
```

The backend runs at:

`http://localhost:5000`

Health check:

`GET http://localhost:5000/api/health`

## 8. Available npm Scripts

The backend package provides:

| Command | Purpose |
|---|---|
| `npm start` | Starts the backend server. |
| `npm run dev` | Starts the development server using Node.js watch mode. |
| `npm run check` | Runs a Node.js syntax check on the configured entry file. |

## 9. Authentication and Authorization

The authentication system uses JSON Web Tokens (JWT).

### Registration

`POST /api/auth/register`

- Registers a new student account.
- Validates user input.
- Hashes passwords using `bcryptjs`.
- Stores the new user in PostgreSQL.
- Returns an authentication token.

### Login

`POST /api/auth/login`

- Verifies user credentials.
- Compares the submitted password against the stored password hash.
- Returns a JWT after successful authentication.

### User Profile

`GET /api/auth/me`

- Requires authentication.
- Returns the authenticated user's profile.

### Bearer Token Authentication

Protected endpoints require a JWT in the Authorization header:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

The authentication middleware verifies the token and retrieves the associated user.

Role authorization is handled through middleware that checks the permitted roles for an endpoint.

**Security note:** Never store or share real JWT tokens in the repository or documentation.

## 10. Database and Storage Integration Status

The PostgreSQL migration introduces database-backed authentication, service management, and slot management.

The current implementation has a mixed storage arrangement:

| Component | Storage Implementation |
|---|---|
| Authentication | PostgreSQL |
| Services | PostgreSQL |
| Slots | PostgreSQL |
| Appointments | In-memory application storage |
| Queue | In-memory application storage |
| Dashboard | In-memory application storage |

This means the PostgreSQL integration is not yet fully consistent across all application modules.

### Important Handover Consideration

Appointment, queue, and dashboard functionality still require integration review before the system can be considered fully PostgreSQL-backed.

Data stored in PostgreSQL and data held in memory are not automatically synchronized.

Future development should review these modules and align their data operations with the PostgreSQL schema while preserving the approved project requirements.

## 11. Database Documentation

The database design documentation is available at:

`docs/database-design.md`

The PostgreSQL migration scripts are available at:

- `backend/database/schema.sql`
- `backend/database/seed.sql`

These files should be maintained alongside future database changes.

## 12. Testing and Development Verification

The following development checks have been performed during the Sprint 3 work:

- PostgreSQL connection test succeeded.
- Backend development server started successfully.
- Backend syntax check completed without errors.
- Service retrieval and CRUD operations were tested.
- Slot creation, update, and deletion were tested.
- Authentication and Bearer token usage were tested.
- Git branch synchronization and PR #3 merge were confirmed.
- GitHub Actions backend checks were confirmed to run.

These checks document the development verification performed so far. They do not represent a complete end-to-end test of every application feature.

## 13. Known Limitations and Future Considerations

1. Appointment, queue, and dashboard controllers still use in-memory storage.
2. PostgreSQL integration should be extended consistently across the remaining modules.
3. Database and application status definitions should be reviewed for consistency.
4. Production environment variables and secrets must be configured securely.
5. End-to-end testing should be performed after database integration is completed.

Any changes to application features or role permissions should follow the approved project scope and product-owner decisions.

## 14. Technical Handover Checklist

- [x] Repository and branch information documented.
- [x] Backend technology stack documented.
- [x] Backend architecture and directory structure documented.
- [x] Environment configuration documented.
- [x] Installation and execution instructions documented.
- [x] API groups and authentication documented.
- [x] Database schema and seed file locations documented.
- [x] Current database integration limitations documented.
- [x] Development verification summarized.

## 15. Conclusion

This document provides the technical information required for developers to understand, configure, run, and continue working on the Campus Clinic backend.

The project has established its PostgreSQL database foundation and integrated several backend modules with the database. Further integration work is required to ensure that appointment, queue, and dashboard operations consistently use persistent storage.

This handover document should be updated whenever significant architectural, configuration, or database changes are introduced.

---

**Document status:** Prepared for Sprint 3 technical handover.
