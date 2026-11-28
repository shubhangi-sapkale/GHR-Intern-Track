PRAGMA foreign_keys = ON;

-- ==========================================
-- 1. USERS
-- ==========================================

CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (
        role IN ('student', 'tnp', 'faculty', 'company')
    ),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);


-- ==========================================
-- 2. STUDENT PROFILES
-- ==========================================

CREATE TABLE IF NOT EXISTS student_profiles (
    student_id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE,

    enrollment_no TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    dob TEXT NOT NULL,
    gender TEXT NOT NULL,

    mobile TEXT NOT NULL,
    alternate_mobile TEXT,

    address TEXT NOT NULL,
    city TEXT NOT NULL,

    department TEXT NOT NULL,
    year INTEGER NOT NULL,
    semester INTEGER NOT NULL,
    cgpa REAL NOT NULL,

    skills TEXT NOT NULL,
    soft_skills TEXT NOT NULL,

    preferred_domain TEXT NOT NULL,
    preferred_job_role TEXT NOT NULL,
    preferred_location TEXT NOT NULL,

    willing_to_relocate TEXT NOT NULL CHECK (
        willing_to_relocate IN ('YES', 'NO')
    ),

    work_mode_preference TEXT NOT NULL CHECK (
        work_mode_preference IN ('ONSITE', 'HYBRID', 'REMOTE', 'ANY')
    ),

    linkedin_url TEXT,
    github_url TEXT,

    resume_path TEXT NOT NULL,
    profile_photo TEXT,

    internship_status TEXT NOT NULL CHECK (
        internship_status IN (
            'NO_INTERNSHIP',
            'COLLEGE_PROVIDED',
            'SELF_FOUND'
        )
    ),

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE
);


-- ==========================================
-- 3. FACULTY
-- ==========================================

CREATE TABLE IF NOT EXISTS faculty (
    faculty_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,

    full_name TEXT NOT NULL,
    employee_id TEXT NOT NULL UNIQUE,
    department TEXT NOT NULL,
    mobile TEXT NOT NULL,

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE
);


-- ==========================================
-- 4. COMPANIES
-- ==========================================

CREATE TABLE IF NOT EXISTS companies (
    company_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,

    company_name TEXT NOT NULL,
    company_email TEXT NOT NULL UNIQUE,
    official_email_domain TEXT NOT NULL,
    website TEXT NOT NULL,

    industry TEXT NOT NULL,
    address TEXT NOT NULL,

    contact_person TEXT NOT NULL,
    contact_mobile TEXT NOT NULL,

    verification_status TEXT NOT NULL
    CHECK (
        verification_status IN (
            'PENDING',
            'COMPANY_VERIFIED',
            'TNP_VERIFIED',
            'REJECTED'
        )
    ),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE
);
-- ==========================================
-- 4A. SELF FOUND INTERNSHIPS
-- ==========================================

CREATE TABLE IF NOT EXISTS self_found_internships (
    self_found_internship_id INTEGER PRIMARY KEY AUTOINCREMENT,

    student_id INTEGER NOT NULL,

    -- Company Details
    company_name TEXT NOT NULL,
    company_email TEXT NOT NULL,
    company_website TEXT,
    company_industry TEXT NOT NULL,
    company_address TEXT NOT NULL,
    contact_person TEXT NOT NULL,
    contact_mobile TEXT NOT NULL,

    -- Internship Details
    internship_title TEXT NOT NULL,
    role TEXT NOT NULL,
    description TEXT NOT NULL,

    location TEXT NOT NULL,

    work_mode TEXT NOT NULL CHECK (
        work_mode IN ('ONSITE', 'HYBRID', 'REMOTE')
    ),

    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,

    required_skills TEXT,

    -- Payment Details
    payment_mode TEXT NOT NULL CHECK (
        payment_mode IN ('PAID', 'UNPAID', 'STIPEND')
    ),

    stipend_amount REAL,

    -- Documents
    offer_letter_path TEXT,
    joining_letter_path TEXT,

    -- TNP Verification
    verification_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (
        verification_status IN (
            'PENDING',
            'VERIFIED',
            'REJECTED'
        )
    ),

    tnp_remarks TEXT,
    verified_by INTEGER,
    verified_at DATETIME,

    -- Faculty Assignment
    faculty_id INTEGER,

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (student_id)
        REFERENCES student_profiles(student_id)
        ON DELETE CASCADE,

    FOREIGN KEY (verified_by)
        REFERENCES users(user_id),

    FOREIGN KEY (faculty_id)
        REFERENCES faculty(faculty_id)
);
-- ==========================================
-- 5. INTERNSHIPS
-- ==========================================

CREATE TABLE IF NOT EXISTS internships (
    internship_id INTEGER PRIMARY KEY AUTOINCREMENT,

    company_id INTEGER NOT NULL,
    faculty_id INTEGER,

    internship_title TEXT NOT NULL,
    role TEXT NOT NULL,
    description TEXT NOT NULL,

    location TEXT NOT NULL,

    work_mode TEXT NOT NULL CHECK (
        work_mode IN ('ONSITE', 'HYBRID', 'REMOTE')
    ),

    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,

    eligibility_criteria TEXT NOT NULL,
    required_skills TEXT NOT NULL,

    internship_type TEXT NOT NULL CHECK (
        internship_type IN ('SELF_FOUND', 'COLLEGE_PROVIDED')
    ),

    verification_status TEXT NOT NULL CHECK (
        verification_status IN (
            'PENDING',
            'COMPANY_VERIFIED',
            'TNP_VERIFIED',
            'REJECTED'
        )
    ),

    internship_status TEXT NOT NULL CHECK (
        internship_status IN (
            'UPCOMING',
            'ONGOING',
            'COMPLETED',
            'CANCELLED'
        )
    ),

    offer_letter_path TEXT,

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (company_id)
        REFERENCES companies(company_id),

    FOREIGN KEY (faculty_id)
        REFERENCES faculty(faculty_id)
);
-- ==========================================
-- 6. INTERNSHIP APPLICATIONS
-- ==========================================

CREATE TABLE IF NOT EXISTS internship_applications (
    application_id INTEGER PRIMARY KEY AUTOINCREMENT,

    internship_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,

    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    application_status TEXT NOT NULL CHECK (
        application_status IN (
            'APPLIED',
            'SHORTLISTED',
            'INTERVIEW',
            'SELECTED',
            'REJECTED',
            'WITHDRAWN'
        )
    ),

    location_match TEXT NOT NULL CHECK (
        location_match IN ('MATCH', 'MISMATCH')
    ),

    work_mode_match TEXT NOT NULL CHECK (
        work_mode_match IN ('MATCH', 'MISMATCH')
    ),

    student_accepted_mismatch INTEGER NOT NULL DEFAULT 0
        CHECK (student_accepted_mismatch IN (0, 1)),

    FOREIGN KEY (internship_id)
        REFERENCES internships(internship_id)
        ON DELETE CASCADE,

    FOREIGN KEY (student_id)
        REFERENCES student_profiles(student_id)
        ON DELETE CASCADE,

    UNIQUE (internship_id, student_id)
);
-- ==========================================
-- 7. OFFERS
-- ==========================================

CREATE TABLE IF NOT EXISTS offers (
    offer_id INTEGER PRIMARY KEY AUTOINCREMENT,

    application_id INTEGER NOT NULL UNIQUE,

    offer_letter_path TEXT NOT NULL,

    offer_status TEXT NOT NULL CHECK (
        offer_status IN (
            'PENDING',
            'ACCEPTED',
            'DECLINED'
        )
    ),

    decline_reason TEXT,

    student_response_at DATETIME,

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (application_id)
        REFERENCES internship_applications(application_id)
        ON DELETE CASCADE
);
-- ==========================================
-- 8. INTERNSHIP TASKS
-- ==========================================

CREATE TABLE IF NOT EXISTS internship_tasks (
    task_id INTEGER PRIMARY KEY AUTOINCREMENT,

    internship_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,

    title TEXT NOT NULL,
    description TEXT NOT NULL,

    submission_path TEXT,

    task_status TEXT NOT NULL CHECK (
        task_status IN ('PENDING', 'SUBMITTED', 'APPROVED', 'REJECTED')
    ),

    company_feedback TEXT,

    submitted_at DATETIME,

    FOREIGN KEY (internship_id)
        REFERENCES internships(internship_id)
        ON DELETE CASCADE,

    FOREIGN KEY (student_id)
        REFERENCES student_profiles(student_id)
        ON DELETE CASCADE
);

-- ==========================================
-- 9. ATTENDANCE
-- ==========================================

CREATE TABLE IF NOT EXISTS attendance (
    attendance_id INTEGER PRIMARY KEY AUTOINCREMENT,

    internship_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,

    attendance_date TEXT NOT NULL,

    status TEXT NOT NULL CHECK (
        status IN ('PRESENT', 'ABSENT', 'LEAVE')
    ),

    marked_by INTEGER NOT NULL,

    FOREIGN KEY (internship_id)
        REFERENCES internships(internship_id)
        ON DELETE CASCADE,

    FOREIGN KEY (student_id)
        REFERENCES student_profiles(student_id)
        ON DELETE CASCADE,

    FOREIGN KEY (marked_by)
        REFERENCES users(user_id),

    UNIQUE (internship_id, student_id, attendance_date)
);

-- ==========================================
-- 10. FEEDBACK
-- ==========================================

CREATE TABLE IF NOT EXISTS feedback (
    feedback_id INTEGER PRIMARY KEY AUTOINCREMENT,

    internship_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,

    given_by INTEGER NOT NULL,

    giver_role TEXT NOT NULL CHECK (
        giver_role IN ('COMPANY', 'FACULTY', 'TNP')
    ),

    rating INTEGER NOT NULL CHECK (
        rating BETWEEN 1 AND 5
    ),

    comments TEXT NOT NULL,

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (internship_id)
        REFERENCES internships(internship_id)
        ON DELETE CASCADE,

    FOREIGN KEY (student_id)
        REFERENCES student_profiles(student_id)
        ON DELETE CASCADE,

    FOREIGN KEY (given_by)
        REFERENCES users(user_id)
);

-- ==========================================
-- 11. CERTIFICATES
-- ==========================================

CREATE TABLE IF NOT EXISTS certificates (
    certificate_id INTEGER PRIMARY KEY AUTOINCREMENT,

    internship_id INTEGER NOT NULL UNIQUE,
    student_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,

    certificate_number TEXT NOT NULL UNIQUE,

    issue_date TEXT NOT NULL,

    certificate_path TEXT NOT NULL,

    qr_token TEXT NOT NULL UNIQUE,
    certificate_hash TEXT NOT NULL,

    verification_status TEXT NOT NULL CHECK (
        verification_status IN (
            'VALID',
            'INVALID',
            'REVOKED'
        )
    ),

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (internship_id)
        REFERENCES internships(internship_id),

    FOREIGN KEY (student_id)
        REFERENCES student_profiles(student_id),

    FOREIGN KEY (company_id)
        REFERENCES companies(company_id)
);

-- ==========================================
-- 12. VERIFICATION LOGS
-- ==========================================

CREATE TABLE IF NOT EXISTS verification_logs (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,

    internship_id INTEGER NOT NULL,

    verified_by INTEGER NOT NULL,

    verifier_role TEXT NOT NULL CHECK (
        verifier_role IN ('COMPANY', 'FACULTY', 'TNP')
    ),

    action TEXT NOT NULL,

    remarks TEXT,

    verified_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (internship_id)
        REFERENCES internships(internship_id),

    FOREIGN KEY (verified_by)
        REFERENCES users(user_id)
);

-- ==========================================
-- 13. NOTIFICATIONS
-- ==========================================

CREATE TABLE IF NOT EXISTS notifications (
    notification_id INTEGER PRIMARY KEY AUTOINCREMENT,

    user_id INTEGER NOT NULL,

    title TEXT NOT NULL,
    message TEXT NOT NULL,

    notification_type TEXT NOT NULL,

    is_read INTEGER NOT NULL DEFAULT 0
        CHECK (is_read IN (0, 1)),

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE
);

-- ==========================================
-- 13. INTERNSHIP COMPLETION
-- ==========================================
CREATE TABLE IF NOT EXISTS internship_completion (
    completion_id INTEGER PRIMARY KEY AUTOINCREMENT,
    internship_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    completion_date TEXT NOT NULL,
    completion_status TEXT NOT NULL CHECK (completion_status IN ('COMPLETED', 'INCOMPLETE')),
    remarks TEXT,
    completed_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (internship_id) REFERENCES internships(internship_id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES student_profiles(student_id) ON DELETE CASCADE,
    FOREIGN KEY (completed_by) REFERENCES users(user_id),
    UNIQUE (internship_id, student_id)
);
