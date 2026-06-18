-- ============================================================
-- skema.sql — Struktura e plotë e bazës së të dhënave UniSchedule
-- Sistem akademik real me 14 entitete (pika 1)
-- ============================================================
CREATE DATABASE IF NOT EXISTS unischedule CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE unischedule;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS optimization_generation_logs;
DROP TABLE IF EXISTS optimization_metrics;
DROP TABLE IF EXISTS optimization_runs;
DROP TABLE IF EXISTS schedule_assignments;
DROP TABLE IF EXISTS course_requirements;
DROP TABLE IF EXISTS lecturer_availability;
DROP TABLE IF EXISTS courses;
DROP TABLE IF EXISTS student_groups;
DROP TABLE IF EXISTS rooms;
DROP TABLE IF EXISTS timeslots;
DROP TABLE IF EXISTS lecturers;
DROP TABLE IF EXISTS programs;
DROP TABLE IF EXISTS semesters;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS roles;
SET FOREIGN_KEY_CHECKS = 1;

-- ---- Rolet dhe përdoruesit (pika 2) ----
CREATE TABLE roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  emri VARCHAR(40) NOT NULL UNIQUE          -- admin, sekretari, pedagog, viewer
);

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  emri VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role_id INT NOT NULL,
  lecturer_id INT DEFAULT NULL,             -- lidhje opsionale me tabelën lecturers
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id)
);

-- ---- Struktura akademike ----
CREATE TABLE semesters (
  id INT AUTO_INCREMENT PRIMARY KEY,
  emri VARCHAR(80) NOT NULL,                -- p.sh. "Vjeshtë 2026"
  viti_akademik VARCHAR(20) NOT NULL,
  aktiv BOOLEAN DEFAULT TRUE
);

CREATE TABLE programs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  emri VARCHAR(120) NOT NULL,
  departamenti VARCHAR(120),
  niveli ENUM('Bachelor','Master','PhD') DEFAULT 'Bachelor'
);

CREATE TABLE lecturers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  emri VARCHAR(120) NOT NULL,
  titulli VARCHAR(40),                      -- Prof., Dr., MSc.
  email VARCHAR(160),
  ngarkesa_max INT DEFAULT 20               -- orë maksimale në javë
);

CREATE TABLE rooms (
  id INT AUTO_INCREMENT PRIMARY KEY,
  emri VARCHAR(60) NOT NULL,
  kapaciteti INT NOT NULL,
  eshte_labor BOOLEAN DEFAULT FALSE,
  pajisjet VARCHAR(255) DEFAULT NULL
);

CREATE TABLE student_groups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  emri VARCHAR(60) NOT NULL,
  program_id INT,
  viti INT,
  numri_studenteve INT NOT NULL,
  semester_id INT NOT NULL,
  FOREIGN KEY (program_id) REFERENCES programs(id),
  FOREIGN KEY (semester_id) REFERENCES semesters(id)
);

CREATE TABLE timeslots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dita VARCHAR(15) NOT NULL,
  ora_fillimit VARCHAR(10) NOT NULL,
  ora_mbarimit VARCHAR(10) NOT NULL,
  indeksi_dites INT NOT NULL                -- 0,1,2... brenda ditës (për boshllëqe)
);

CREATE TABLE courses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  emri VARCHAR(120) NOT NULL,
  kodi VARCHAR(30),
  lecturer_id INT NOT NULL,
  group_id INT NOT NULL,
  semester_id INT NOT NULL,
  ore_javore INT DEFAULT 1,                 -- sa herë në javë (pika 3)
  kerkon_labor BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (lecturer_id) REFERENCES lecturers(id),
  FOREIGN KEY (group_id) REFERENCES student_groups(id),
  FOREIGN KEY (semester_id) REFERENCES semesters(id)
);

-- ---- Kufizime / disponueshmëri ----
CREATE TABLE lecturer_availability (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lecturer_id INT NOT NULL,
  timeslot_id INT NOT NULL,
  i_disponueshem BOOLEAN DEFAULT TRUE,      -- TRUE=disponon, FALSE=i padëshiruar
  semester_id INT NOT NULL,
  FOREIGN KEY (lecturer_id) REFERENCES lecturers(id),
  FOREIGN KEY (timeslot_id) REFERENCES timeslots(id)
);

CREATE TABLE course_requirements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  course_id INT NOT NULL,
  kerkon_projektor BOOLEAN DEFAULT FALSE,
  kapacitet_min INT DEFAULT 0,
  shenim VARCHAR(255),
  FOREIGN KEY (course_id) REFERENCES courses(id)
);

-- ---- Caktimet e orarit ----
CREATE TABLE schedule_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  semester_id INT NOT NULL,
  run_id INT DEFAULT NULL,
  course_id INT NOT NULL,
  lecturer_id INT NOT NULL,
  room_id INT NOT NULL,
  timeslot_id INT NOT NULL,
  group_id INT NOT NULL,
  FOREIGN KEY (semester_id) REFERENCES semesters(id),
  FOREIGN KEY (course_id) REFERENCES courses(id),
  FOREIGN KEY (room_id) REFERENCES rooms(id),
  FOREIGN KEY (timeslot_id) REFERENCES timeslots(id),
  FOREIGN KEY (group_id) REFERENCES student_groups(id)
);

-- ---- Logu i optimizimit (pika 6) ----
CREATE TABLE optimization_runs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  semester_id INT NOT NULL,
  method VARCHAR(20) NOT NULL,              -- random, greedy, ga, ga-sa
  population_size INT,
  generations INT,
  crossover_rate DECIMAL(4,3),
  mutation_rate DECIMAL(4,3),
  initial_temperature INT,
  cooling_rate DECIMAL(4,3),
  weights_json TEXT,                        -- peshat e përdorura (pika 4)
  started_at TIMESTAMP NULL,
  finished_at TIMESTAMP NULL,
  duration_ms INT,
  best_score INT,
  hard_conflicts_before INT,
  hard_conflicts_after INT,
  soft_violations_before INT,
  soft_violations_after INT,
  status ENUM('running','completed','failed') DEFAULT 'completed',
  FOREIGN KEY (semester_id) REFERENCES semesters(id)
);

CREATE TABLE optimization_generation_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  run_id INT NOT NULL,
  generation INT NOT NULL,
  best_score INT,
  average_score INT,
  hard_conflicts INT,
  soft_violations INT,
  FOREIGN KEY (run_id) REFERENCES optimization_runs(id) ON DELETE CASCADE
);

CREATE TABLE optimization_metrics (
  id INT AUTO_INCREMENT PRIMARY KEY,
  run_id INT NOT NULL,
  metric_key VARCHAR(40) NOT NULL,          -- p.sh. roomConflicts, gaps...
  metric_value INT NOT NULL,
  FOREIGN KEY (run_id) REFERENCES optimization_runs(id) ON DELETE CASCADE
);

-- ---- Të dhëna fillestare të roleve ----
INSERT INTO roles (emri) VALUES ('admin'), ('sekretari'), ('pedagog'), ('viewer');
