const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

// Database file location
const dbPath = path.join(__dirname, "intern-track.db");

// Create / connect to SQLite database
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error("Database connection failed:", err.message);
    } else {
        console.log("SQLite database connected successfully.");

        // Read schema.sql
        const schemaPath = path.join(__dirname, "schema.sql");
        const schema = fs.readFileSync(schemaPath, "utf8");

        // Create all tables
        db.exec(schema, (err) => {
            if (err) {
                console.error("Database tables creation failed:", err.message);
                return;
            }

            // ------------------------------------------------------
            // Lightweight migration for databases created with an
            // earlier version of the project.
            // ------------------------------------------------------
            const migrations = [
                // Faculty profile additions
                `ALTER TABLE faculty ADD COLUMN designation TEXT`,
                `ALTER TABLE faculty ADD COLUMN profile_photo TEXT`,

                // Internship payment information
                `ALTER TABLE internships ADD COLUMN payment_mode TEXT NOT NULL DEFAULT 'UNPAID'`,
                `ALTER TABLE internships ADD COLUMN stipend_amount REAL`,
                `ALTER TABLE internships ADD COLUMN stipend_frequency TEXT`,
                `ALTER TABLE internships ADD COLUMN payment_details TEXT`,

                // Faculty task tracking additions
                `ALTER TABLE internship_tasks ADD COLUMN assigned_by INTEGER`,
                `ALTER TABLE internship_tasks ADD COLUMN task_date TEXT`,
                `ALTER TABLE internship_tasks ADD COLUMN due_date TEXT`,
                `ALTER TABLE internship_tasks ADD COLUMN student_comment TEXT`,
                `ALTER TABLE internship_tasks ADD COLUMN faculty_feedback TEXT`,
                `ALTER TABLE internship_tasks ADD COLUMN reviewed_at DATETIME`,

                // Attendance remarks
                `ALTER TABLE attendance ADD COLUMN remarks TEXT`,

                // Notification reference
                `ALTER TABLE notifications ADD COLUMN reference_id INTEGER`,

                // Certificate verification workflow on legacy databases
                `ALTER TABLE certificates ADD COLUMN generated_certificate_path TEXT`,
                `ALTER TABLE certificates ADD COLUMN workflow_status TEXT NOT NULL DEFAULT 'LEGACY'`,
                `ALTER TABLE certificates ADD COLUMN tnp_verified_by INTEGER`,
                `ALTER TABLE certificates ADD COLUMN tnp_verified_at DATETIME`,
                `ALTER TABLE certificates ADD COLUMN tnp_remarks TEXT`,
                `ALTER TABLE certificates ADD COLUMN company_verification_at DATETIME`,
                `ALTER TABLE certificates ADD COLUMN company_remarks TEXT`,
                `ALTER TABLE certificates ADD COLUMN generated_at DATETIME`,
                `ALTER TABLE certificates ADD COLUMN revoked_at DATETIME`,
                `ALTER TABLE certificates ADD COLUMN revoke_reason TEXT`,

                // Faculty assignment
                `CREATE TABLE IF NOT EXISTS faculty_student_assignments (
                    assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    faculty_id INTEGER NOT NULL,
                    student_id INTEGER NOT NULL,
                    internship_id INTEGER NOT NULL,
                    assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    assignment_status TEXT NOT NULL DEFAULT 'ACTIVE'
                        CHECK (assignment_status IN ('ACTIVE','COMPLETED','CANCELLED')),
                    remarks TEXT,
                    FOREIGN KEY (faculty_id) REFERENCES faculty(faculty_id) ON DELETE CASCADE,
                    FOREIGN KEY (student_id) REFERENCES student_profiles(student_id) ON DELETE CASCADE,
                    FOREIGN KEY (internship_id) REFERENCES internships(internship_id) ON DELETE CASCADE,
                    UNIQUE (faculty_id, student_id, internship_id)
                )`,

                // Daily / overall internship progress
                `CREATE TABLE IF NOT EXISTS internship_progress (
                    progress_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    internship_id INTEGER NOT NULL,
                    student_id INTEGER NOT NULL,
                    faculty_id INTEGER,
                    progress_date TEXT NOT NULL,
                    progress_percentage INTEGER NOT NULL DEFAULT 0
                        CHECK (progress_percentage BETWEEN 0 AND 100),
                    work_summary TEXT,
                    achievements TEXT,
                    challenges TEXT,
                    faculty_remarks TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (internship_id) REFERENCES internships(internship_id) ON DELETE CASCADE,
                    FOREIGN KEY (student_id) REFERENCES student_profiles(student_id) ON DELETE CASCADE,
                    FOREIGN KEY (faculty_id) REFERENCES faculty(faculty_id)
                )`,

                // Internship completion record
                `CREATE TABLE IF NOT EXISTS internship_completion (
                    completion_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    internship_id INTEGER NOT NULL,
                    student_id INTEGER NOT NULL,
                    completion_status TEXT NOT NULL DEFAULT 'PENDING'
                        CHECK (completion_status IN ('PENDING','COMPLETED','NOT_COMPLETED')),
                    completion_date TEXT,
                    total_attendance_days INTEGER DEFAULT 0,
                    present_days INTEGER DEFAULT 0,
                    absent_days INTEGER DEFAULT 0,
                    leave_days INTEGER DEFAULT 0,
                    faculty_remarks TEXT,
                    company_remarks TEXT,
                    tnp_remarks TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (internship_id) REFERENCES internships(internship_id) ON DELETE CASCADE,
                    FOREIGN KEY (student_id) REFERENCES student_profiles(student_id) ON DELETE CASCADE,
                    UNIQUE (internship_id, student_id)
                )`,

                // Certificate verification workflow support
                `CREATE TABLE IF NOT EXISTS certificate_verification_logs (
                    certificate_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    certificate_id INTEGER NOT NULL,
                    verified_by INTEGER NOT NULL,
                    verifier_role TEXT NOT NULL CHECK (verifier_role IN ('TNP','COMPANY')),
                    action TEXT NOT NULL,
                    remarks TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (certificate_id) REFERENCES certificates(certificate_id) ON DELETE CASCADE
                )`,

                `CREATE TABLE IF NOT EXISTS verification_requests (
                    request_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    certificate_id INTEGER,
                    internship_id INTEGER,
                    sent_to_user_id INTEGER,
                    request_type TEXT NOT NULL CHECK (
                        request_type IN ('COMPANY_CERTIFICATE_CONFIRMATION','TNP_CERTIFICATE_VERIFICATION')
                    ),
                    request_status TEXT NOT NULL DEFAULT 'PENDING'
                        CHECK (request_status IN ('PENDING','SENT','RESPONDED','EXPIRED')),
                    sent_at DATETIME,
                    responded_at DATETIME,
                    remarks TEXT,
                    FOREIGN KEY (certificate_id) REFERENCES certificates(certificate_id) ON DELETE CASCADE,
                    FOREIGN KEY (internship_id) REFERENCES internships(internship_id) ON DELETE CASCADE,
                    FOREIGN KEY (sent_to_user_id) REFERENCES users(user_id)
                )`,

                // =============================================
                // Self Found Internship Faculty Monitoring Bridge
                // Maps self_found_internships to a faculty so
                // that the Faculty Dashboard can surface them.
                // Created when TNP assigns a faculty to a
                // verified Self Found internship.
                // =============================================
                `CREATE TABLE IF NOT EXISTS self_found_monitoring_bridge (
                    bridge_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    self_found_internship_id INTEGER NOT NULL UNIQUE,
                    student_id INTEGER NOT NULL,
                    faculty_id INTEGER NOT NULL,
                    assigned_by INTEGER NOT NULL,
                    assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (self_found_internship_id)
                        REFERENCES self_found_internships(self_found_internship_id)
                        ON DELETE CASCADE,
                    FOREIGN KEY (student_id)
                        REFERENCES student_profiles(student_id)
                        ON DELETE CASCADE,
                    FOREIGN KEY (faculty_id)
                        REFERENCES faculty(faculty_id),
                    FOREIGN KEY (assigned_by)
                        REFERENCES users(user_id)
                )`
            ];

            let pending = migrations.length;

            migrations.forEach((sql) => {
                db.run(sql, (migrationErr) => {
                    // ALTER TABLE statements intentionally ignore the
                    // "duplicate column name" error on existing databases.
                    if (
                        migrationErr &&
                        !migrationErr.message.toLowerCase().includes("duplicate column name")
                    ) {
                        console.error("Migration warning:", migrationErr.message);
                    }

                    pending -= 1;

                    if (pending === 0) {
                        console.log("Database tables and migrations are ready.");
                    }
                });
            });
        });
    }
});

module.exports = db;