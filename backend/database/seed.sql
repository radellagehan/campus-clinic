-- Campus Clinic PostgreSQL Seed Data (Sprint 3: feat/postgresql-migration)
-- Safe to re-run for local/Supabase testing without duplicating rows

BEGIN;

INSERT INTO users (name, email, password_hash, role, student_id, phone)
VALUES
  ('System Admin', 'admin@campusclinic.edu', '$2b$10$placeholderhashforadminuser0000000000000000000000000', 'admin', NULL, '081100000001'),
  ('Dr. Maya Putri', 'maya.staff@campusclinic.edu', '$2b$10$placeholderhashforstaffuser0000000000000000000000000', 'staff', NULL, '081100000002'),
  ('Raka Pratama', 'raka.student@campusclinic.edu', '$2b$10$placeholderhashforstudent010000000000000000000000', 'student', 'STD-2024-001', '081200000001'),
  ('Nadia Kusuma', 'nadia.student@campusclinic.edu', '$2b$10$placeholderhashforstudent020000000000000000000000', 'student', 'STD-2024-002', '081200000002')
ON CONFLICT (email) DO NOTHING;

INSERT INTO services (name, description, duration_minutes, is_active)
VALUES
  ('General Consultation', 'General medical checkup and primary care consultation for students.', 20, TRUE),
  ('Dental Care', 'Routine dental examination, cleaning, and basic tooth care.', 30, TRUE),
  ('Counseling', 'Mental health and stress support session with clinic counselor.', 45, TRUE)
ON CONFLICT (name) DO NOTHING;

INSERT INTO slots (service_id, date, start_time, end_time, capacity, is_active)
SELECT s.id, CURRENT_DATE, '09:00:00'::TIME, '10:00:00'::TIME, 2, TRUE
FROM services s
WHERE s.name = 'General Consultation'
  AND NOT EXISTS (
    SELECT 1 FROM slots sl
    WHERE sl.service_id = s.id AND sl.date = CURRENT_DATE AND sl.start_time = '09:00:00'::TIME
  );

INSERT INTO slots (service_id, date, start_time, end_time, capacity, is_active)
SELECT s.id, CURRENT_DATE, '10:30:00'::TIME, '11:30:00'::TIME, 2, TRUE
FROM services s
WHERE s.name = 'Dental Care'
  AND NOT EXISTS (
    SELECT 1 FROM slots sl
    WHERE sl.service_id = s.id AND sl.date = CURRENT_DATE AND sl.start_time = '10:30:00'::TIME
  );

INSERT INTO slots (service_id, date, start_time, end_time, capacity, is_active)
SELECT s.id, (CURRENT_DATE + INTERVAL '1 day')::DATE, '13:00:00'::TIME, '14:00:00'::TIME, 1, TRUE
FROM services s
WHERE s.name = 'Counseling'
  AND NOT EXISTS (
    SELECT 1 FROM slots sl
    WHERE sl.service_id = s.id AND sl.date = (CURRENT_DATE + INTERVAL '1 day')::DATE AND sl.start_time = '13:00:00'::TIME
  );

INSERT INTO appointments (booking_code, user_id, service_id, slot_id, short_complaint_notes, status, staff_notes)
SELECT
  'APT-SEED-001',
  u.id,
  s.id,
  sl.id,
  'Mild fever and sore throat since yesterday morning.',
  'accepted',
  'Confirmed for morning general checkup.'
FROM users u
JOIN services s ON s.name = 'General Consultation'
JOIN slots sl ON sl.service_id = s.id AND sl.date = CURRENT_DATE AND sl.start_time = '09:00:00'::TIME
WHERE u.email = 'raka.student@campusclinic.edu'
ON CONFLICT (booking_code) DO NOTHING;

INSERT INTO appointments (booking_code, user_id, service_id, slot_id, short_complaint_notes, status, staff_notes)
SELECT
  'APT-SEED-002',
  u.id,
  s.id,
  sl.id,
  'Tooth sensitivity when drinking cold water.',
  'pending',
  NULL
FROM users u
JOIN services s ON s.name = 'Dental Care'
JOIN slots sl ON sl.service_id = s.id AND sl.date = CURRENT_DATE AND sl.start_time = '10:30:00'::TIME
WHERE u.email = 'nadia.student@campusclinic.edu'
ON CONFLICT (booking_code) DO NOTHING;

INSERT INTO queue_entries (
  appointment_id,
  service_id,
  user_id,
  queue_number,
  sequence_number,
  queue_date,
  status
)
SELECT
  a.id,
  a.service_id,
  a.user_id,
  'GC-001',
  1,
  CURRENT_DATE,
  'waiting'
FROM appointments a
WHERE a.booking_code = 'APT-SEED-001'
ON CONFLICT (appointment_id) DO NOTHING;

COMMIT;