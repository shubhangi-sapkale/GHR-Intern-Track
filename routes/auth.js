const express = require("express");
const bcrypt = require("bcrypt");

const db = require("../database/database");
const router = express.Router();
const multer = require("multer");
const path = require("path");
// ==========================================
// RESUME UPLOAD CONFIGURATION
// ==========================================

const storage = multer.diskStorage({

    destination: function (req, file, cb) {
        cb(null, path.join(__dirname, "../uploads"));
    },

    filename: function (req, file, cb) {

        const uniqueName =
            Date.now() + "-" + file.originalname;

        cb(null, uniqueName);
    }
});


const upload = multer({

    storage: storage,

    fileFilter: function (req, file, cb) {

        if (file.mimetype === "application/pdf") {
            cb(null, true);
        } else {
            cb(new Error("Only PDF files are allowed."));
        }
    }

});

// ==========================================
// REGISTER USER
// ==========================================

router.post("/register", async (req, res) => {

    const { fullName, email, password, role } = req.body;

    // Check required fields
    if (!fullName || !email || !password || !role) {
        return res.status(400).json({
            message: "Please fill all required fields."
        });
    }

    // Check valid role
    const validRoles = ["student", "company", "faculty", "tnp"];

    if (!validRoles.includes(role)) {
        return res.status(400).json({
            message: "Invalid role selected."
        });
    }

    try {

        // Check if email already exists
        db.get(
            "SELECT user_id FROM users WHERE email = ?",
            [email],
            async (err, user) => {

                if (err) {
                    console.error("Database error:", err.message);

                    return res.status(500).json({
                        message: "Database error."
                    });
                }

                if (user) {
                    return res.status(409).json({
                        message: "Email already registered."
                    });
                }


                // Hash password
                const passwordHash = await bcrypt.hash(password, 10);


                // Insert user
                const sql = `
                    INSERT INTO users
                    (email, password_hash, role)
                    VALUES (?, ?, ?)
                `;

                db.run(
                    sql,
                    [email, passwordHash, role],
                    function (err) {

                        if (err) {
                            console.error(
                                "Registration failed:",
                                err.message
                            );

                            return res.status(500).json({
                                message: "Registration failed."
                            });
                        }

                        return res.status(201).json({
                            message: "Account created successfully!",
                            userId: this.lastID
                        });
                    }
                );
            }
        );

    } catch (error) {

        console.error("Registration error:", error);

        return res.status(500).json({
            message: "Something went wrong."
        });
    }
});
// ==========================================
// LOGIN USER
// ==========================================

router.post("/login", async (req, res) => {

    const { email, password, role } = req.body;

    // Check required fields
    if (!email || !password || !role) {
        return res.status(400).json({
            message: "Please fill all required fields."
        });
    }

    try {

        // Find user by email
        db.get(
            "SELECT * FROM users WHERE email = ?",
            [email],
            async (err, user) => {

                if (err) {
                    console.error("Login database error:", err.message);

                    return res.status(500).json({
                        message: "Database error."
                    });
                }

                // User not found
                if (!user) {
                    return res.status(401).json({
                        message: "Invalid email or password."
                    });
                }

                // Check role
                if (user.role !== role) {
                    return res.status(401).json({
                        message: "Selected role does not match this account."
                    });
                }

                // Compare password
                const passwordMatch = await bcrypt.compare(
                    password,
                    user.password_hash
                );

                if (!passwordMatch) {
                    return res.status(401).json({
                        message: "Invalid email or password."
                    });
                }

                // Login successful
                return res.status(200).json({
                    message: "Login successful!",
                    user: {
                        userId: user.user_id,
                        email: user.email,
                        role: user.role
                    }
                });
            }
        );

    } catch (error) {

        console.error("Login error:", error);

        return res.status(500).json({
            message: "Something went wrong."
        });
    }
});
// ==========================================
// SAVE STUDENT PROFILE
// ==========================================

router.post(
    "/student-profile",
    upload.single("resume"),
    (req, res) => {

        const {
            userId,
            enrollmentNo,
            fullName,
            dob,
            gender,
            mobile,
            address,
            city,
            department,
            year,
            semester,
            cgpa,
            skills,
            softSkills,
            preferredDomain,
            preferredJobRole,
            preferredLocation,
            relocation,
            workMode,
            internshipStatus
        } = req.body;


        // Resume required
        if (!req.file) {

            return res.status(400).json({
                message: "Please upload your resume."
            });
        }


        // Required fields validation
        if (
            !userId ||
            !enrollmentNo ||
            !fullName ||
            !dob ||
            !gender ||
            !mobile ||
            !address ||
            !city ||
            !department ||
            !year ||
            !semester ||
            cgpa === undefined ||
            cgpa === "" ||
            !skills ||
            !softSkills ||
            !preferredDomain ||
            !preferredJobRole ||
            !preferredLocation ||
            !relocation ||
            !workMode ||
            !internshipStatus
        ) {

            return res.status(400).json({
                message: "Please fill all required fields."
            });
        }


        // Check existing profile
        db.get(
            `
            SELECT student_id
            FROM student_profiles
            WHERE user_id = ?
            `,
            [userId],

            (err, existingProfile) => {

                if (err) {

                    console.error(
                        "Database error:",
                        err.message
                    );

                    return res.status(500).json({
                        message: "Database error."
                    });
                }


                if (existingProfile) {

                    return res.status(409).json({
                        message: "Student profile already exists."
                    });
                }


                // Insert profile
                const sql = `
                    INSERT INTO student_profiles
                    (
                        user_id,
                        enrollment_no,
                        full_name,
                        dob,
                        gender,
                        mobile,
                        address,
                        city,
                        department,
                        year,
                        semester,
                        cgpa,
                        skills,
                        soft_skills,
                        preferred_domain,
                        preferred_job_role,
                        preferred_location,
                        willing_to_relocate,
                        work_mode_preference,
                        resume_path,
                        internship_status
                    )
                    VALUES
                    (
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                    )
                `;


                db.run(
                    sql,

                    [
                        userId,
                        enrollmentNo,
                        fullName,
                        dob,
                        gender,
                        mobile,
                        address,
                        city,
                        department,
                        year,
                        semester,
                        cgpa,
                        skills,
                        softSkills,
                        preferredDomain,
                        preferredJobRole,
                        preferredLocation,
                        relocation,
                        workMode,
                        req.file.filename,
                        internshipStatus
                    ],

                    function (err) {

                        if (err) {

                            console.error(
                                "Profile save failed:",
                                err.message
                            );

                            return res.status(500).json({
                                message: "Failed to save profile."
                            });
                        }


                        console.log(
                            "Student profile saved successfully."
                        );


                        return res.status(201).json({

                            message:
                                "Student profile saved successfully!",

                            studentId:
                                this.lastID
                        });
                    }
                );
            }
        );
    }
);
// ==========================================
// UPDATE STUDENT PROFILE
// ==========================================

router.put(
    "/student-profile/:userId",
    upload.single("resume"),
    (req, res) => {

        const userId = req.params.userId;

        const {
            enrollmentNo,
            fullName,
            dob,
            gender,
            mobile,
            address,
            city,
            department,
            year,
            semester,
            cgpa,
            skills,
            softSkills,
            preferredDomain,
            preferredJobRole,
            preferredLocation,
            relocation,
            workMode,
            internshipStatus
        } = req.body;


        // ==========================================
        // REQUIRED FIELD VALIDATION
        // ==========================================

        if (
            !enrollmentNo ||
            !fullName ||
            !dob ||
            !gender ||
            !mobile ||
            !address ||
            !city ||
            !department ||
            !year ||
            !semester ||
            cgpa === undefined ||
            cgpa === "" ||
            !skills ||
            !softSkills ||
            !preferredDomain ||
            !preferredJobRole ||
            !preferredLocation ||
            !relocation ||
            !workMode ||
            !internshipStatus
        ) {

            return res.status(400).json({
                message: "Please fill all required fields."
            });
        }


        // ==========================================
        // CHECK PROFILE EXISTS
        // ==========================================

        db.get(
            `
            SELECT student_id, resume_path
            FROM student_profiles
            WHERE user_id = ?
            `,
            [userId],

            (err, existingProfile) => {

                if (err) {

                    console.error(
                        "Database error:",
                        err.message
                    );

                    return res.status(500).json({
                        message: "Database error."
                    });
                }


                if (!existingProfile) {

                    return res.status(404).json({
                        message: "Student profile not found."
                    });
                }


                // ==========================================
                // RESUME
                // ==========================================

                // जर नवीन resume upload केला असेल
                // तर नवीन filename वापरायचा.
                //
                // नाही केला तर जुना resume ठेवायचा.

                const resumePath =
                    req.file
                        ? req.file.filename
                        : existingProfile.resume_path;


                // ==========================================
                // UPDATE PROFILE
                // ==========================================

                const sql = `
                    UPDATE student_profiles
                    SET
                        enrollment_no = ?,
                        full_name = ?,
                        dob = ?,
                        gender = ?,
                        mobile = ?,
                        address = ?,
                        city = ?,
                        department = ?,
                        year = ?,
                        semester = ?,
                        cgpa = ?,
                        skills = ?,
                        soft_skills = ?,
                        preferred_domain = ?,
                        preferred_job_role = ?,
                        preferred_location = ?,
                        willing_to_relocate = ?,
                        work_mode_preference = ?,
                        resume_path = ?,
                        internship_status = ?
                    WHERE user_id = ?
                `;


                db.run(
                    sql,

                    [
                        enrollmentNo,
                        fullName,
                        dob,
                        gender,
                        mobile,
                        address,
                        city,
                        department,
                        year,
                        semester,
                        cgpa,
                        skills,
                        softSkills,
                        preferredDomain,
                        preferredJobRole,
                        preferredLocation,
                        relocation,
                        workMode,
                        resumePath,
                        internshipStatus,
                        userId
                    ],

                    function (err) {

                        if (err) {

                            console.error(
                                "Profile update failed:",
                                err.message
                            );

                            return res.status(500).json({
                                message: "Failed to update profile."
                            });
                        }


                        console.log(
                            "Student profile updated successfully."
                        );


                        return res.status(200).json({

                            message:
                                "Student profile updated successfully!"
                        });

                    }
                );
            }
        );
    }
);
// ==========================================
// STUDENT - SUBMIT SELF FOUND INTERNSHIP
// ==========================================

router.post(
    "/self-found-internship",
    upload.fields([
        {
            name: "offerLetter",
            maxCount: 1
        },
        {
            name: "joiningLetter",
            maxCount: 1
        }
    ]),
    (req, res) => {

        const {
            userId,
            companyName,
            companyEmail,
            companyWebsite,
            companyIndustry,
            companyAddress,
            contactPerson,
            contactMobile,

            internshipTitle,
            internshipRole,
            internshipDescription,
            internshipLocation,
            internshipWorkMode,
            startDate,
            endDate,
            requiredSkills,

            paymentMode,
            stipendAmount
        } = req.body;


        // ==========================================
        // BASIC VALIDATION
        // ==========================================

        if (
            !userId ||
            !companyName ||
            !companyEmail ||
            !companyIndustry ||
            !companyAddress ||
            !contactPerson ||
            !contactMobile ||
            !internshipTitle ||
            !internshipRole ||
            !internshipDescription ||
            !internshipLocation ||
            !internshipWorkMode ||
            !startDate ||
            !endDate ||
            !paymentMode
        ) {
            return res.status(400).json({
                message: "Please fill all required Self Found Internship fields."
            });
        }


        // ==========================================
        // PAYMENT VALIDATION
        // ==========================================

        if (
            !["PAID", "UNPAID", "STIPEND"]
                .includes(paymentMode)
        ) {
            return res.status(400).json({
                message: "Invalid payment mode."
            });
        }


        if (
            paymentMode === "STIPEND" &&
            (
                stipendAmount === undefined ||
                stipendAmount === ""
            )
        ) {
            return res.status(400).json({
                message: "Please enter stipend amount."
            });
        }


        // ==========================================
        // FIND STUDENT
        // ==========================================

        db.get(
            `
            SELECT student_id
            FROM student_profiles
            WHERE user_id = ?
            `,
            [userId],
            (err, student) => {

                if (err) {

                    console.error(
                        "Student lookup failed:",
                        err.message
                    );

                    return res.status(500).json({
                        message: "Database error."
                    });
                }


                if (!student) {

                    return res.status(404).json({
                        message: "Student profile not found."
                    });
                }


                // ==========================================
                // FILE PATHS
                // ==========================================

                const offerLetterPath =
                    req.files?.offerLetter?.[0]?.filename || null;

                const joiningLetterPath =
                    req.files?.joiningLetter?.[0]?.filename || null;


                // ==========================================
                // INSERT SELF FOUND INTERNSHIP
                // ==========================================

                const sql = `
    INSERT INTO self_found_internships
    (
        student_id,

        company_name,
        company_email,
        company_website,
        company_industry,
        company_address,
        contact_person,
        contact_mobile,

        internship_title,
        role,
        description,
        location,
        work_mode,
        start_date,
        end_date,
        required_skills,

        payment_mode,
        stipend_amount,

        offer_letter_path,
        joining_letter_path,

        verification_status
    )
    VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        'PENDING'
    )
`;

                db.run(
                    sql,
                    [
                        student.student_id,

                        companyName,
                        companyEmail,
                        companyWebsite || null,
                        companyIndustry,
                        companyAddress,
                        contactPerson,
                        contactMobile,

                        internshipTitle,
                        internshipRole,
                        internshipDescription,
                        internshipLocation,
                        internshipWorkMode,
                        startDate,
                        endDate,
                        requiredSkills || null,

                        paymentMode,
                        paymentMode === "STIPEND"
                            ? Number(stipendAmount)
                            : null,

                        offerLetterPath,
                        joiningLetterPath
                    ],
                    function (err) {

                        if (err) {

                            console.error(
                                "Self Found Internship insert failed:",
                                err.message
                            );

                            return res.status(500).json({
                                message:
                                    "Failed to save Self Found Internship."
                            });
                        }


                        console.log(
                            "Self Found Internship saved:",
                            this.lastID
                        );


                        return res.status(201).json({
                            message:
                                "Self Found Internship submitted successfully!",
                            selfFoundInternshipId:
                                this.lastID
                        });

                    }
                );

            }
        );

    }
);
// ==========================================
// GET STUDENT PROFILE
// ==========================================

router.get("/student-profile/:userId", (req, res) => {

    const userId = req.params.userId;

    db.get(
        `
        SELECT
            student_id,
            user_id,
            enrollment_no,
            full_name,
            dob,
            gender,
            mobile,
            address,
            city,
            department,
            year,
            semester,
            cgpa,
            skills,
            soft_skills,
            preferred_domain,
            preferred_job_role,
            preferred_location,
            willing_to_relocate,
            work_mode_preference,
            resume_path,
            internship_status
        FROM student_profiles
        WHERE user_id = ?
        `,
        [userId],
        (err, profile) => {

            if (err) {

                console.error(
                    "Profile fetch failed:",
                    err.message
                );

                return res.status(500).json({
                    message: "Failed to fetch profile."
                });
            }

            if (!profile) {

                return res.status(404).json({
                    message: "Student profile not found."
                });
            }

            res.json(profile);
        }
    );
});
// ==========================================
// GET AVAILABLE INTERNSHIPS
// ==========================================

router.get("/internships", (req, res) => {

    const sql = `
        SELECT
            i.internship_id,
            i.internship_title AS title,
            i.role,
            i.description,
            i.location,
            i.work_mode,
            i.start_date,
            i.end_date,
            i.eligibility_criteria,
            i.required_skills AS skills_required,
            i.internship_type,
            i.verification_status,
            i.internship_status,
            c.company_name
        FROM internships i

        LEFT JOIN companies c
            ON i.company_id = c.company_id

        WHERE
            i.verification_status IN (
                'COMPANY_VERIFIED',
                'TNP_VERIFIED'
            )

        AND
            i.internship_status IN (
                'UPCOMING',
                'ONGOING'
            )

        ORDER BY i.created_at DESC
    `;

    db.all(sql, [], (err, internships) => {

        if (err) {

            console.error(
                "Internship fetch failed:",
                err.message
            );

            return res.status(500).json({
                message: "Failed to fetch internships."
            });
        }

        return res.status(200).json({
            internships: internships
        });

    });

});
// ==========================================
// CREATE COMPANY PROFILE
// ==========================================

router.post("/company-profile", (req, res) => {

    const {
        userId,
        companyName,
        companyEmail,
        officialEmailDomain,
        website,
        industry,
        address,
        contactPerson,
        contactMobile
    } = req.body;

    // Required fields
    if (
        !userId ||
        !companyName ||
        !companyEmail ||
        !officialEmailDomain ||
        !website ||
        !industry ||
        !address ||
        !contactPerson ||
        !contactMobile
    ) {
        return res.status(400).json({
            message: "Please fill all required fields."
        });
    }

    // Check if profile already exists
    db.get(
        `
        SELECT company_id
        FROM companies
        WHERE user_id = ?
        `,
        [userId],
        (err, existingCompany) => {

            if (err) {
                console.error(
                    "Company profile lookup failed:",
                    err.message
                );

                return res.status(500).json({
                    message: "Database error."
                });
            }

            if (existingCompany) {
                return res.status(409).json({
                    message: "Company profile already exists."
                });
            }

            // Insert company profile
            const sql = `
                INSERT INTO companies
                (
                    user_id,
                    company_name,
                    company_email,
                    official_email_domain,
                    website,
                    industry,
                    address,
                    contact_person,
                    contact_mobile,
                    verification_status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
            `;

            db.run(
                sql,
                [
                    userId,
                    companyName,
                    companyEmail,
                    officialEmailDomain,
                    website,
                    industry,
                    address,
                    contactPerson,
                    contactMobile
                ],
                function (err) {

                    if (err) {
                        console.error(
                            "Company profile save failed:",
                            err.message
                        );

                        return res.status(500).json({
                            message: "Failed to save company profile."
                        });
                    }

                    console.log(
                        "Company profile saved successfully."
                    );

                    return res.status(201).json({
                        message:
                            "Company profile saved successfully!",
                        companyId: this.lastID
                    });
                }
            );
        }
    );
});


// ==========================================
// GET COMPANY PROFILE
// ==========================================

router.get("/company-profile/:userId", (req, res) => {

    const userId = req.params.userId;

    db.get(
        `
        SELECT
            company_id,
            user_id,
            company_name,
            company_email,
            official_email_domain,
            website,
            industry,
            address,
            contact_person,
            contact_mobile,
            verification_status,
            created_at
        FROM companies
        WHERE user_id = ?
        `,
        [userId],
        (err, company) => {

            if (err) {
                console.error(
                    "Company profile fetch failed:",
                    err.message
                );

                return res.status(500).json({
                    message: "Failed to fetch company profile."
                });
            }

            if (!company) {
                return res.status(404).json({
                    message: "Company profile not found."
                });
            }

            return res.status(200).json(company);
        }
    );
});


// ==========================================
// UPDATE COMPANY PROFILE
// ==========================================

router.put("/company-profile/:userId", (req, res) => {

    const userId = req.params.userId;

    const {
        companyName,
        companyEmail,
        officialEmailDomain,
        website,
        industry,
        address,
        contactPerson,
        contactMobile
    } = req.body;

    // Required fields
    if (
        !companyName ||
        !companyEmail ||
        !officialEmailDomain ||
        !website ||
        !industry ||
        !address ||
        !contactPerson ||
        !contactMobile
    ) {
        return res.status(400).json({
            message: "Please fill all required fields."
        });
    }

    const sql = `
        UPDATE companies
        SET
            company_name = ?,
            company_email = ?,
            official_email_domain = ?,
            website = ?,
            industry = ?,
            address = ?,
            contact_person = ?,
            contact_mobile = ?
        WHERE user_id = ?
    `;

    db.run(
        sql,
        [
            companyName,
            companyEmail,
            officialEmailDomain,
            website,
            industry,
            address,
            contactPerson,
            contactMobile,
            userId
        ],
        function (err) {

            if (err) {
                console.error(
                    "Company profile update failed:",
                    err.message
                );

                return res.status(500).json({
                    message: "Failed to update company profile."
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    message: "Company profile not found."
                });
            }

            console.log(
                "Company profile updated successfully."
            );

            return res.status(200).json({
                message:
                    "Company profile updated successfully!"
            });
        }
    );
});
// ==========================================
// POST NEW INTERNSHIP
// ==========================================

router.post(
    "/internships",
    (req, res) => {

        const {
            userId,
            internshipTitle,
            role,
            description,
            location,
            workMode,
            startDate,
            endDate,
            eligibilityCriteria,
            requiredSkills,
            internshipType
        } = req.body;


        // ======================================
        // REQUIRED FIELD VALIDATION
        // ======================================

        if (
            !userId ||
            !internshipTitle ||
            !role ||
            !description ||
            !location ||
            !workMode ||
            !startDate ||
            !endDate ||
            !eligibilityCriteria ||
            !requiredSkills ||
            !internshipType
        ) {

            return res.status(400).json({

                message:
                    "Please fill all required fields."

            });

        }


        // ======================================
        // VALIDATE WORK MODE
        // ======================================

        const validWorkModes = [
            "ONSITE",
            "HYBRID",
            "REMOTE"
        ];


        if (!validWorkModes.includes(workMode)) {

            return res.status(400).json({

                message:
                    "Invalid work mode."

            });

        }


        // ======================================
        // VALIDATE INTERNSHIP TYPE
        // ======================================

        const validTypes = [
            "SELF_FOUND",
            "COLLEGE_PROVIDED"
        ];


        if (!validTypes.includes(internshipType)) {

            return res.status(400).json({

                message:
                    "Invalid internship type."

            });

        }


        // ======================================
        // FIND COMPANY
        // ======================================

        db.get(
            `
            SELECT
                company_id,
                verification_status
            FROM companies
            WHERE user_id = ?
            `,
            [userId],

            (err, company) => {

                if (err) {

                    console.error(
                        "Company lookup failed:",
                        err.message
                    );

                    return res.status(500).json({

                        message:
                            "Database error."

                    });

                }

                // Company profile not found
                if (!company) {

                    return res.status(404).json({

                        message:
                            "Company profile not found. Please complete your company profile first."

                    });

                }
                // Company profile not verified
                if (company.verification_status !== "COMPANY_VERIFIED") {

                    return res.status(403).json({

                        message:
                            "Your company profile is still pending verification. You can post internships after verification."

                    });
                }


                // ======================================
                // INSERT INTERNSHIP
                // ======================================

                const sql = `

                    INSERT INTO internships

                    (
                        company_id,
                        internship_title,
                        role,
                        description,
                        location,
                        work_mode,
                        start_date,
                        end_date,
                        eligibility_criteria,
                        required_skills,
                        internship_type,
                        verification_status,
                        internship_status
                    )

                    VALUES

                    (
                        ?, ?, ?, ?, ?, ?,
                        ?, ?, ?, ?, ?,
                        'PENDING',
                        'UPCOMING'
                    )

                `;


                db.run(

                    sql,

                    [
                        company.company_id,
                        internshipTitle,
                        role,
                        description,
                        location,
                        workMode,
                        startDate,
                        endDate,
                        eligibilityCriteria,
                        requiredSkills,
                        internshipType
                    ],

                    function (err) {

                        if (err) {

                            console.error(
                                "Internship creation failed:",
                                err.message
                            );

                            return res.status(500).json({

                                message:
                                    "Failed to post internship."

                            });

                        }


                        console.log(
                            "Internship posted successfully."
                        );


                        return res.status(201).json({

                            message:
                                "Internship posted successfully! It is now waiting for verification.",

                            internshipId:
                                this.lastID

                        });

                    }

                );

            }

        );

    }
);
// ==========================================
// TNP DASHBOARD STATISTICS
// ==========================================

router.get("/tnp/stats", (req, res) => {

    const stats = {};

    // ==========================================
    // TOTAL COMPANIES
    // ==========================================

    db.get(
        `SELECT COUNT(*) AS count FROM companies`,
        [],
        (err, totalCompanies) => {

            if (err) {
                console.error(
                    "Total companies count failed:",
                    err.message
                );

                return res.status(500).json({
                    message: "Failed to load company statistics."
                });
            }

            stats.totalCompanies =
                totalCompanies.count;


            // ==========================================
            // PENDING COMPANIES
            // ==========================================

            db.get(
                `
                SELECT COUNT(*) AS count
                FROM companies
                WHERE verification_status = 'PENDING'
                `,
                [],
                (err, pendingCompanies) => {

                    if (err) {
                        console.error(
                            "Pending companies count failed:",
                            err.message
                        );

                        return res.status(500).json({
                            message:
                                "Failed to load company statistics."
                        });
                    }

                    stats.pendingCompanies =
                        pendingCompanies.count;


                    // ==========================================
                    // TOTAL INTERNSHIPS
                    // ==========================================

                    db.get(
                        `
                        SELECT COUNT(*) AS count
                        FROM internships
                        `,
                        [],
                        (err, totalInternships) => {

                            if (err) {
                                console.error(
                                    "Total internships count failed:",
                                    err.message
                                );

                                return res.status(500).json({
                                    message:
                                        "Failed to load internship statistics."
                                });
                            }

                            stats.totalInternships =
                                totalInternships.count;


                            // ==========================================
                            // PENDING INTERNSHIPS
                            // ==========================================

                            db.get(
                                `
                                SELECT COUNT(*) AS count
                                FROM internships
                                WHERE verification_status = 'PENDING'
                                `,
                                [],
                                (err, pendingInternships) => {

                                    if (err) {
                                        console.error(
                                            "Pending internships count failed:",
                                            err.message
                                        );

                                        return res.status(500).json({
                                            message:
                                                "Failed to load internship statistics."
                                        });
                                    }


                                    stats.pendingInternships =
                                        pendingInternships.count;

                                    db.get(
                                        `SELECT COUNT(*) AS count FROM self_found_internships WHERE verification_status = 'PENDING'`,
                                        [],
                                        (err, pendingSelfFound) => {
                                            if (err) {
                                                console.error("Pending Self Found count failed:", err.message);
                                                return res.status(500).json({ message: "Failed to load Self Found statistics." });
                                            }

                                            stats.pendingSelfFound = pendingSelfFound.count;

                                            return res.status(200).json(stats);
                                        }
                                    );

                                }
                            );

                        }
                    );

                }
            );

        }
    );

});
// ==========================================
// VERIFY COMPANY PROFILE
// ==========================================

router.put("/company-profile/:userId/verify", (req, res) => {

    const userId = req.params.userId;

    const sql = `
        UPDATE companies
        SET verification_status = 'COMPANY_VERIFIED'
        WHERE user_id = ?
    `;

    db.run(
        sql,
        [userId],
        function (err) {

            if (err) {

                console.error(
                    "Company verification failed:",
                    err.message
                );

                return res.status(500).json({
                    message: "Failed to verify company."
                });
            }

            if (this.changes === 0) {

                return res.status(404).json({
                    message: "Company profile not found."
                });
            }

            console.log(
                "Company verified successfully."
            );

            return res.status(200).json({
                message:
                    "Company verified successfully!"
            });

        }
    );

});
// ==========================================
// TNP - GET COMPANIES FOR VERIFICATION
// ==========================================

router.get("/tnp/companies", (req, res) => {

    const sql = `
        SELECT
            company_id,
            user_id,
            company_name,
            company_email,
            official_email_domain,
            website,
            industry,
            address,
            contact_person,
            contact_mobile,
            verification_status,
            created_at
        FROM companies
        ORDER BY created_at DESC
    `;

    db.all(
        sql,
        [],
        (err, companies) => {

            if (err) {

                console.error(
                    "Company verification fetch failed:",
                    err.message
                );

                return res.status(500).json({
                    message:
                        "Failed to fetch companies."
                });

            }

            return res.status(200).json({
                companies: companies
            });

        }
    );

});


// ==========================================
// TNP - VERIFY COMPANY
// ==========================================

router.put(
    "/tnp/company/:companyId/verify",
    (req, res) => {

        const companyId =
            req.params.companyId;


        // ==========================================
        // CHECK COMPANY EXISTS
        // ==========================================

        db.get(
            `
            SELECT
                company_id,
                verification_status
            FROM companies
            WHERE company_id = ?
            `,
            [companyId],

            (err, company) => {

                if (err) {

                    console.error(
                        "Company lookup failed:",
                        err.message
                    );

                    return res.status(500).json({
                        message:
                            "Database error."
                    });

                }


                if (!company) {

                    return res.status(404).json({
                        message:
                            "Company not found."
                    });

                }


                // ==========================================
                // CHECK ALREADY VERIFIED
                // ==========================================

                if (
                    company.verification_status ===
                    "COMPANY_VERIFIED"
                ) {

                    return res.status(400).json({
                        message:
                            "Company is already verified."
                    });

                }


                // ==========================================
                // UPDATE STATUS
                // ==========================================

                db.run(
                    `
                    UPDATE companies
                    SET verification_status = 'COMPANY_VERIFIED'
                    WHERE company_id = ?
                    `,
                    [companyId],

                    function (err) {

                        if (err) {

                            console.error(
                                "Company verification failed:",
                                err.message
                            );

                            return res.status(500).json({
                                message:
                                    "Failed to verify company."
                            });

                        }


                        console.log(
                            "Company verified successfully."
                        );


                        return res.status(200).json({

                            message:
                                "Company verified successfully!"

                        });

                    }
                );

            }
        );

    }
);
// ==========================================
// TNP - GET PENDING INTERNSHIPS
// ==========================================

router.get("/tnp/internships", (req, res) => {

    const sql = `
        SELECT
            i.internship_id,
            i.internship_title AS title,
            i.role,
            i.description,
            i.location,
            i.work_mode,
            i.start_date,
            i.end_date,
            i.eligibility_criteria,
            i.required_skills AS skills_required,
            i.internship_type,
            i.verification_status,
            i.internship_status,
            c.company_name
        FROM internships i

        INNER JOIN companies c
            ON i.company_id = c.company_id

        WHERE
            i.verification_status = 'PENDING'

        AND
            c.verification_status IN (
                'COMPANY_VERIFIED',
                'TNP_VERIFIED'
            )

        ORDER BY i.created_at DESC
    `;


    db.all(
        sql,
        [],
        (err, internships) => {

            if (err) {

                console.error(
                    "TNP internship fetch failed:",
                    err.message
                );

                return res.status(500).json({
                    message:
                        "Failed to fetch pending internships."
                });

            }


            return res.status(200).json({
                internships: internships
            });

        }
    );

});


// ==========================================
// TNP - VERIFY INTERNSHIP
// ==========================================

router.put(
    "/tnp/internships/:internshipId/verify",
    (req, res) => {

        const internshipId =
            req.params.internshipId;

        const { userId } =
            req.body;


        // Check TNP user

        db.get(
            `
            SELECT user_id, role
            FROM users
            WHERE user_id = ?
            `,
            [userId],

            (err, user) => {

                if (err) {

                    console.error(
                        "TNP user lookup failed:",
                        err.message
                    );

                    return res.status(500).json({
                        message:
                            "Database error."
                    });

                }


                if (!user || user.role !== "tnp") {

                    return res.status(403).json({
                        message:
                            "Only TNP users can verify internships."
                    });

                }


                // Check internship

                db.get(
                    `
                    SELECT
                        internship_id,
                        verification_status
                    FROM internships
                    WHERE internship_id = ?
                    `,
                    [internshipId],

                    (err, internship) => {

                        if (err) {

                            console.error(
                                "Internship lookup failed:",
                                err.message
                            );

                            return res.status(500).json({
                                message:
                                    "Database error."
                            });

                        }


                        if (!internship) {

                            return res.status(404).json({
                                message:
                                    "Internship not found."
                            });

                        }


                        if (
                            internship.verification_status !==
                            "PENDING"
                        ) {

                            return res.status(409).json({
                                message:
                                    "This internship has already been reviewed."
                            });

                        }


                        // Verify internship

                        db.run(
                            `
                            UPDATE internships
                            SET verification_status =
                                'TNP_VERIFIED'
                            WHERE internship_id = ?
                            `,
                            [internshipId],

                            function (err) {

                                if (err) {

                                    console.error(
                                        "Internship verification failed:",
                                        err.message
                                    );

                                    return res.status(500).json({
                                        message:
                                            "Failed to verify internship."
                                    });

                                }


                                return res.status(200).json({

                                    message:
                                        "Internship verified successfully!"

                                });

                            }
                        );

                    }
                );

            }
        );

    }
);


// ==========================================
// TNP - REJECT INTERNSHIP
// ==========================================

router.put(
    "/tnp/internships/:internshipId/reject",
    (req, res) => {

        const internshipId =
            req.params.internshipId;

        const { userId } =
            req.body;


        // Check TNP user

        db.get(
            `
            SELECT user_id, role
            FROM users
            WHERE user_id = ?
            `,
            [userId],

            (err, user) => {

                if (err) {

                    console.error(
                        "TNP user lookup failed:",
                        err.message
                    );

                    return res.status(500).json({
                        message:
                            "Database error."
                    });

                }


                if (!user || user.role !== "tnp") {

                    return res.status(403).json({
                        message:
                            "Only TNP users can reject internships."
                    });

                }


                // Check internship

                db.get(
                    `
                    SELECT
                        internship_id,
                        verification_status
                    FROM internships
                    WHERE internship_id = ?
                    `,
                    [internshipId],

                    (err, internship) => {

                        if (err) {

                            console.error(
                                "Internship lookup failed:",
                                err.message
                            );

                            return res.status(500).json({
                                message:
                                    "Database error."
                            });

                        }


                        if (!internship) {

                            return res.status(404).json({
                                message:
                                    "Internship not found."
                            });

                        }


                        if (
                            internship.verification_status !==
                            "PENDING"
                        ) {

                            return res.status(409).json({
                                message:
                                    "This internship has already been reviewed."
                            });

                        }


                        // Reject internship

                        db.run(
                            `
                            UPDATE internships
                            SET verification_status =
                                'REJECTED'
                            WHERE internship_id = ?
                            `,
                            [internshipId],

                            function (err) {

                                if (err) {

                                    console.error(
                                        "Internship rejection failed:",
                                        err.message
                                    );

                                    return res.status(500).json({
                                        message:
                                            "Failed to reject internship."
                                    });

                                }


                                return res.status(200).json({

                                    message:
                                        "Internship rejected successfully!"

                                });

                            }
                        );

                    }
                );

            }
        );

    }
);
// ==========================================
// APPLY FOR INTERNSHIP
// ==========================================

router.post("/internship-applications", (req, res) => {

    const {
        internshipId,
        userId
    } = req.body;


    // ==========================================
    // REQUIRED DATA
    // ==========================================

    if (!internshipId || !userId) {

        return res.status(400).json({
            message: "Internship ID and User ID are required."
        });

    }


    // ==========================================
    // FIND STUDENT PROFILE
    // ==========================================

    db.get(
        `
        SELECT
            student_id,
            user_id,
            preferred_location,
            work_mode_preference
        FROM student_profiles
        WHERE user_id = ?
        `,
        [userId],

        (err, student) => {

            if (err) {

                console.error(
                    "Student lookup failed:",
                    err.message
                );

                return res.status(500).json({
                    message: "Database error."
                });

            }


            if (!student) {

                return res.status(404).json({
                    message:
                        "Student profile not found. Please complete your profile first."
                });

            }


            // ==========================================
            // FIND INTERNSHIP
            // ==========================================

            db.get(
                `
                SELECT
                    internship_id,
                    location,
                    work_mode,
                    verification_status,
                    internship_status
                FROM internships
                WHERE internship_id = ?
                `,
                [internshipId],

                (err, internship) => {

                    if (err) {

                        console.error(
                            "Internship lookup failed:",
                            err.message
                        );

                        return res.status(500).json({
                            message: "Database error."
                        });

                    }


                    if (!internship) {

                        return res.status(404).json({
                            message:
                                "Internship not found."
                        });

                    }


                    // ==========================================
                    // CHECK INTERNSHIP STATUS
                    // ==========================================

                    if (
                        ![
                            "COMPANY_VERIFIED",
                            "TNP_VERIFIED"
                        ].includes(
                            internship.verification_status
                        )
                    ) {

                        return res.status(403).json({
                            message:
                                "This internship is not verified yet."
                        });

                    }


                    if (
                        ![
                            "UPCOMING",
                            "ONGOING"
                        ].includes(
                            internship.internship_status
                        )
                    ) {

                        return res.status(403).json({
                            message:
                                "This internship is not currently available."
                        });

                    }


                    // ==========================================
                    // CHECK LOCATION MATCH
                    // ==========================================

                    let locationMatch = "MISMATCH";

                    if (
                        student.preferred_location &&
                        internship.location &&
                        student.preferred_location
                            .toLowerCase()
                            .includes(
                                internship.location.toLowerCase()
                            )
                    ) {

                        locationMatch = "MATCH";

                    }


                    // ==========================================
                    // CHECK WORK MODE MATCH
                    // ==========================================

                    let workModeMatch = "MISMATCH";

                    if (
                        student.work_mode_preference === "ANY" ||
                        student.work_mode_preference ===
                        internship.work_mode
                    ) {

                        workModeMatch = "MATCH";

                    }


                    // ==========================================
                    // INSERT APPLICATION
                    // ==========================================

                    const sql = `
                        INSERT INTO internship_applications
                        (
                            internship_id,
                            student_id,
                            application_status,
                            location_match,
                            work_mode_match,
                            student_accepted_mismatch
                        )
                        VALUES
                        (?, ?, 'APPLIED', ?, ?, 0)
                    `;


                    db.run(
                        sql,

                        [
                            internshipId,
                            student.student_id,
                            locationMatch,
                            workModeMatch
                        ],

                        function (err) {

                            if (err) {

                                console.error(
                                    "Application insert failed:",
                                    err.message
                                );


                                // Duplicate application
                                if (
                                    err.message.includes(
                                        "UNIQUE constraint failed"
                                    )
                                ) {

                                    return res.status(409).json({
                                        message:
                                            "You have already applied for this internship."
                                    });

                                }


                                return res.status(500).json({
                                    message:
                                        "Failed to submit internship application."
                                });

                            }


                            console.log(
                                "Internship application submitted:",
                                this.lastID
                            );


                            return res.status(201).json({

                                message:
                                    "Application submitted successfully!",

                                applicationId:
                                    this.lastID,

                                locationMatch:
                                    locationMatch,

                                workModeMatch:
                                    workModeMatch

                            });

                        }
                    );

                }
            );

        }
    );

});
// ==========================================
// STUDENT - GET MY APPLICATIONS
// ==========================================

router.get(
    "/internship-applications/:userId",
    (req, res) => {

        const userId = req.params.userId;


        // ==========================================
        // FIND STUDENT
        // ==========================================

        db.get(
            `
            SELECT student_id
            FROM student_profiles
            WHERE user_id = ?
            `,
            [userId],

            (err, student) => {

                if (err) {

                    console.error(
                        "Student lookup failed:",
                        err.message
                    );

                    return res.status(500).json({
                        message:
                            "Database error."
                    });

                }


                if (!student) {

                    return res.status(404).json({
                        message:
                            "Student profile not found."
                    });

                }


                // ==========================================
                // GET APPLICATIONS
                // ==========================================

                const sql = `
                    SELECT

                        a.application_id,

                        a.internship_id,

                        a.applied_at,

                        a.application_status,

                        a.location_match,

                        a.work_mode_match,

                        a.student_accepted_mismatch,

                        i.internship_title,

                        i.role,

                        i.location,

                        i.work_mode,

                        i.start_date,

                        i.end_date,

                        c.company_name

                    FROM internship_applications a

                    INNER JOIN internships i
                        ON a.internship_id =
                           i.internship_id

                    INNER JOIN companies c
                        ON i.company_id =
                           c.company_id

                    WHERE a.student_id = ?

                    ORDER BY
                        a.applied_at DESC
                `;


                db.all(
                    sql,
                    [student.student_id],

                    (err, applications) => {

                        if (err) {

                            console.error(
                                "Applications fetch failed:",
                                err.message
                            );

                            return res.status(500).json({
                                message:
                                    "Failed to fetch applications."
                            });

                        }


                        return res.status(200).json({
                            applications:
                                applications
                        });

                    }
                );

            }
        );

    }
);
// ==========================================
// COMPANY - GET APPLIED STUDENTS
// ==========================================

router.get("/company/applications/:userId", (req, res) => {

    const userId = req.params.userId;

    const sql = `
        SELECT
            ia.application_id,
            ia.application_status,
            ia.applied_at,
            ia.location_match,
            ia.work_mode_match,

            i.internship_id,
            i.internship_title,
            i.role,
            i.location,
            i.work_mode,

            sp.student_id,
            sp.user_id,
            sp.enrollment_no,
            sp.full_name,
            sp.mobile,
            sp.city,
            sp.department,
            sp.year,
            sp.semester,
            sp.cgpa,
            sp.skills,
            sp.soft_skills,
            sp.preferred_domain,
            sp.preferred_job_role,
            sp.preferred_location,
            sp.resume_path

        FROM internship_applications ia

        INNER JOIN internships i
            ON ia.internship_id = i.internship_id

        INNER JOIN companies c
            ON i.company_id = c.company_id

        INNER JOIN student_profiles sp
            ON ia.student_id = sp.student_id

        WHERE c.user_id = ?

        ORDER BY ia.applied_at DESC
    `;

    db.all(
        sql,
        [userId],
        (err, applications) => {

            if (err) {

                console.error(
                    "Company applications fetch failed:",
                    err.message
                );

                return res.status(500).json({
                    message:
                        "Failed to fetch student applications."
                });
            }

            return res.status(200).json({
                applications: applications
            });

        }
    );

});


// ==========================================
// COMPANY - UPDATE APPLICATION STATUS
// ==========================================

router.put(
    "/company/application/:applicationId/status",
    (req, res) => {

        const applicationId =
            req.params.applicationId;

        const {
            userId,
            status
        } = req.body;


        // ==========================================
        // VALIDATE INPUT
        // ==========================================

        if (!userId || !status) {

            return res.status(400).json({
                message:
                    "User ID and application status are required."
            });

        }


        // ==========================================
        // VALID STATUS
        // ==========================================

        const validStatuses = [
            "APPLIED",
            "SHORTLISTED",
            "INTERVIEW",
            "SELECTED",
            "REJECTED",
            "WITHDRAWN"
        ];


        if (!validStatuses.includes(status)) {

            return res.status(400).json({
                message:
                    "Invalid application status."
            });

        }


        // ==========================================
        // FIND COMPANY
        // ==========================================

        db.get(
            `
            SELECT company_id
            FROM companies
            WHERE user_id = ?
            `,
            [userId],

            (err, company) => {

                if (err) {

                    console.error(
                        "Company lookup failed:",
                        err.message
                    );

                    return res.status(500).json({
                        message:
                            "Database error."
                    });

                }


                if (!company) {

                    return res.status(404).json({
                        message:
                            "Company profile not found."
                    });

                }


                // ==========================================
                // CHECK APPLICATION BELONGS TO COMPANY
                // ==========================================

                db.get(
                    `
                    SELECT
                        ia.application_id
                    FROM internship_applications ia

                    INNER JOIN internships i
                        ON ia.internship_id =
                           i.internship_id

                    WHERE
                        ia.application_id = ?
                    AND
                        i.company_id = ?
                    `,

                    [
                        applicationId,
                        company.company_id
                    ],

                    (err, application) => {

                        if (err) {

                            console.error(
                                "Application lookup failed:",
                                err.message
                            );

                            return res.status(500).json({
                                message:
                                    "Database error."
                            });

                        }


                        if (!application) {

                            return res.status(404).json({
                                message:
                                    "Application not found."
                            });

                        }


                        // ==========================================
                        // UPDATE STATUS
                        // ==========================================

                        db.run(
                            `
                            UPDATE internship_applications

                            SET application_status = ?

                            WHERE application_id = ?
                            `,

                            [
                                status,
                                applicationId
                            ],

                            function (err) {

                                if (err) {

                                    console.error(
                                        "Application status update failed:",
                                        err.message
                                    );

                                    return res.status(500).json({
                                        message:
                                            "Failed to update application status."
                                    });

                                }


                                return res.status(200).json({

                                    message:
                                        "Application status updated successfully.",

                                    status:
                                        status

                                });

                            }
                        );

                    }
                );

            }
        );

    }
);
// ==========================================
// COMPANY - GET MY INTERNSHIPS
// ==========================================

router.get(
    "/company/internships/:userId",
    (req, res) => {

        const userId =
            req.params.userId;


        // ==========================================
        // FIND COMPANY
        // ==========================================

        db.get(
            `
            SELECT
                company_id,
                company_name
            FROM companies
            WHERE user_id = ?
            `,
            [userId],

            (err, company) => {

                if (err) {

                    console.error(
                        "Company lookup failed:",
                        err.message
                    );

                    return res.status(500).json({
                        message:
                            "Database error."
                    });
                }


                if (!company) {

                    return res.status(404).json({
                        message:
                            "Company profile not found."
                    });
                }


                // ==========================================
                // GET COMPANY INTERNSHIPS
                // ==========================================

                const sql = `
                    SELECT
                        i.internship_id,
                        i.internship_title AS title,
                        i.role,
                        i.description,
                        i.location,
                        i.work_mode,
                        i.start_date,
                        i.end_date,
                        i.eligibility_criteria,
                        i.required_skills AS skills_required,
                        i.internship_type,
                        i.verification_status,
                        i.internship_status,
                        i.created_at
                    FROM internships i
                    WHERE i.company_id = ?
                    ORDER BY i.created_at DESC
                `;


                db.all(
                    sql,
                    [company.company_id],

                    (err, internships) => {

                        if (err) {

                            console.error(
                                "Company internships fetch failed:",
                                err.message
                            );

                            return res.status(500).json({
                                message:
                                    "Failed to fetch company internships."
                            });
                        }


                        return res.status(200).json({

                            companyName:
                                company.company_name,

                            internships:
                                internships

                        });

                    }
                );

            }
        );

    }
);
// ==========================================
// STUDENT - GET INTERNSHIP PROGRESS
// ==========================================

router.get("/student/progress/:userId", (req, res) => {

    const userId = req.params.userId;

    const studentSql = `
        SELECT student_id, full_name
        FROM student_profiles
        WHERE user_id = ?
    `;

    db.get(studentSql, [userId], (err, student) => {

        if (err) {
            console.error("Student lookup failed:", err.message);

            return res.status(500).json({
                message: "Database error."
            });
        }

        if (!student) {
            return res.status(404).json({
                message: "Student profile not found."
            });
        }


        // ==========================================
        // GET INTERNSHIP DATA
        // ==========================================

        const internshipSql = `
            SELECT
                i.internship_id,
                i.internship_title,
                i.role,
                i.start_date,
                i.end_date,
                i.internship_status,
                c.company_name

            FROM internship_applications ia

            INNER JOIN internships i
                ON ia.internship_id = i.internship_id

            INNER JOIN companies c
                ON i.company_id = c.company_id

            WHERE
                ia.student_id = ?
                AND ia.application_status = 'SELECTED'

            ORDER BY ia.applied_at DESC
        `;


        db.all(
            internshipSql,
            [student.student_id],
            (err, internships) => {

                if (err) {
                    console.error(
                        "Internship progress fetch failed:",
                        err.message
                    );

                    return res.status(500).json({
                        message: "Failed to fetch internship progress."
                    });
                }


                if (internships.length === 0) {

                    return res.status(200).json({
                        studentName: student.full_name,
                        internships: []
                    });

                }


                // ==========================================
                // GET TASKS + ATTENDANCE + FEEDBACK
                // ==========================================

                const result = [];

                let completed = 0;


                function processInternship(index) {

                    if (index >= internships.length) {

                        return res.status(200).json({
                            studentName: student.full_name,
                            internships: result
                        });

                    }


                    const internship =
                        internships[index];


                    // -------------------------------
                    // TASKS
                    // -------------------------------

                    const taskSql = `
                        SELECT
                            task_id,
                            title,
                            description,
                            submission_path,
                            task_status,
                            company_feedback,
                            submitted_at
                        FROM internship_tasks
                        WHERE
                            internship_id = ?
                            AND student_id = ?
                        ORDER BY task_id DESC
                    `;


                    db.all(
                        taskSql,
                        [
                            internship.internship_id,
                            student.student_id
                        ],
                        (err, tasks) => {

                            if (err) {
                                console.error(
                                    "Tasks fetch failed:",
                                    err.message
                                );

                                return res.status(500).json({
                                    message: "Failed to fetch tasks."
                                });
                            }


                            // -------------------------------
                            // ATTENDANCE
                            // -------------------------------

                            const attendanceSql = `
                                SELECT
                                    status,
                                    COUNT(*) AS count
                                FROM attendance
                                WHERE
                                    internship_id = ?
                                    AND student_id = ?
                                GROUP BY status
                            `;


                            db.all(
                                attendanceSql,
                                [
                                    internship.internship_id,
                                    student.student_id
                                ],
                                (err, attendance) => {

                                    if (err) {
                                        console.error(
                                            "Attendance fetch failed:",
                                            err.message
                                        );

                                        return res.status(500).json({
                                            message:
                                                "Failed to fetch attendance."
                                        });
                                    }


                                    // -------------------------------
                                    // FEEDBACK
                                    // -------------------------------

                                    const feedbackSql = `
                                        SELECT
                                            rating,
                                            comments,
                                            giver_role,
                                            created_at
                                        FROM feedback
                                        WHERE
                                            internship_id = ?
                                            AND student_id = ?
                                        ORDER BY created_at DESC
                                    `;


                                    db.all(
                                        feedbackSql,
                                        [
                                            internship.internship_id,
                                            student.student_id
                                        ],
                                        (err, feedback) => {

                                            if (err) {
                                                console.error(
                                                    "Feedback fetch failed:",
                                                    err.message
                                                );

                                                return res.status(500).json({
                                                    message:
                                                        "Failed to fetch feedback."
                                                });
                                            }


                                            // -------------------------------
                                            // TASK PROGRESS
                                            // -------------------------------

                                            const totalTasks =
                                                tasks.length;

                                            const approvedTasks =
                                                tasks.filter(
                                                    task =>
                                                        task.task_status ===
                                                        "APPROVED"
                                                ).length;


                                            let taskProgress = 0;


                                            if (totalTasks > 0) {

                                                taskProgress =
                                                    Math.round(
                                                        (
                                                            approvedTasks /
                                                            totalTasks
                                                        ) * 100
                                                    );

                                            }


                                            // -------------------------------
                                            // ATTENDANCE
                                            // -------------------------------

                                            let present = 0;
                                            let absent = 0;
                                            let leave = 0;


                                            attendance.forEach(row => {

                                                if (
                                                    row.status ===
                                                    "PRESENT"
                                                ) {
                                                    present =
                                                        row.count;
                                                }

                                                if (
                                                    row.status ===
                                                    "ABSENT"
                                                ) {
                                                    absent =
                                                        row.count;
                                                }

                                                if (
                                                    row.status ===
                                                    "LEAVE"
                                                ) {
                                                    leave =
                                                        row.count;
                                                }

                                            });


                                            const totalAttendance =
                                                present +
                                                absent +
                                                leave;


                                            let attendancePercentage = 0;


                                            if (
                                                totalAttendance > 0
                                            ) {

                                                attendancePercentage =
                                                    Math.round(
                                                        (
                                                            present /
                                                            totalAttendance
                                                        ) * 100
                                                    );

                                            }


                                            result.push({

                                                ...internship,

                                                tasks: tasks,

                                                taskProgress:
                                                    taskProgress,

                                                attendance: {

                                                    present:
                                                        present,

                                                    absent:
                                                        absent,

                                                    leave:
                                                        leave,

                                                    total:
                                                        totalAttendance,

                                                    percentage:
                                                        attendancePercentage
                                                },

                                                feedback:
                                                    feedback

                                            });


                                            processInternship(
                                                index + 1
                                            );

                                        }
                                    );

                                }
                            );

                        }
                    );

                }


                processInternship(0);

            }
        );

    });

});
// ==========================================
// STUDENT - GET CERTIFICATES
// ==========================================

router.get("/student/certificates/:userId", (req, res) => {

    const userId = req.params.userId;


    const sql = `
        SELECT

            ce.certificate_id,
            ce.certificate_number,
            ce.issue_date,
            ce.certificate_path,
            ce.qr_token,
            ce.verification_status,

            i.internship_id,
            i.internship_title,
            i.role,
            i.start_date,
            i.end_date,

            c.company_name

        FROM certificates ce

        INNER JOIN internships i
            ON ce.internship_id = i.internship_id

        INNER JOIN companies c
            ON ce.company_id = c.company_id

        INNER JOIN student_profiles sp
            ON ce.student_id = sp.student_id

        WHERE sp.user_id = ?

        ORDER BY ce.issue_date DESC
    `;


    db.all(
        sql,
        [userId],
        (err, certificates) => {

            if (err) {

                console.error(
                    "Certificates fetch failed:",
                    err.message
                );

                return res.status(500).json({
                    message:
                        "Failed to fetch certificates."
                });

            }


            return res.status(200).json({

                certificates:
                    certificates

            });

        }
    );

});

// ==========================================
// STUDENT - DASHBOARD STATISTICS
// ==========================================
router.get("/student/stats/:userId", (req, res) => {
    const userId = req.params.userId;
    const sql = `
        SELECT
            (SELECT COUNT(*) FROM internship_applications ia JOIN student_profiles sp ON ia.student_id=sp.student_id WHERE sp.user_id=?) AS applications,
            (SELECT COUNT(*) FROM internship_applications ia JOIN student_profiles sp ON ia.student_id=sp.student_id WHERE sp.user_id=? AND ia.application_status='SELECTED') AS selected,
            (SELECT COUNT(*) FROM internship_applications ia JOIN student_profiles sp ON ia.student_id=sp.student_id JOIN internships i ON ia.internship_id=i.internship_id WHERE sp.user_id=? AND ia.application_status='SELECTED' AND i.internship_status IN ('UPCOMING','ONGOING','COMPLETED')) AS internships,
            (SELECT COUNT(*) FROM certificates ce JOIN student_profiles sp ON ce.student_id=sp.student_id WHERE sp.user_id=?) AS certificates
    `;
    db.get(sql, [userId, userId, userId, userId], (err, stats) => {
        if (err) return res.status(500).json({ message: "Failed to load student statistics." });
        res.json(stats);
    });
});

// ==========================================
// COMPANY - DASHBOARD STATISTICS
// ==========================================
router.get("/company/stats/:userId", (req, res) => {
    const userId = req.params.userId;
    db.get(`SELECT company_id FROM companies WHERE user_id=?`, [userId], (err, company) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!company) return res.status(404).json({ message: "Company profile not found." });
        const sql = `
            SELECT
                (SELECT COUNT(*) FROM internships WHERE company_id=?) AS internships,
                (SELECT COUNT(*) FROM internship_applications ia JOIN internships i ON ia.internship_id=i.internship_id WHERE i.company_id=?) AS applications,
                (SELECT COUNT(*) FROM internship_applications ia JOIN internships i ON ia.internship_id=i.internship_id WHERE i.company_id=? AND ia.application_status='SELECTED') AS selected,
                (SELECT COUNT(*) FROM internships WHERE company_id=? AND verification_status='PENDING') AS pending
        `;
        db.get(sql, [company.company_id, company.company_id, company.company_id, company.company_id], (e, stats) => {
            if (e) return res.status(500).json({ message: "Failed to load company statistics." });
            res.json(stats);
        });
    });
});

// ==========================================
// TNP - SELF FOUND INTERNSHIPS FOR VERIFICATION
// ==========================================
router.get("/tnp/self-found-internships", (req, res) => {
    const sql = `
        SELECT sf.*, sp.full_name AS student_name, sp.enrollment_no
        FROM self_found_internships sf
        INNER JOIN student_profiles sp ON sf.student_id=sp.student_id
        WHERE sf.verification_status='PENDING'
        ORDER BY sf.created_at DESC
    `;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ message: "Failed to fetch Self Found Internships." });
        res.json({ internships: rows });
    });
});

router.put("/tnp/self-found-internships/:id/verify", (req, res) => {

    const id = req.params.id;
    const userId = req.body.userId;

    // Check TNP user
    db.get(
        `SELECT role FROM users WHERE user_id = ?`,
        [userId],
        (err, user) => {

            if (err) {
                return res.status(500).json({
                    message: "Database error."
                });
            }

            if (!user || user.role !== "tnp") {
                return res.status(403).json({
                    message:
                        "Only TNP users can verify Self Found Internships."
                });
            }

            // Get self-found internship
            db.get(
                `
                SELECT
                    self_found_internship_id,
                    student_id,
                    start_date,
                    end_date,
                    verification_status
                FROM self_found_internships
                WHERE self_found_internship_id = ?
                `,
                [id],
                (err, internship) => {

                    if (err) {
                        return res.status(500).json({
                            message: "Database error."
                        });
                    }

                    if (!internship) {
                        return res.status(404).json({
                            message:
                                "Self Found Internship not found."
                        });
                    }

                    if (internship.verification_status !== "PENDING") {
                        return res.status(409).json({
                            message:
                                "This internship has already been reviewed."
                        });
                    }


                    // Verify Self Found Internship
                    db.run(
                        `
                        UPDATE self_found_internships
                        SET
                            verification_status = 'VERIFIED',
                            verified_by = ?,
                            verified_at = CURRENT_TIMESTAMP
                        WHERE
                            self_found_internship_id = ?
                            AND verification_status = 'PENDING'
                        `,
                        [userId, id],
                        function (err) {

                            if (err) {
                                console.error(
                                    "Self Found verification failed:",
                                    err.message
                                );

                                return res.status(500).json({
                                    message:
                                        "Failed to verify Self Found Internship."
                                });
                            }

                            if (!this.changes) {
                                return res.status(404).json({
                                    message:
                                        "Self Found Internship not found or already reviewed."
                                });
                            }

                            // Update Student Internship Status
                            db.run(
                                `
    UPDATE student_profiles
    SET internship_status = 'SELF_FOUND'
    WHERE student_id = ?
    `,
                                [
                                    internship.student_id
                                ],
                                function (err) {

                                    if (err) {
                                        console.error(
                                            "Student internship status update failed:",
                                            err.message
                                        );

                                        return res.status(500).json({
                                            message:
                                                "Self Found verified, but student status update failed."
                                        });
                                    }

                                    return res.status(200).json({
                                        message:
                                            "Self Found Internship verified successfully!",
                                        internshipStatus: "SELF_FOUND"
                                    });

                                }
                            );

                        }
                    );

                }
            );

        }
    );

});

router.put("/tnp/self-found-internships/:id/reject", (req, res) => {
    const id = req.params.id;
    const userId = req.body.userId;
    const remarks = req.body.remarks || null;
    db.get(`SELECT role FROM users WHERE user_id=?`, [userId], (err, user) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!user || user.role !== "tnp") return res.status(403).json({ message: "Only TNP users can reject Self Found Internships." });
        db.run(`UPDATE self_found_internships SET verification_status='REJECTED', tnp_remarks=?, verified_by=?, verified_at=CURRENT_TIMESTAMP WHERE self_found_internship_id=? AND verification_status='PENDING'`, [remarks, userId, id], function (e) {
            if (e) return res.status(500).json({ message: "Failed to reject Self Found Internship." });
            if (!this.changes) return res.status(404).json({ message: "Self Found Internship not found or already reviewed." });
            res.json({ message: "Self Found Internship rejected successfully!" });
        });
    });
});

// ==========================================
// STUDENT - SELF FOUND STATUS
// ==========================================
router.get("/self-found-internship/:userId", (req, res) => {
    const sql = `SELECT sf.* FROM self_found_internships sf JOIN student_profiles sp ON sf.student_id=sp.student_id WHERE sp.user_id=? ORDER BY sf.created_at DESC LIMIT 1`;
    db.get(sql, [req.params.userId], (err, row) => {
        if (err) return res.status(500).json({ message: "Failed to fetch Self Found Internship." });
        if (!row) return res.status(404).json({ message: "Self Found Internship not found." });
        res.json(row);
    });
});

// ==========================================
// FACULTY PROFILE
// ==========================================
router.get("/faculty-profile/:userId", (req, res) => {
    db.get(`SELECT * FROM faculty WHERE user_id=?`, [req.params.userId], (err, row) => {
        if (err) return res.status(500).json({ message: "Failed to fetch faculty profile." });
        if (!row) return res.status(404).json({ message: "Faculty profile not found." });
        res.json(row);
    });
});
router.post("/faculty-profile", (req, res) => {
    const { userId, fullName, employeeId, department, mobile } = req.body;
    if (!userId || !fullName || !employeeId || !department || !mobile) return res.status(400).json({ message: "Please fill all required faculty fields." });
    db.run(`INSERT INTO faculty(user_id,full_name,employee_id,department,mobile) VALUES(?,?,?,?,?)`, [userId, fullName, employeeId, department, mobile], function (err) {
        if (err) return res.status(err.message.includes('UNIQUE') ? 409 : 500).json({ message: err.message.includes('UNIQUE') ? "Faculty profile already exists or employee ID is already used." : "Failed to create faculty profile." });
        res.status(201).json({ message: "Faculty profile saved successfully!", facultyId: this.lastID });
    });
});
router.put("/faculty-profile/:userId", (req, res) => {
    const { fullName, employeeId, department, mobile } = req.body;
    if (!fullName || !employeeId || !department || !mobile) return res.status(400).json({ message: "Please fill all required faculty fields." });
    db.run(`UPDATE faculty SET full_name=?,employee_id=?,department=?,mobile=? WHERE user_id=?`, [fullName, employeeId, department, mobile, req.params.userId], function (err) {
        if (err) return res.status(err.message.includes('UNIQUE') ? 409 : 500).json({ message: err.message.includes('UNIQUE') ? "Employee ID is already used." : "Failed to update faculty profile." });
        if (!this.changes) return res.status(404).json({ message: "Faculty profile not found." });
        res.json({ message: "Faculty profile updated successfully!" });
    });
});

// ==========================================
// FACULTY - SELECTED INTERNSHIPS
// ==========================================
router.get("/faculty/internships/:userId", (req, res) => {
    db.get(`SELECT faculty_id FROM faculty WHERE user_id=?`, [req.params.userId], (err, faculty) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!faculty) return res.status(404).json({ message: "Faculty profile not found." });
        const sql = `
            SELECT i.*, c.company_name,
                   sp.student_id, sp.full_name AS student_name, sp.enrollment_no,
                   ia.application_status
            FROM internship_applications ia
            JOIN internships i ON ia.internship_id=i.internship_id
            JOIN companies c ON i.company_id=c.company_id
            JOIN student_profiles sp ON ia.student_id=sp.student_id
            WHERE ia.application_status='SELECTED' AND (i.faculty_id=? OR i.faculty_id IS NULL)
            ORDER BY i.start_date ASC
        `;
        db.all(sql, [faculty.faculty_id], (e, rows) => { if (e) return res.status(500).json({ message: "Failed to fetch faculty internships." }); res.json({ internships: rows, facultyId: faculty.faculty_id }); });
    });
});

router.put("/faculty/internships/:internshipId/assign", (req, res) => {
    const { userId } = req.body;
    db.get(`SELECT faculty_id FROM faculty WHERE user_id=?`, [userId], (err, f) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!f) return res.status(404).json({ message: "Faculty profile not found." });
        db.run(`UPDATE internships SET faculty_id=? WHERE internship_id=?`, [f.faculty_id, req.params.internshipId], function (e) {
            if (e) return res.status(500).json({ message: "Failed to assign faculty." });
            if (!this.changes) return res.status(404).json({ message: "Internship not found." });
            res.json({ message: "Faculty assigned successfully!" });
        });
    });
});

// ==========================================
// FACULTY - MONITORING ONLY
// Attendance and tasks are managed by Company.
// ==========================================
router.post("/faculty/attendance", (req, res) => {
    return res.status(403).json({
        message: "Faculty monitoring only. Attendance is managed by Company."
    });
});

router.post("/faculty/tasks", (req, res) => {
    return res.status(403).json({
        message: "Faculty monitoring only. Tasks are assigned by Company."
    });
});

// ==========================================
// STUDENT - TASK SUBMISSION
// ==========================================
router.put("/student/tasks/:taskId/submit", upload.single("submission"), (req, res) => {
    const { userId } = req.body;
    db.get(`SELECT student_id FROM student_profiles WHERE user_id=?`, [userId], (err, student) => {
        if (err) return res.status(500).json({ message: "Database error." }); if (!student) return res.status(404).json({ message: "Student profile not found." });
        const pathName = req.file ? req.file.filename : null;
        db.run(`UPDATE internship_tasks SET submission_path=COALESCE(?,submission_path),task_status='SUBMITTED',submitted_at=CURRENT_TIMESTAMP WHERE task_id=? AND student_id=?`, [pathName, req.params.taskId, student.student_id], function (e) { if (e) return res.status(500).json({ message: "Failed to submit task." }); if (!this.changes) return res.status(404).json({ message: "Task not found." }); res.json({ message: "Task submitted successfully!" }); });
    });
});

// ==========================================
// COMPANY - REVIEW TASK
// ==========================================
router.put("/company/tasks/:taskId/review", (req, res) => {
    const { userId, status, feedback } = req.body;
    if (!userId || !status) return res.status(400).json({ message: "User ID and status are required." });
    db.get(`SELECT c.company_id FROM companies c WHERE c.user_id=?`, [userId], (err, c) => {
        if (err) return res.status(500).json({ message: "Database error." }); if (!c) return res.status(404).json({ message: "Company profile not found." });
        const sql = `UPDATE internship_tasks SET task_status=?,company_feedback=? WHERE task_id=? AND internship_id IN (SELECT internship_id FROM internships WHERE company_id=?)`;
        db.run(sql, [status, feedback || null, req.params.taskId, c.company_id], function (e) { if (e) return res.status(500).json({ message: "Failed to review task." }); if (!this.changes) return res.status(404).json({ message: "Task not found." }); res.json({ message: "Task review saved successfully!" }); });
    });
});

// ==========================================
// TNP - FEEDBACK
// Company uses /company/feedback. Faculty is monitoring-only.
// ==========================================
router.post("/feedback", (req, res) => {
    const { userId, internshipId, studentId, rating, comments } = req.body;
    if (!userId || !internshipId || !studentId || !rating || !comments) {
        return res.status(400).json({ message: "All feedback fields are required." });
    }

    db.get(`SELECT role FROM users WHERE user_id = ?`, [userId], (err, user) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!user || user.role !== "tnp") {
            return res.status(403).json({ message: "Only TNP can submit this feedback." });
        }

        db.run(
            `INSERT INTO feedback(internship_id,student_id,given_by,giver_role,rating,comments)
             VALUES(?,?,?,?,?,?)`,
            [internshipId, studentId, userId, "TNP", Number(rating), comments],
            function (e) {
                if (e) return res.status(500).json({ message: "Failed to save feedback." });
                res.status(201).json({
                    message: "Feedback saved successfully!",
                    feedbackId: this.lastID
                });
            }
        );
    });
});

// ==========================================
// INTERNSHIP COMPLETION
// ==========================================
router.post("/internship-completion", (req, res) => {
    const { userId, internshipId, studentId, completionDate, completionStatus, remarks } = req.body;

    if (!userId || !internshipId || !studentId || !completionDate || !completionStatus) {
        return res.status(400).json({ message: "All completion fields are required." });
    }

    if (!["PENDING", "COMPLETED", "NOT_COMPLETED"].includes(completionStatus)) {
        return res.status(400).json({ message: "Invalid completion status." });
    }

    db.get(`SELECT role FROM users WHERE user_id=?`, [userId], (err, u) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!u || !["faculty", "tnp", "company"].includes(u.role)) {
            return res.status(403).json({ message: "Only authorized internship staff can complete an internship." });
        }

        const saveCompletion = (remarksColumn, allowed = true) => {
            if (!allowed) {
                return res.status(403).json({ message: "You are not authorized for this internship." });
            }

            const sql = `
                INSERT INTO internship_completion
                    (internship_id, student_id, completion_date, completion_status, ${remarksColumn})
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(internship_id, student_id) DO UPDATE SET
                    completion_date = excluded.completion_date,
                    completion_status = excluded.completion_status,
                    ${remarksColumn} = excluded.${remarksColumn}
            `;

            db.run(
                sql,
                [internshipId, studentId, completionDate, completionStatus, remarks || null],
                function (saveErr) {
                    if (saveErr) {
                        console.error("Completion save error:", saveErr.message);
                        return res.status(500).json({ message: "Failed to save completion record." });
                    }
                    res.json({ message: "Internship completion saved successfully!" });
                }
            );
        };

        if (u.role === "company") {
            return getCompanyInternAccess(userId, internshipId, studentId, (accessErr, intern) => {
                if (accessErr) return res.status(500).json({ message: "Database error." });
                saveCompletion("company_remarks", !!intern);
            });
        }

        if (u.role === "faculty") {
            return db.get(
                `SELECT faculty_id FROM faculty WHERE user_id=?`,
                [userId],
                (facultyErr, faculty) => {
                    if (facultyErr) return res.status(500).json({ message: "Database error." });
                    if (!faculty) return res.status(403).json({ message: "Faculty account required." });
                    db.get(
                        `SELECT internship_id FROM internships WHERE internship_id=? AND faculty_id=?`,
                        [internshipId, faculty.faculty_id],
                        (accessErr, internship) => {
                            if (accessErr) return res.status(500).json({ message: "Database error." });
                            saveCompletion("faculty_remarks", !!internship);
                        }
                    );
                }
            );
        }

        // TNP may record completion after verification.
        saveCompletion("tnp_remarks", true);
    });
});

// ==========================================
// ISSUE CERTIFICATE
// ==========================================
const crypto = require("crypto");
const fs = require("fs");
router.post("/certificates/issue", (req, res) => {
    const { userId, internshipId, studentId } = req.body;
    if (!userId || !internshipId || !studentId) return res.status(400).json({ message: "User ID, internship ID and student ID are required." });
    db.get(`SELECT role FROM users WHERE user_id=?`, [userId], (err, u) => {
        if (err) return res.status(500).json({ message: "Database error." }); if (!u || !['faculty', 'tnp', 'company'].includes(u.role)) return res.status(403).json({ message: "Not authorized to issue certificates." });
        const sql = `SELECT i.internship_id,i.internship_title,i.role,i.start_date,i.end_date,c.company_id,c.company_name,sp.full_name,sp.enrollment_no FROM internships i JOIN companies c ON i.company_id=c.company_id JOIN student_profiles sp ON sp.student_id=? WHERE i.internship_id=?`;
        db.get(sql, [studentId, internshipId], (e, row) => {
            if (e) return res.status(500).json({ message: "Database error." }); if (!row) return res.status(404).json({ message: "Internship/student record not found." });
            db.get(`SELECT completion_status FROM internship_completion WHERE internship_id=? AND student_id=?`, [internshipId, studentId], (x, completion) => {
                if (x) return res.status(500).json({ message: "Database error." }); if (!completion || completion.completion_status !== 'COMPLETED') return res.status(400).json({ message: "Mark the internship as COMPLETED before issuing a certificate." });
                db.get(`SELECT certificate_id FROM certificates WHERE internship_id=?`, [internshipId], (y, existing) => {
                    if (y) return res.status(500).json({ message: "Database error." }); if (existing) return res.status(409).json({ message: "A certificate already exists for this internship." });
                    const certificateNumber = `GHR-INT-${Date.now()}`; const qrToken = crypto.randomBytes(18).toString('hex'); const hash = crypto.createHash('sha256').update(`${certificateNumber}|${studentId}|${internshipId}|${qrToken}`).digest('hex'); const filename = `certificate-${certificateNumber}.html`;
                    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${certificateNumber}</title><style>body{font-family:Arial,sans-serif;background:#f3f6fb;padding:40px}.certificate{max-width:850px;margin:auto;background:#fff;border:8px double #2864e8;padding:60px;text-align:center}.certificate h1{font-size:42px}.certificate h2{color:#2864e8}.meta{margin:25px 0;line-height:1.8}</style></head><body><div class="certificate"><h1>Certificate of Internship</h1><p>This certifies that</p><h2>${String(row.full_name).replace(/[&<>]/g, '')}</h2><p>Enrollment No: ${String(row.enrollment_no).replace(/[&<>]/g, '')}</p><p>has successfully completed</p><h2>${String(row.internship_title).replace(/[&<>]/g, '')}</h2><div class="meta">Role: ${String(row.role).replace(/[&<>]/g, '')}<br>Company: ${String(row.company_name).replace(/[&<>]/g, '')}<br>Duration: ${String(row.start_date)} to ${String(row.end_date)}<br>Issue Date: ${new Date().toISOString().slice(0, 10)}</div><p>Certificate No: ${certificateNumber}</p><p>Verification Token: ${qrToken}</p></div></body></html>`;
                    const uploadDir = path.join(__dirname, "../uploads"); fs.mkdirSync(uploadDir, { recursive: true }); fs.writeFileSync(path.join(uploadDir, filename), html);
                    db.run(`INSERT INTO certificates(internship_id,student_id,company_id,certificate_number,issue_date,certificate_path,qr_token,certificate_hash,verification_status) VALUES(?,?,?,?,?,?,?,?, 'VALID')`, [internshipId, studentId, row.company_id, certificateNumber, new Date().toISOString().slice(0, 10), filename, qrToken, hash], function (z) { if (z) return res.status(500).json({ message: "Failed to issue certificate." }); res.status(201).json({ message: "Certificate issued successfully!", certificateId: this.lastID, certificateNumber, qrToken }); });
                });
            });
        });
    });
});

router.get("/certificates/verify/:token", (req, res) => { db.get(`SELECT ce.certificate_number,ce.issue_date,ce.verification_status,i.internship_title,c.company_name,sp.full_name FROM certificates ce JOIN internships i ON ce.internship_id=i.internship_id JOIN companies c ON ce.company_id=c.company_id JOIN student_profiles sp ON ce.student_id=sp.student_id WHERE ce.qr_token=?`, [req.params.token], (err, row) => { if (err) return res.status(500).json({ message: "Verification failed." }); if (!row) return res.status(404).json({ message: "Certificate not found." }); res.json(row); }); });


// ==========================================
// TNP — GET ALL FACULTY MEMBERS
// Used to populate the faculty dropdown on the
// TNP Faculty Assignment page.
// ==========================================
router.get("/tnp/faculty", (req, res) => {
    const userId = req.query.userId;
    if (!userId) return res.status(400).json({ message: "userId query param required." });

    db.get(`SELECT role FROM users WHERE user_id = ?`, [userId], (err, user) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!user || user.role !== "tnp") return res.status(403).json({ message: "TNP access required." });

        db.all(
            `SELECT f.faculty_id, f.full_name, f.employee_id, f.department, f.mobile
             FROM faculty f
             ORDER BY f.full_name ASC`,
            [],
            (err2, rows) => {
                if (err2) return res.status(500).json({ message: "Failed to fetch faculty list." });
                res.json({ faculty: rows || [] });
            }
        );
    });
});

// ==========================================
// TNP — GET INTERNSHIPS ELIGIBLE FOR FACULTY ASSIGNMENT
// Returns a unified list of:
//   A. College/portal internships with verification_status = 'TNP_VERIFIED'
//      and faculty_id IS NULL (not yet assigned).
//   B. Self Found internships with verification_status = 'VERIFIED'
//      and faculty_id IS NULL (not yet assigned).
// Each item includes a `type` field: 'COLLEGE' or 'SELF_FOUND'
// ==========================================
router.get("/tnp/internships-for-faculty-assignment", (req, res) => {
    const userId = req.query.userId;
    if (!userId) return res.status(400).json({ message: "userId query param required." });

    db.get(`SELECT role FROM users WHERE user_id = ?`, [userId], (err, user) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!user || user.role !== "tnp") return res.status(403).json({ message: "TNP access required." });

        // College/portal internships: TNP_VERIFIED and no faculty assigned yet.
        // Join with internship_applications to get the selected student.
        const collegeSql = `
            SELECT
                i.internship_id          AS id,
                'COLLEGE'                AS type,
                i.internship_title       AS internship_title,
                i.role,
                i.location,
                i.work_mode,
                i.start_date,
                i.end_date,
                c.company_name,
                sp.full_name             AS student_name,
                sp.enrollment_no,
                sp.student_id
            FROM internships i
            INNER JOIN companies c ON i.company_id = c.company_id
            INNER JOIN internship_applications ia
                ON ia.internship_id = i.internship_id
                AND ia.application_status = 'SELECTED'
            INNER JOIN student_profiles sp ON ia.student_id = sp.student_id
            WHERE i.verification_status = 'TNP_VERIFIED'
              AND i.faculty_id IS NULL
            ORDER BY i.start_date ASC
        `;

        // Self Found internships: VERIFIED and no faculty assigned yet.
        const selfFoundSql = `
            SELECT
                sf.self_found_internship_id  AS id,
                'SELF_FOUND'                 AS type,
                sf.internship_title,
                sf.role,
                sf.location,
                sf.work_mode,
                sf.start_date,
                sf.end_date,
                sf.company_name,
                sp.full_name                 AS student_name,
                sp.enrollment_no,
                sp.student_id
            FROM self_found_internships sf
            INNER JOIN student_profiles sp ON sf.student_id = sp.student_id
            WHERE sf.verification_status = 'VERIFIED'
              AND sf.faculty_id IS NULL
            ORDER BY sf.start_date ASC
        `;

        db.all(collegeSql, [], (err2, collegeRows) => {
            if (err2) {
                console.error("College internship fetch failed:", err2.message);
                return res.status(500).json({ message: "Failed to fetch college internships." });
            }
            db.all(selfFoundSql, [], (err3, selfFoundRows) => {
                if (err3) {
                    console.error("Self Found internship fetch failed:", err3.message);
                    return res.status(500).json({ message: "Failed to fetch Self Found internships." });
                }
                const all = [...(collegeRows || []), ...(selfFoundRows || [])];
                res.json({ internships: all });
            });
        });
    });
});

// ==========================================
// TNP — ASSIGN FACULTY TO COLLEGE INTERNSHIP
// Updates internships.faculty_id.
// Security: TNP role, internship must be TNP_VERIFIED,
//           faculty must exist.
// ==========================================
router.put("/tnp/internships/:internshipId/assign-faculty", (req, res) => {
    const internshipId = req.params.internshipId;
    const { userId, facultyId } = req.body;

    if (!userId || !facultyId) {
        return res.status(400).json({ message: "userId and facultyId are required." });
    }

    // 1. Verify TNP user
    db.get(`SELECT role FROM users WHERE user_id = ?`, [userId], (err, user) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!user || user.role !== "tnp") return res.status(403).json({ message: "TNP access required." });

        // 2. Verify internship exists and is TNP_VERIFIED
        db.get(
            `SELECT internship_id, verification_status, faculty_id FROM internships WHERE internship_id = ?`,
            [internshipId],
            (err2, internship) => {
                if (err2) return res.status(500).json({ message: "Database error." });
                if (!internship) return res.status(404).json({ message: "Internship not found." });
                if (internship.verification_status !== "TNP_VERIFIED") {
                    return res.status(409).json({ message: "Internship must be TNP_VERIFIED before assigning a faculty." });
                }

                // 3. Verify faculty exists
                db.get(
                    `SELECT faculty_id FROM faculty WHERE faculty_id = ?`,
                    [facultyId],
                    (err3, faculty) => {
                        if (err3) return res.status(500).json({ message: "Database error." });
                        if (!faculty) return res.status(404).json({ message: "Faculty not found." });

                        // 4. Assign faculty
                        db.run(
                            `UPDATE internships SET faculty_id = ? WHERE internship_id = ?`,
                            [facultyId, internshipId],
                            function (err4) {
                                if (err4) return res.status(500).json({ message: "Failed to assign faculty." });
                                if (!this.changes) return res.status(404).json({ message: "Internship not found." });
                                res.json({ message: "Faculty assigned to college internship successfully!" });
                            }
                        );
                    }
                );
            }
        );
    });
});

// ==========================================
// TNP — ASSIGN FACULTY TO SELF FOUND INTERNSHIP
// Updates self_found_internships.faculty_id AND
// creates a self_found_monitoring_bridge record so
// the Faculty Dashboard can surface it.
// Security: TNP role, internship must be VERIFIED,
//           must not already have a faculty,
//           faculty must exist.
// ==========================================
router.put("/tnp/self-found-internships/:id/assign-faculty", (req, res) => {
    const selfFoundId = req.params.id;
    const { userId, facultyId } = req.body;

    if (!userId || !facultyId) {
        return res.status(400).json({ message: "userId and facultyId are required." });
    }

    // 1. Verify TNP user
    db.get(`SELECT role FROM users WHERE user_id = ?`, [userId], (err, user) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!user || user.role !== "tnp") return res.status(403).json({ message: "TNP access required." });

        // 2. Verify self found internship exists, is VERIFIED, and has no faculty yet
        db.get(
            `SELECT self_found_internship_id, student_id, verification_status, faculty_id
             FROM self_found_internships
             WHERE self_found_internship_id = ?`,
            [selfFoundId],
            (err2, internship) => {
                if (err2) return res.status(500).json({ message: "Database error." });
                if (!internship) return res.status(404).json({ message: "Self Found Internship not found." });
                if (internship.verification_status !== "VERIFIED") {
                    return res.status(409).json({
                        message: "Self Found Internship must be VERIFIED before assigning a faculty."
                    });
                }
                if (internship.faculty_id) {
                    return res.status(409).json({ message: "A faculty is already assigned to this Self Found Internship." });
                }

                // 3. Verify faculty exists
                db.get(
                    `SELECT faculty_id FROM faculty WHERE faculty_id = ?`,
                    [facultyId],
                    (err3, faculty) => {
                        if (err3) return res.status(500).json({ message: "Database error." });
                        if (!faculty) return res.status(404).json({ message: "Faculty not found." });

                        // 4. Update self_found_internships.faculty_id
                        db.run(
                            `UPDATE self_found_internships SET faculty_id = ? WHERE self_found_internship_id = ?`,
                            [facultyId, selfFoundId],
                            function (err4) {
                                if (err4) return res.status(500).json({ message: "Failed to assign faculty to Self Found Internship." });
                                if (!this.changes) return res.status(404).json({ message: "Self Found Internship not found." });

                                // 5. Insert into bridge table for Faculty Dashboard visibility
                                db.run(
                                    `INSERT OR IGNORE INTO self_found_monitoring_bridge
                                     (self_found_internship_id, student_id, faculty_id, assigned_by)
                                     VALUES (?, ?, ?, ?)`,
                                    [selfFoundId, internship.student_id, facultyId, userId],
                                    function (err5) {
                                        if (err5) {
                                            console.error("Bridge insert failed:", err5.message);
                                            // Don't fail the whole request — faculty_id is already set
                                        }
                                        res.json({ message: "Faculty assigned to Self Found Internship successfully!" });
                                    }
                                );
                            }
                        );
                    }
                );
            }
        );
    });
});

// ==========================================
// FACULTY DASHBOARD — GET ASSIGNED INTERNSHIPS
// Returns BOTH:
//   A. College internships where internships.faculty_id = this faculty's ID
//      (student must have application_status = 'SELECTED')
//   B. Self Found internships assigned via self_found_monitoring_bridge
// Each item includes a `type` field for the dashboard to distinguish them.
// ==========================================
router.get("/faculty/assigned-internships/:userId", (req, res) => {
    db.get(`SELECT faculty_id FROM faculty WHERE user_id = ?`, [req.params.userId], (err, faculty) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!faculty) return res.status(404).json({ message: "Faculty profile not found." });

        const fid = faculty.faculty_id;

        // A. College/portal internships explicitly assigned to this faculty
        const collegeSql = `
            SELECT
                'COLLEGE'               AS type,
                i.internship_id         AS internship_id,
                NULL                    AS self_found_internship_id,
                i.internship_title      AS internship_title,
                i.role,
                i.location,
                i.work_mode,
                i.start_date,
                i.end_date,
                i.verification_status,
                i.internship_status,
                c.company_name,
                sp.student_id,
                sp.full_name            AS student_name,
                sp.enrollment_no,
                ia.application_status
            FROM internships i
            INNER JOIN companies c ON i.company_id = c.company_id
            INNER JOIN internship_applications ia
                ON ia.internship_id = i.internship_id
                AND ia.application_status = 'SELECTED'
            INNER JOIN student_profiles sp ON ia.student_id = sp.student_id
            WHERE i.faculty_id = ?
            ORDER BY i.start_date ASC
        `;

        // B. Self Found internships assigned via bridge table
        const selfFoundSql = `
            SELECT
                'SELF_FOUND'                    AS type,
                NULL                            AS internship_id,
                sf.self_found_internship_id,
                sf.internship_title,
                sf.role,
                sf.location,
                sf.work_mode,
                sf.start_date,
                sf.end_date,
                sf.verification_status,
                NULL                            AS internship_status,
                sf.company_name,
                sp.student_id,
                sp.full_name                    AS student_name,
                sp.enrollment_no,
                'SELECTED'                      AS application_status
            FROM self_found_monitoring_bridge smb
            INNER JOIN self_found_internships sf
                ON smb.self_found_internship_id = sf.self_found_internship_id
            INNER JOIN student_profiles sp ON smb.student_id = sp.student_id
            WHERE smb.faculty_id = ?
            ORDER BY sf.start_date ASC
        `;

        db.all(collegeSql, [fid], (err2, collegeRows) => {
            if (err2) {
                console.error("Faculty college internship fetch failed:", err2.message);
                return res.status(500).json({ message: "Failed to fetch assigned internships." });
            }
            db.all(selfFoundSql, [fid], (err3, selfFoundRows) => {
                if (err3) {
                    console.error("Faculty self-found internship fetch failed:", err3.message);
                    return res.status(500).json({ message: "Failed to fetch self-found internships." });
                }
                const all = [...(collegeRows || []), ...(selfFoundRows || [])];
                res.json({ internships: all, facultyId: fid });
            });
        });
    });
});


// =========================================================
// COMPANY - INTERN MONITORING / MANAGEMENT
// Company can manage only students selected for its own internship.
// =========================================================

function getCompanyInternAccess(userId, internshipId, studentId, callback) {
    db.get(
        `
        SELECT
            c.company_id,
            i.internship_id,
            i.internship_title,
            i.role,
            i.start_date,
            i.end_date,
            i.location,
            i.work_mode,
            sp.student_id,
            sp.full_name AS student_name,
            sp.enrollment_no
        FROM companies c
        INNER JOIN internships i
            ON i.company_id = c.company_id
        INNER JOIN internship_applications ia
            ON ia.internship_id = i.internship_id
            AND ia.application_status = 'SELECTED'
        INNER JOIN student_profiles sp
            ON sp.student_id = ia.student_id
        WHERE c.user_id = ?
          AND i.internship_id = ?
          AND sp.student_id = ?
        LIMIT 1
        `,
        [userId, internshipId, studentId],
        callback
    );
}

router.get("/company/intern-monitoring/:internshipId/:studentId", (req, res) => {
    const { internshipId, studentId } = req.params;
    const userId = req.query.userId;

    if (!userId) {
        return res.status(400).json({ message: "userId is required." });
    }

    getCompanyInternAccess(userId, internshipId, studentId, (accessErr, intern) => {
        if (accessErr) {
            console.error("Company monitoring access error:", accessErr.message);
            return res.status(500).json({ message: "Database error." });
        }
        if (!intern) {
            return res.status(403).json({
                message: "You are not authorized to manage this intern."
            });
        }

        db.all(
            `SELECT attendance_id, attendance_date, status, remarks, marked_by
             FROM attendance
             WHERE internship_id = ? AND student_id = ?
             ORDER BY attendance_date DESC, attendance_id DESC`,
            [internshipId, studentId],
            (attendanceErr, attendance) => {
                if (attendanceErr) {
                    console.error("Company attendance fetch error:", attendanceErr.message);
                    return res.status(500).json({ message: "Failed to load attendance." });
                }

                db.all(
                    `SELECT task_id, title, description, task_status,
                            company_feedback, submission_path, submitted_at,
                            assigned_by, task_date, due_date
                     FROM internship_tasks
                     WHERE internship_id = ? AND student_id = ?
                     ORDER BY task_id DESC`,
                    [internshipId, studentId],
                    (taskErr, tasks) => {
                        if (taskErr) {
                            console.error("Company task fetch error:", taskErr.message);
                            return res.status(500).json({ message: "Failed to load tasks." });
                        }

                        db.all(
                            `SELECT feedback_id, rating, comments, created_at, giver_role
                             FROM feedback
                             WHERE internship_id = ? AND student_id = ?
                               AND giver_role = 'COMPANY'
                             ORDER BY created_at DESC`,
                            [internshipId, studentId],
                            (feedbackErr, feedback) => {
                                if (feedbackErr) {
                                    console.error("Company feedback fetch error:", feedbackErr.message);
                                    return res.status(500).json({ message: "Failed to load feedback." });
                                }

                                db.all(
                                    `SELECT progress_id, progress_date,
                                            progress_percentage, work_summary,
                                            achievements, challenges, faculty_remarks
                                     FROM internship_progress
                                     WHERE internship_id = ? AND student_id = ?
                                     ORDER BY progress_date DESC, progress_id DESC`,
                                    [internshipId, studentId],
                                    (progressErr, progress) => {
                                        if (progressErr) {
                                            console.error("Company progress fetch error:", progressErr.message);
                                            return res.status(500).json({ message: "Failed to load progress." });
                                        }

                                        db.get(
                                            `SELECT completion_status, completion_date,
                                                    company_remarks, faculty_remarks, tnp_remarks
                                             FROM internship_completion
                                             WHERE internship_id = ? AND student_id = ?`,
                                            [internshipId, studentId],
                                            (completionErr, completion) => {
                                                if (completionErr) {
                                                    console.error("Company completion fetch error:", completionErr.message);
                                                    return res.status(500).json({ message: "Failed to load completion status." });
                                                }

                                                res.json({
                                                    intern,
                                                    attendance: attendance || [],
                                                    tasks: tasks || [],
                                                    feedback: feedback || [],
                                                    progress: progress || [],
                                                    completion: completion || null
                                                });
                                            }
                                        );
                                    }
                                );
                            }
                        );
                    }
                );
            }
        );
    });
});

router.post("/company/attendance", (req, res) => {
    const { userId, internshipId, studentId, attendanceDate, status, remarks } = req.body;

    if (!userId || !internshipId || !studentId || !attendanceDate || !status) {
        return res.status(400).json({ message: "All attendance fields are required." });
    }

    if (!["PRESENT", "ABSENT", "LEAVE"].includes(status)) {
        return res.status(400).json({ message: "Invalid attendance status." });
    }

    getCompanyInternAccess(userId, internshipId, studentId, (err, intern) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!intern) return res.status(403).json({ message: "You are not authorized to manage this intern." });

        db.run(
            `
            INSERT INTO attendance
                (internship_id, student_id, attendance_date, status, marked_by, remarks)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(internship_id, student_id, attendance_date)
            DO UPDATE SET
                status = excluded.status,
                marked_by = excluded.marked_by,
                remarks = excluded.remarks
            `,
            [internshipId, studentId, attendanceDate, status, userId, remarks || null],
            function (saveErr) {
                if (saveErr) {
                    console.error("Company attendance save error:", saveErr.message);
                    return res.status(500).json({ message: "Failed to save attendance." });
                }
                res.json({ message: "Attendance saved successfully!" });
            }
        );
    });
});

router.post("/company/tasks", (req, res) => {
    const {
        userId,
        internshipId,
        studentId,
        title,
        description,
        taskDate,
        dueDate
    } = req.body;

    if (!userId || !internshipId || !studentId || !title || !description) {
        return res.status(400).json({ message: "Task title and description are required." });
    }

    getCompanyInternAccess(userId, internshipId, studentId, (err, intern) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!intern) return res.status(403).json({ message: "You are not authorized to manage this intern." });

        db.run(
            `
            INSERT INTO internship_tasks
                (internship_id, student_id, title, description,
                 task_status, assigned_by, task_date, due_date)
            VALUES (?, ?, ?, ?, 'PENDING', ?, ?, ?)
            `,
            [internshipId, studentId, title.trim(), description.trim(), userId, taskDate || null, dueDate || null],
            function (saveErr) {
                if (saveErr) {
                    console.error("Company task save error:", saveErr.message);
                    return res.status(500).json({ message: "Failed to assign task." });
                }
                res.status(201).json({
                    message: "Task assigned successfully!",
                    taskId: this.lastID
                });
            }
        );
    });
});

router.post("/company/feedback", (req, res) => {
    const { userId, internshipId, studentId, rating, comments } = req.body;
    const numericRating = Number(rating);

    if (!userId || !internshipId || !studentId || !numericRating || !comments || !comments.trim()) {
        return res.status(400).json({ message: "Rating and feedback comments are required." });
    }

    if (numericRating < 1 || numericRating > 5) {
        return res.status(400).json({ message: "Rating must be between 1 and 5." });
    }

    getCompanyInternAccess(userId, internshipId, studentId, (err, intern) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!intern) return res.status(403).json({ message: "You are not authorized to manage this intern." });

        db.run(
            `
            INSERT INTO feedback
                (internship_id, student_id, given_by, giver_role, rating, comments)
            VALUES (?, ?, ?, 'COMPANY', ?, ?)
            `,
            [internshipId, studentId, userId, numericRating, comments.trim()],
            function (saveErr) {
                if (saveErr) {
                    console.error("Company feedback save error:", saveErr.message);
                    return res.status(500).json({ message: "Failed to save feedback." });
                }
                res.status(201).json({
                    message: "Feedback saved successfully!",
                    feedbackId: this.lastID
                });
            }
        );
    });
});

// =========================================================
// FACULTY - MONITORING ONLY
// Faculty can VIEW attendance, tasks, progress and COMPANY feedback.
// Faculty cannot modify company-managed records from this endpoint.
// =========================================================

router.get("/faculty/internship-monitoring/:internshipId/:studentId", (req, res) => {
    const { internshipId, studentId } = req.params;
    const { userId, type } = req.query;

    if (!userId) return res.status(400).json({ message: "userId is required." });

    db.get(
        `SELECT faculty_id FROM faculty WHERE user_id = ?`,
        [userId],
        (facultyErr, faculty) => {
            if (facultyErr) return res.status(500).json({ message: "Database error." });
            if (!faculty) return res.status(403).json({ message: "Faculty account required." });

            const checkCollege = (done) => {
                db.get(
                    `
                    SELECT i.internship_id, i.faculty_id,
                           sp.student_id, sp.full_name AS student_name,
                           sp.enrollment_no
                    FROM internships i
                    INNER JOIN internship_applications ia
                        ON ia.internship_id = i.internship_id
                       AND ia.application_status = 'SELECTED'
                    INNER JOIN student_profiles sp
                        ON sp.student_id = ia.student_id
                    WHERE i.internship_id = ?
                      AND sp.student_id = ?
                      AND i.faculty_id = ?
                    LIMIT 1
                    `,
                    [internshipId, studentId, faculty.faculty_id],
                    (err, row) => done(err, row ? "COLLEGE" : null)
                );
            };

            const checkSelfFound = (done) => {
                db.get(
                    `
                    SELECT sf.self_found_internship_id,
                           smb.faculty_id,
                           sp.student_id,
                           sp.full_name AS student_name,
                           sp.enrollment_no
                    FROM self_found_monitoring_bridge smb
                    INNER JOIN self_found_internships sf
                        ON sf.self_found_internship_id = smb.self_found_internship_id
                    INNER JOIN student_profiles sp
                        ON sp.student_id = smb.student_id
                    WHERE sf.self_found_internship_id = ?
                      AND sp.student_id = ?
                      AND smb.faculty_id = ?
                    LIMIT 1
                    `,
                    [internshipId, studentId, faculty.faculty_id],
                    (err, row) => done(err, row ? "SELF_FOUND" : null)
                );
            };

            const verifyAccess = (callback) => {
                if (type === "SELF_FOUND") return checkSelfFound(callback);
                if (type === "COLLEGE") return checkCollege(callback);

                checkCollege((err, foundType) => {
                    if (err || foundType) return callback(err, foundType);
                    checkSelfFound(callback);
                });
            };

            verifyAccess((accessErr, accessType) => {
                if (accessErr) {
                    console.error("Faculty monitoring access error:", accessErr.message);
                    return res.status(500).json({ message: "Database error." });
                }
                if (!accessType) {
                    return res.status(403).json({
                        message: "This internship is not assigned to you."
                    });
                }

                // Monitoring tables in the current project use internship_id.
                // Self-found records may legitimately have no monitoring rows yet.
                const loadMonitoring = (done) => {
                    db.all(
                        `SELECT attendance_date, status, remarks
                         FROM attendance
                         WHERE internship_id = ? AND student_id = ?
                         ORDER BY attendance_date DESC, attendance_id DESC`,
                        [internshipId, studentId],
                        (attendanceErr, attendance) => {
                            if (attendanceErr) return done(attendanceErr);

                            db.all(
                                `SELECT task_id, title, description, task_status,
                                        company_feedback, task_date, due_date,
                                        submission_path, submitted_at
                                 FROM internship_tasks
                                 WHERE internship_id = ? AND student_id = ?
                                 ORDER BY task_id DESC`,
                                [internshipId, studentId],
                                (taskErr, tasks) => {
                                    if (taskErr) return done(taskErr);

                                    db.all(
                                        `SELECT rating, comments, created_at, giver_role
                                         FROM feedback
                                         WHERE internship_id = ? AND student_id = ?
                                           AND giver_role = 'COMPANY'
                                         ORDER BY created_at DESC`,
                                        [internshipId, studentId],
                                        (feedbackErr, feedback) => {
                                            if (feedbackErr) return done(feedbackErr);

                                            db.all(
                                                `SELECT progress_date, progress_percentage,
                                                        work_summary, achievements,
                                                        challenges, faculty_remarks
                                                 FROM internship_progress
                                                 WHERE internship_id = ? AND student_id = ?
                                                 ORDER BY progress_date DESC, progress_id DESC`,
                                                [internshipId, studentId],
                                                (progressErr, progress) => {
                                                    if (progressErr) return done(progressErr);
                                                    done(null, {
                                                        attendance: attendance || [],
                                                        tasks: tasks || [],
                                                        feedback: feedback || [],
                                                        progress: progress || []
                                                    });
                                                }
                                            );
                                        }
                                    );
                                }
                            );
                        }
                    );
                };

                loadMonitoring((monitorErr, monitoring) => {
                    if (monitorErr) {
                        console.error("Faculty monitoring fetch error:", monitorErr.message);
                        return res.status(500).json({
                            message: "Failed to load monitoring data.",
                            error: monitorErr.message
                        });
                    }

                    res.json({
                        type: accessType,
                        student: {
                            studentId: Number(studentId),
                            name: null
                        },
                        attendance: monitoring.attendance,
                        tasks: monitoring.tasks,
                        progress: monitoring.progress,
                        feedback: monitoring.feedback
                    });
                });
            });
        }
    );
});

module.exports = router;