# Campus Clinic
## Database Design Documentation

**Project:** Campus Clinic Appointment and Service Queue System
**Database:** PostgreSQL
**Sprint:** Sprint 3 â€“ PostgreSQL Migration
**Document Owner:** Development Lead
**Version:** 1.0

---

## 1. Database Overview

The Campus Clinic database is designed to support student registration, clinic service management, appointment booking, and queue management.

The database consists of five core tables:

1. `users`
2. `services`
3. `slots`
4. `appointments`
5. `queue_entries`

PostgreSQL is used as the relational database management system. The database uses primary keys, foreign keys, ENUM types, indexes, and constraints to maintain data integrity and organize relationships between entities.

## 2. Entity Relationship Diagram (ERD)

The following diagram represents the relationships defined in the PostgreSQL schema.

```mermaid
erDiagram
    USERS ||--o{ APPOINTMENTS : creates
    SERVICES ||--o{ SLOTS : provides
    SERVICES ||--o{ APPOINTMENTS : selected_for
    SLOTS ||--o{ APPOINTMENTS : receives
    APPOINTMENTS ||--o| QUEUE_ENTRIES : generates
    SERVICES ||--o{ QUEUE_ENTRIES : categorizes
    USERS ||--o{ QUEUE_ENTRIES : assigned_to

    USERS {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
        user_role role
        varchar student_id
        varchar phone
        timestamptz created_at
    }

    SERVICES {
        int id PK
        varchar name UK
        text description
        int duration_minutes
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    SLOTS {
        int id PK
        int service_id FK
        date date
        time start_time
        time end_time
        int capacity
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    APPOINTMENTS {
        int id PK
        varchar booking_code UK
        int user_id FK
        int service_id FK
        int slot_id FK
        text short_complaint_notes
        appointment_status status
        text staff_notes
        timestamptz created_at
        timestamptz updated_at
    }

    QUEUE_ENTRIES {
        int id PK
        int appointment_id FK, UK
        int service_id FK
        int user_id FK
        varchar queue_number
        int sequence_number
        date queue_date
        queue_status status
        timestamptz called_at
        timestamptz served_at
        timestamptz completed_at
        timestamptz created_at
        timestamptz updated_at
    }
```

## 3. Entity Relationships and Cardinality

| Relationship | Cardinality | Description |
|---|---|---|
| Users â€“ Appointments | 1:N | One user can create multiple appointments. |
| Services â€“ Slots | 1:N | One service can have multiple available time slots. |
| Services â€“ Appointments | 1:N | One service can be selected for multiple appointments. |
| Slots â€“ Appointments | 1:N | One time slot can receive multiple appointments, subject to its capacity. |
| Appointments â€“ Queue Entries | 1:0..1 | An appointment can have zero or one queue entry. Each queue entry belongs to exactly one appointment. |
| Services â€“ Queue Entries | 1:N | One service can have multiple queue entries. |
| Users â€“ Queue Entries | 1:N | One user can be associated with multiple queue entries. |

## 4. Data Dictionary

### 4.1 Users

**Purpose:** Stores user account information for students, staff, and administrators.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| id | SERIAL | PK | Unique user identifier. |
| name | VARCHAR(120) | NOT NULL | User's full name. |
| email | VARCHAR(150) | NOT NULL, UNIQUE | User's email address. |
| password_hash | VARCHAR(255) | NOT NULL | Hashed account password. |
| role | user_role | NOT NULL | User role. |
| student_id | VARCHAR(40) | NULL | Student identification number. |
| phone | VARCHAR(30) | NULL | User's phone number. |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Account creation timestamp. |

### 4.2 Services

**Purpose:** Stores the clinic services available to users.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| id | SERIAL | PK | Unique service identifier. |
| name | VARCHAR(120) | NOT NULL, UNIQUE | Service name. |
| description | TEXT | NULL | Service description. |
| duration_minutes | INTEGER | NOT NULL, CHECK > 0 | Estimated service duration in minutes. |
| is_active | BOOLEAN | NOT NULL, DEFAULT TRUE | Indicates whether the service is active. |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Record creation timestamp. |
| updated_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Record update timestamp. |

### 4.3 Slots

**Purpose:** Stores available appointment schedules and their booking capacities.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| id | SERIAL | PK | Unique slot identifier. |
| service_id | INTEGER | NOT NULL, FK | References `services.id`. |
| date | DATE | NOT NULL | Appointment date. |
| start_time | TIME | NOT NULL | Slot starting time. |
| end_time | TIME | NOT NULL | Slot ending time. |
| capacity | INTEGER | NOT NULL, CHECK > 0 | Maximum booking capacity. |
| is_active | BOOLEAN | NOT NULL, DEFAULT TRUE | Indicates whether the slot is active. |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Record creation timestamp. |
| updated_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Record update timestamp. |

**Additional constraint:** `chk_slot_time_order` ensures that `end_time` is later than `start_time`.

### 4.4 Appointments

**Purpose:** Stores appointment bookings made by registered users.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| id | SERIAL | PK | Unique appointment identifier. |
| booking_code | VARCHAR(30) | NOT NULL, UNIQUE | Unique appointment booking code. |
| user_id | INTEGER | NOT NULL, FK | References `users.id`. |
| service_id | INTEGER | NOT NULL, FK | References `services.id`. |
| slot_id | INTEGER | NOT NULL, FK | References `slots.id`. |
| short_complaint_notes | TEXT | NULL | User's short complaint description. |
| status | appointment_status | NOT NULL, DEFAULT 'pending' | Current appointment status. |
| staff_notes | TEXT | NULL | Additional notes related to the appointment. |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Booking creation timestamp. |
| updated_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Record update timestamp. |

### 4.5 Queue Entries

**Purpose:** Stores queue information associated with appointments.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| id | SERIAL | PK | Unique queue entry identifier. |
| appointment_id | INTEGER | NOT NULL, FK, UNIQUE | References `appointments.id`. |
| service_id | INTEGER | NOT NULL, FK | References `services.id`. |
| user_id | INTEGER | NOT NULL, FK | References `users.id`. |
| queue_number | VARCHAR(20) | NOT NULL | Displayed queue number. |
| sequence_number | INTEGER | NOT NULL, CHECK > 0 | Queue sequence position. |
| queue_date | DATE | NOT NULL | Queue operating date. |
| status | queue_status | NOT NULL, DEFAULT 'waiting' | Current queue status. |
| called_at | TIMESTAMPTZ | NULL | Time the user was called. |
| served_at | TIMESTAMPTZ | NULL | Time service started. |
| completed_at | TIMESTAMPTZ | NULL | Time service was completed. |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Queue entry creation timestamp. |
| updated_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Record update timestamp. |

**Additional constraints:**
- `appointment_id` is UNIQUE, ensuring that an appointment can have at most one queue entry.
- `sequence_number` must be greater than zero.
- `uq_queue_service_date_seq` prevents duplicate sequence numbers for the same service and queue date.

## 5. ENUM Types

The database defines three ENUM types to restrict status and role values.

| ENUM Type | Allowed Values | Purpose |
|---|---|---|
| user_role | student, staff, admin | Defines user access roles. |
| appointment_status | pending, accepted, rejected, rescheduled, cancelled | Defines appointment booking statuses. |
| queue_status | waiting, called, serving, completed, skipped | Defines queue processing statuses. |

## 6. Primary Keys and Foreign Keys

### Primary Keys

Each table has a unique `id` column generated using PostgreSQL `SERIAL`.

- `users.id`
- `services.id`
- `slots.id`
- `appointments.id`
- `queue_entries.id`

### Foreign Keys

| Table | Foreign Key | References |
|---|---|---|
| slots | service_id | services.id |
| appointments | user_id | users.id |
| appointments | service_id | services.id |
| appointments | slot_id | slots.id |
| queue_entries | appointment_id | appointments.id |
| queue_entries | service_id | services.id |
| queue_entries | user_id | users.id |

### Referential Actions

### Referential Actions

The foreign keys use the following deletion rules:

| Foreign Key | Referenced Table | On Delete |
|---|---|---|
| `slots.service_id` | `services.id` | RESTRICT |
| `appointments.user_id` | `users.id` | RESTRICT |
| `appointments.service_id` | `services.id` | RESTRICT |
| `appointments.slot_id` | `slots.id` | RESTRICT |
| `queue_entries.appointment_id` | `appointments.id` | CASCADE |
| `queue_entries.service_id` | `services.id` | RESTRICT |
| `queue_entries.user_id` | `users.id` | RESTRICT |

`RESTRICT` prevents deleting a record while it is referenced by another record. `CASCADE` automatically deletes the associated queue entry when its appointment is deleted.

## 7. Indexes

The database defines the following indexes to support frequently used queries.

| Index Name | Table | Indexed Columns |
|---|---|---|
| idx_slots_service_date | slots | service_id, date |
| idx_appointments_slot_status | appointments | slot_id, status |
| idx_appointments_user_id | appointments | user_id |
| idx_queue_entries_date_status | queue_entries | queue_date, status |

Unique constraints also create database indexes for fields such as user email, service name, booking code, and queue appointment reference.

## 8. Seed Data Overview

The `seed.sql` file provides initial records for testing and development.

### Users

| Name | Role |
|---|---|
| System Admin | admin |
| Dr. Maya Putri | staff |
| Raka Pratama | student |
| Nadia Kusuma | student |

### Services

| Service | Duration |
|---|---:|
| General Consultation | 20 minutes |
| Dental Care | 30 minutes |
| Counseling | 45 minutes |

### Initial Appointments

| Booking Code | User | Service | Status |
|---|---|---|---|
| APT-SEED-001 | Raka Pratama | General Consultation | accepted |
| APT-SEED-002 | Nadia Kusuma | Dental Care | pending |

### Initial Queue Entry

| Queue Number | Booking Code | Status |
|---|---|---|
| GC-001 | APT-SEED-001 | waiting |

The seed script uses conflict-handling clauses such as `ON CONFLICT DO NOTHING` and existence checks to avoid duplicating initial records when the script is executed again.

**Note:** Seed account password hashes are placeholder values in the provided SQL file. They should not be treated as verified login credentials.

## 9. Database Integrity and Design Considerations

The database applies several integrity mechanisms:

1. **Entity identification:** Primary keys uniquely identify records.
2. **Referential integrity:** Foreign keys maintain relationships between entities.
3. **Uniqueness:** Unique constraints prevent duplicate emails, service names, booking codes, and queue appointment references.
4. **Validation:** CHECK constraints enforce positive service durations, capacities, and queue sequence numbers, as well as valid slot time ordering.
5. **Controlled values:** ENUM types restrict role and status values.
6. **Deletion protection:** Referential actions protect records that are still referenced by other entities.

## 10. Conclusion

The Campus Clinic PostgreSQL database consists of five interconnected core tables designed to support user management, clinic services, appointment scheduling, and queue processing.

The database structure uses relational constraints and indexes to maintain data consistency and support the application's core operations. This design provides the foundation for the Campus Clinic appointment and service queue management system.

---

**Document status:** Draft â€“ based on `backend/database/schema.sql` and `backend/database/seed.sql`.
