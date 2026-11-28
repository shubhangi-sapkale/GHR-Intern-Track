/* GHR Intern-Track - Frontend
 * Single shared client-side controller for authentication, dashboards,
 * profiles, internships, applications, progress and certificates.
 */
(() => {
    const $ = (id) => document.getElementById(id);
    const getUser = () => {
        try { return JSON.parse(localStorage.getItem("loggedInUser")); }
        catch { return null; }
    };
    const requireRole = (role) => {
        const user = getUser();
        if (!user || !user.userId) {
            alert("Please login first.");
            window.location.href = "login.html";
            return null;
        }
        if (role && user.role !== role) {
            alert(`Access denied. ${role.toUpperCase()} account required.`);
            window.location.href = "login.html";
            return null;
        }
        return user;
    };
    const escapeHtml = (v) => String(v ?? "").replace(/[&<>'"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", "\"": "&quot;" }[c]));
    const apiJson = async (url, options = {}) => {
        const response = await fetch(url, options);
        const text = await response.text();
        let data = {};
        try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text }; }
        if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
        return data;
    };

    // ---------------- AUTH ----------------
    const registerForm = $("registerForm");
    if (registerForm) registerForm.addEventListener("submit", async e => {
        e.preventDefault();
        const fullName = $("fullName").value.trim();
        const email = $("registerEmail").value.trim();
        const password = $("registerPassword").value;
        const confirmPassword = $("confirmPassword").value;
        const role = $("registerRole").value;
        if (password !== confirmPassword) return alert("Passwords do not match.");
        try {
            const data = await apiJson("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fullName, email, password, role }) });
            alert(data.message); window.location.href = "login.html";
        } catch (err) { alert(err.message); }
    });

    const loginForm = $("loginForm");
    if (loginForm) loginForm.addEventListener("submit", async e => {
        e.preventDefault();
        try {
            const data = await apiJson("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: $("email").value.trim(), password: $("password").value, role: $("role").value }) });
            localStorage.setItem("loggedInUser", JSON.stringify(data.user));
            alert(data.message);
            const target = { student: "student-dashboard.html", company: "company-dashboard.html", tnp: "tnp-dashboard.html", faculty: "faculty-dashboard.html" }[data.user.role];
            window.location.href = target || "index.html";
        } catch (err) { alert(err.message); }
    });

    const logoutBtn = $("logoutBtn");
    if (logoutBtn) logoutBtn.addEventListener("click", () => { localStorage.removeItem("loggedInUser"); window.location.href = "login.html"; });

    // ---------------- STUDENT PROFILE ----------------
    const profileForm = $("studentProfileForm");
    if (profileForm) {
        const user = requireRole("student");
        if (!user) return;
        const resume = $("resume");
        const editBtn = $("editProfileBtn");
        let profileExists = false;

        const setEditable = (enabled) => profileForm.querySelectorAll("input,select,textarea").forEach(el => {
            if (el.id !== "resume" && el.id !== "verificationStatus") el.disabled = !enabled;
        });

        const loadProfile = async () => {
            try {
                const profile = await apiJson(`/api/auth/student-profile/${user.userId}`);
                profileExists = true;
                window.studentProfileExists = true;
                const map = {
                    enrollmentNo: "enrollment_no", fullName: "full_name", dob: "dob", gender: "gender", mobile: "mobile",
                    address: "address", city: "city", department: "department", year: "year", semester: "semester", cgpa: "cgpa",
                    skills: "skills", softSkills: "soft_skills", preferredDomain: "preferred_domain", preferredJobRole: "preferred_job_role",
                    preferredLocation: "preferred_location", relocation: "willing_to_relocate", workMode: "work_mode_preference", internshipStatus: "internship_status"
                };
                Object.entries(map).forEach(([id, key]) => { if ($(id)) $(id).value = profile[key] ?? ""; });
                if (profile.resume_path && $("resumeView")) { $("resumeView").href = `/uploads/${encodeURIComponent(profile.resume_path)}`; $("resumeView").style.display = "inline-block"; }
                if (resume) resume.required = false;
                setEditable(false);
                if ($("selfFoundInternshipSection")) $("selfFoundInternshipSection").style.display = profile.internship_status === "SELF_FOUND" ? "block" : "none";
                if (typeof window.refreshSelfFoundVisibility === "function") window.refreshSelfFoundVisibility();
                console.log("Student profile loaded successfully!", profile);
            } catch (err) {
                if (err.message === "Student profile not found.") {
                    profileExists = false; window.studentProfileExists = false; setEditable(true);
                    if (resume) resume.required = true;
                    console.log("No student profile yet; create mode enabled.");
                } else { console.error("Profile loading error:", err); alert(err.message); }
            }
        };
        loadProfile();

        if (editBtn) editBtn.addEventListener("click", () => { setEditable(true); editBtn.textContent = "Editing Enabled"; editBtn.disabled = true; });

        profileForm.addEventListener("submit", async e => {
            e.preventDefault();
            const currentUser = getUser();
            if (!currentUser || !currentUser.userId) return alert("User not logged in.");
            const formData = new FormData();
            const fields = ["enrollmentNo", "fullName", "dob", "gender", "mobile", "address", "city", "department", "year", "semester", "cgpa", "skills", "softSkills", "preferredDomain", "preferredJobRole", "preferredLocation", "relocation", "workMode", "internshipStatus"];
            fields.forEach(id => { if ($(id)) formData.append(id, $(id).value); });
            formData.append("userId", currentUser.userId);
            if (resume && resume.files[0]) formData.append("resume", resume.files[0]);
            const url = profileExists ? `/api/auth/student-profile/${currentUser.userId}` : "/api/auth/student-profile";
            const method = profileExists ? "PUT" : "POST";
            try {
                const data = await apiJson(url, { method, body: formData });
                profileExists = true; window.studentProfileExists = true;
                alert(data.message);
                if ($("internshipStatus")?.value === "SELF_FOUND") await submitSelfFound(currentUser);
                else window.location.href = "student-dashboard.html";
            } catch (err) { console.error("Profile save error:", err); alert(err.message); }
        });
    }

    async function submitSelfFound(user) {
        const requiredIds = ["selfCompanyName", "selfCompanyEmail", "selfCompanyIndustry", "selfCompanyAddress", "selfContactPerson", "selfContactMobile", "selfInternshipTitle", "selfInternshipRole", "selfInternshipDescription", "selfInternshipLocation", "selfInternshipWorkMode", "selfStartDate", "selfEndDate", "selfPaymentMode"];
        for (const id of requiredIds) if ($(id) && !$(id).value.trim()) throw new Error("Please fill all required Self Found Internship fields.");
        if ($("selfPaymentMode").value === "STIPEND" && !$("selfStipendAmount").value) throw new Error("Please enter stipend amount.");
        const offer = $("selfOfferLetter");
        if (!offer?.files?.length) throw new Error("Please upload the Offer Letter.");
        const fd = new FormData();
        const map = {
            selfCompanyName: "companyName", selfCompanyEmail: "companyEmail", selfCompanyWebsite: "companyWebsite", selfCompanyIndustry: "companyIndustry", selfCompanyAddress: "companyAddress", selfContactPerson: "contactPerson", selfContactMobile: "contactMobile",
            selfInternshipTitle: "internshipTitle", selfInternshipRole: "internshipRole", selfInternshipDescription: "internshipDescription", selfInternshipLocation: "internshipLocation", selfInternshipWorkMode: "internshipWorkMode", selfStartDate: "startDate", selfEndDate: "endDate", selfRequiredSkills: "requiredSkills", selfPaymentMode: "paymentMode", selfStipendAmount: "stipendAmount"
        };
        fd.append("userId", user.userId); Object.entries(map).forEach(([id, key]) => { if ($(id)) fd.append(key, $(id).value); });
        fd.append("offerLetter", offer.files[0]);
        if ($("selfJoiningLetter")?.files?.[0]) fd.append("joiningLetter", $("selfJoiningLetter").files[0]);
        const data = await apiJson("/api/auth/self-found-internship", { method: "POST", body: fd });
        alert(data.message); window.location.href = "student-dashboard.html";
    }

    // Self-found visibility helpers are intentionally global because the small inline UI script uses them.
    window.refreshSelfFoundVisibility = () => {
        const status = $("internshipStatus"), section = $("selfFoundInternshipSection");
        if (status && section) section.style.display = status.value === "SELF_FOUND" ? "block" : "none";
    };

    // ---------------- COMPANY PROFILE ----------------
    const companyProfileForm = $("companyProfileForm");
    if (companyProfileForm) {
        const user = requireRole("company"); if (!user) return;
        let exists = false;
        const load = async () => { try { const d = await apiJson(`/api/auth/company-profile/${user.userId}`); exists = true; const m = { companyName: "company_name", companyEmail: "company_email", officialEmailDomain: "official_email_domain", website: "website", industry: "industry", address: "address", contactPerson: "contact_person", contactMobile: "contact_mobile", verificationStatus: "verification_status" }; Object.entries(m).forEach(([id, k]) => { if ($(id)) $(id).value = d[k] ?? ""; }); } catch (e) { if (e.message !== "Company profile not found.") console.error(e); } };
        load();
        companyProfileForm.addEventListener("submit", async e => { e.preventDefault(); const body = { userId: user.userId, companyName: $("companyName").value.trim(), companyEmail: $("companyEmail").value.trim(), officialEmailDomain: $("officialEmailDomain").value.trim(), website: $("website").value.trim(), industry: $("industry").value.trim(), address: $("address").value.trim(), contactPerson: $("contactPerson").value.trim(), contactMobile: $("contactMobile").value.trim() }; try { const d = await apiJson(exists ? `/api/auth/company-profile/${user.userId}` : "/api/auth/company-profile", { method: exists ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); exists = true; alert(d.message); window.location.href = "company-dashboard.html"; } catch (err) { alert(err.message); } });
    }

    // ---------------- COMPANY POST INTERNSHIP ----------------
    const postForm = $("postInternshipForm");
    if (postForm) {
        const user = requireRole("company"); if (!user) return;
        postForm.addEventListener("submit", async e => { e.preventDefault(); const start = $("startDate").value, end = $("endDate").value; if (end < start) return alert("End date cannot be before start date."); const body = { userId: user.userId, internshipTitle: $("internshipTitle").value.trim(), role: $("internshipRole").value.trim(), description: $("description").value.trim(), location: $("location").value.trim(), workMode: $("workMode").value, startDate: start, endDate: end, eligibilityCriteria: $("eligibilityCriteria").value.trim(), requiredSkills: $("requiredSkills").value.trim(), internshipType: $("internshipType").value }; try { const d = await apiJson("/api/auth/internships", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); alert(d.message); window.location.href = "company-internships.html"; } catch (err) { alert(err.message); } });
    }

    // ---------------- AVAILABLE INTERNSHIPS ----------------
    const internshipList = $("internshipList");
    if (internshipList) {
        const user = requireRole("student"); if (!user) return;
        (async () => { try { const d = await apiJson("/api/auth/internships"); const list = d.internships || []; if (!list.length) { internshipList.innerHTML = '<div class="empty-state"><h2>No internships available</h2><p>Verified and active internships will appear here.</p></div>'; return; } internshipList.innerHTML = list.map(i => `<div class="internship-card"><h2>${escapeHtml(i.title)}</h2><p><strong>Company:</strong> ${escapeHtml(i.company_name)}</p><p><strong>Role:</strong> ${escapeHtml(i.role)}</p><p><strong>Location:</strong> ${escapeHtml(i.location)}</p><p><strong>Work Mode:</strong> ${escapeHtml(i.work_mode)}</p><p><strong>Duration:</strong> ${escapeHtml(i.start_date)} to ${escapeHtml(i.end_date)}</p><p><strong>Skills:</strong> ${escapeHtml(i.skills_required)}</p><p>${escapeHtml(i.description)}</p><button class="apply-btn" data-id="${i.internship_id}">Apply</button></div>`).join(""); internshipList.querySelectorAll(".apply-btn").forEach(b => b.addEventListener("click", async () => { try { const r = await apiJson("/api/auth/internship-applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ internshipId: Number(b.dataset.id), userId: user.userId }) }); alert(`${r.message}\nLocation: ${r.locationMatch}\nWork mode: ${r.workModeMatch}`); b.disabled = true; b.textContent = "Applied"; } catch (e) { alert(e.message); } })); } catch (e) { internshipList.innerHTML = `<div class="empty-state"><h2>Unable to load internships</h2><p>${escapeHtml(e.message)}</p></div>`; } })();
    }

    // ---------------- STUDENT APPLICATIONS ----------------
    const myApps = $("studentApplicationsList");
    if (myApps) { const user = requireRole("student"); if (!user) return; (async () => { try { const d = await apiJson(`/api/auth/internship-applications/${user.userId}`); const a = d.applications || []; myApps.innerHTML = a.length ? a.map(x => `<div class="application-card"><h2>${escapeHtml(x.internship_title)}</h2><p><strong>Company:</strong> ${escapeHtml(x.company_name)}</p><p><strong>Role:</strong> ${escapeHtml(x.role)}</p><p><strong>Location:</strong> ${escapeHtml(x.location)}</p><p><strong>Work Mode:</strong> ${escapeHtml(x.work_mode)}</p><p><strong>Applied:</strong> ${escapeHtml(x.applied_at)}</p><p><strong>Location Match:</strong> ${escapeHtml(x.location_match)}</p><p><strong>Work Mode Match:</strong> ${escapeHtml(x.work_mode_match)}</p><p><strong>Status:</strong> ${escapeHtml(x.application_status)}</p></div>`).join("") : '<div class="empty-state"><h2>No Applications Yet</h2><p>Apply to a verified internship to see it here.</p></div>'; } catch (e) { myApps.innerHTML = `<div class="empty-state"><h2>Unable to load applications</h2><p>${escapeHtml(e.message)}</p></div>`; } })(); }

    // ---------------- COMPANY APPLICATIONS ----------------
    const companyApps = $("applicationsList");
    if (companyApps) { const user = requireRole("company"); if (!user) return; (async () => { try { const d = await apiJson(`/api/auth/company/applications/${user.userId}`); const a = d.applications || []; companyApps.innerHTML = a.length ? a.map(x => `<div class="application-card"><h2>${escapeHtml(x.full_name)}</h2><p><strong>Internship:</strong> ${escapeHtml(x.internship_title)}</p><p><strong>Enrollment:</strong> ${escapeHtml(x.enrollment_no)}</p><p><strong>Department:</strong> ${escapeHtml(x.department)}</p><p><strong>CGPA:</strong> ${escapeHtml(x.cgpa)}</p><p><strong>Skills:</strong> ${escapeHtml(x.skills)}</p><p><strong>Location Match:</strong> ${escapeHtml(x.location_match)}</p><p><strong>Work Mode Match:</strong> ${escapeHtml(x.work_mode_match)}</p>${x.resume_path ? `<p><a href="/uploads/${encodeURIComponent(x.resume_path)}" target="_blank">View Resume</a></p>` : ""}<label>Status <select class="status-select" data-id="${x.application_id}"><option ${x.application_status === 'APPLIED' ? 'selected' : ''}>APPLIED</option><option ${x.application_status === 'SHORTLISTED' ? 'selected' : ''}>SHORTLISTED</option><option ${x.application_status === 'INTERVIEW' ? 'selected' : ''}>INTERVIEW</option><option ${x.application_status === 'SELECTED' ? 'selected' : ''}>SELECTED</option><option ${x.application_status === 'REJECTED' ? 'selected' : ''}>REJECTED</option></select></label></div>`).join("") : '<div class="empty-state"><h2>No Applications Yet</h2></div>'; companyApps.querySelectorAll('.status-select').forEach(s => s.addEventListener('change', async () => { try { const d = await apiJson(`/api/auth/company/application/${s.dataset.id}/status`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.userId, status: s.value }) }); alert(d.message); } catch (e) { alert(e.message); } })); } catch (e) { companyApps.innerHTML = `<div class="empty-state"><h2>Unable to load applications</h2><p>${escapeHtml(e.message)}</p></div>`; } })(); }

    // ---------------- COMPANY INTERNSHIPS ----------------
    const companyInternships = $("companyInternshipList");
    if (companyInternships) { const user = requireRole("company"); if (!user) return; (async () => { try { const d = await apiJson(`/api/auth/company/internships/${user.userId}`); const list = d.internships || []; companyInternships.innerHTML = list.length ? list.map(i => `<div class="internship-card"><h2>${escapeHtml(i.title)}</h2><p><strong>Role:</strong> ${escapeHtml(i.role)}</p><p><strong>Location:</strong> ${escapeHtml(i.location)}</p><p><strong>Work Mode:</strong> ${escapeHtml(i.work_mode)}</p><p><strong>Dates:</strong> ${escapeHtml(i.start_date)} - ${escapeHtml(i.end_date)}</p><p><strong>Verification:</strong> ${escapeHtml(i.verification_status)}</p><p><strong>Status:</strong> ${escapeHtml(i.internship_status)}</p></div>`).join("") : '<div class="empty-state"><h2>No internships posted yet</h2></div>'; } catch (e) { companyInternships.innerHTML = `<div class="empty-state"><h2>Unable to load internships</h2><p>${escapeHtml(e.message)}</p></div>`; } })(); }

    // ---------------- COMPANY MY INTERNS + MANAGEMENT ----------------
    const companyInternsList = $("companyInternsList");

    if (companyInternsList && location.pathname.endsWith("company-dashboard.html")) {
        const user = requireRole("company");
        if (!user) return;

        let activeCompanyIntern = null;

        const setCompanyModal = (show) => {
            const modal = $("companyInternModal");
            if (modal) modal.style.display = show ? "flex" : "none";
        };

        window.closeCompanyIntern = () => setCompanyModal(false);

        const renderCompanyMonitoring = (data) => {
            const attendance = data.attendance || [];
            const tasks = data.tasks || [];
            const feedback = data.feedback || [];
            const progress = data.progress || [];
            const completion = data.completion || null;

            const attendanceList = $("companyAttendanceList");
            if (attendanceList) {
                attendanceList.innerHTML = attendance.length
                    ? attendance.map(a => `
                        <div class="info-box" style="margin:8px 0">
                            <strong>${escapeHtml(a.attendance_date)}</strong>
                            — ${escapeHtml(a.status)}
                            ${a.remarks ? `<br><small>${escapeHtml(a.remarks)}</small>` : ""}
                        </div>
                    `).join("")
                    : `<p class="empty-state">No attendance records yet.</p>`;
            }

            const taskList = $("companyTaskList");
            if (taskList) {
                taskList.innerHTML = tasks.length
                    ? tasks.map(t => `
                        <div class="info-box" style="margin:8px 0">
                            <strong>${escapeHtml(t.title)}</strong>
                            <span style="float:right">${escapeHtml(t.task_status || "PENDING")}</span>
                            <p>${escapeHtml(t.description)}</p>
                            ${t.task_date ? `<small>Task Date: ${escapeHtml(t.task_date)}</small><br>` : ""}
                            ${t.due_date ? `<small>Due Date: ${escapeHtml(t.due_date)}</small><br>` : ""}
                            ${t.submission_path ? `<small>Student submitted the task.</small><br>` : ""}
                            ${t.company_feedback ? `<small>Company Review: ${escapeHtml(t.company_feedback)}</small>` : ""}
                            <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
                                ${t.task_status === "SUBMITTED" ? `
                                    <button type="button" class="secondary company-task-review" data-task-id="${t.task_id}" data-status="APPROVED">Approve</button>
                                    <button type="button" class="secondary company-task-review" data-task-id="${t.task_id}" data-status="REJECTED">Reject</button>
                                ` : ""}
                            </div>
                        </div>
                    `).join("")
                    : `<p class="empty-state">No tasks assigned yet.</p>`;

                taskList.querySelectorAll(".company-task-review").forEach(btn => {
                    btn.addEventListener("click", async () => {
                        const feedback = window.prompt("Optional review feedback:", "") ?? "";
                        try {
                            const r = await apiJson(`/api/auth/company/tasks/${btn.dataset.taskId}/review`, {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                    userId: user.userId,
                                    status: btn.dataset.status,
                                    feedback
                                })
                            });
                            alert(r.message);
                            await loadCompanyIntern(activeCompanyIntern);
                        } catch (e) {
                            alert(e.message);
                        }
                    });
                });
            }

            const feedbackList = $("companyFeedbackList");
            if (feedbackList) {
                feedbackList.innerHTML = feedback.length
                    ? feedback.map(f => `
                        <div class="info-box" style="margin:8px 0">
                            <strong>Rating: ${escapeHtml(f.rating)}/5</strong>
                            <p>${escapeHtml(f.comments)}</p>
                            <small>${escapeHtml(f.created_at || "")}</small>
                        </div>
                    `).join("")
                    : `<p class="empty-state">No company feedback submitted yet.</p>`;
            }

            const progressInfo = progress.length
                ? progress.map(p => `
                    <div class="info-box" style="margin:8px 0">
                        <strong>${escapeHtml(p.progress_date)}</strong>
                        — ${escapeHtml(p.progress_percentage)}%
                        ${p.work_summary ? `<p>${escapeHtml(p.work_summary)}</p>` : ""}
                    </div>
                `).join("")
                : `<p class="empty-state">No progress report submitted yet.</p>`;

            const subtitle = $("companyInternModalSubtitle");
            if (subtitle) subtitle.innerHTML = `
                <strong>Student:</strong> ${escapeHtml(activeCompanyIntern.studentName)}
                &nbsp; | &nbsp;
                <strong>Internship:</strong> ${escapeHtml(activeCompanyIntern.title)}
            `;

            let progressBox = $("companyProgressList");
            if (!progressBox) {
                const modal = $("companyInternModal");
                if (modal) {
                    progressBox = document.createElement("div");
                    progressBox.id = "companyProgressList";
                    progressBox.style.marginTop = "16px";
                    const hr = document.createElement("hr");
                    modal.querySelector("div > hr")?.after(hr);
                    const h = document.createElement("h3");
                    h.textContent = "📈 Faculty/Student Progress";
                    modal.querySelector("div > hr")?.after(h);
                    modal.querySelector("div > hr")?.after(progressBox);
                }
            }
            if (progressBox) progressBox.innerHTML = progressInfo;

            const completionStatus = $("companyCompletionStatus");
            const completionDate = $("companyCompletionDate");
            const completionRemarks = $("companyCompletionRemarks");
            if (completion) {
                if (completionStatus) completionStatus.value = completion.completion_status || "PENDING";
                if (completionDate) completionDate.value = completion.completion_date || "";
                if (completionRemarks) completionRemarks.value = completion.company_remarks || "";
            } else {
                if (completionStatus) completionStatus.value = "PENDING";
                if (completionDate) completionDate.value = new Date().toISOString().slice(0, 10);
                if (completionRemarks) completionRemarks.value = "";
            }
        };

        async function loadCompanyIntern(intern) {
            if (!intern) return;
            activeCompanyIntern = intern;

            const title = $("companyInternModalTitle");
            if (title) title.textContent = `Manage Intern — ${intern.studentName}`;

            const modal = $("companyInternModal");
            if (modal) modal.style.display = "flex";

            try {
                const d = await apiJson(
                    `/api/auth/company/intern-monitoring/${intern.internshipId}/${intern.studentId}?userId=${encodeURIComponent(user.userId)}`
                );
                renderCompanyMonitoring(d);
            } catch (e) {
                alert(`Unable to load intern monitoring: ${e.message}`);
            }
        }

        async function refreshCompanyInterns() {
            try {
                const d = await apiJson(`/api/auth/company/applications/${user.userId}`);
                const applications = d.applications || [];
                const selected = applications.filter(x => x.application_status === "SELECTED");

                if (!selected.length) {
                    companyInternsList.innerHTML = `
                        <div class="empty-state">
                            <h2>No selected interns yet.</h2>
                            <p>Students will appear here after you select their application.</p>
                        </div>
                    `;
                    return;
                }

                companyInternsList.innerHTML = selected.map((x, index) => `
                    <div class="internship-card">
                        <h2>${escapeHtml(x.full_name)}</h2>
                        <p><strong>Internship:</strong> ${escapeHtml(x.internship_title)}</p>
                        <p><strong>Enrollment:</strong> ${escapeHtml(x.enrollment_no)}</p>
                        <p><strong>Department:</strong> ${escapeHtml(x.department)}</p>
                        <p><strong>Role:</strong> ${escapeHtml(x.role)}</p>
                        <p><strong>Status:</strong> ${escapeHtml(x.application_status)}</p>
                        ${x.start_date ? `<p><strong>Start Date:</strong> ${escapeHtml(x.start_date)}</p>` : ""}
                        ${x.end_date ? `<p><strong>End Date:</strong> ${escapeHtml(x.end_date)}</p>` : ""}
                        ${x.location ? `<p><strong>Location:</strong> ${escapeHtml(x.location)}</p>` : ""}
                        ${x.work_mode ? `<p><strong>Work Mode:</strong> ${escapeHtml(x.work_mode)}</p>` : ""}
                        <button type="button" class="manage-intern-btn" data-index="${index}">
                            Manage Intern
                        </button>
                    </div>
                `).join("");

                companyInternsList.querySelectorAll(".manage-intern-btn").forEach(btn => {
                    btn.addEventListener("click", () => {
                        const x = selected[Number(btn.dataset.index)];
                        loadCompanyIntern({
                            internshipId: Number(x.internship_id),
                            studentId: Number(x.student_id),
                            studentName: x.full_name,
                            title: x.internship_title
                        });
                    });
                });
            } catch (e) {
                companyInternsList.innerHTML = `
                    <div class="empty-state">
                        <h2>Unable to load interns</h2>
                        <p>${escapeHtml(e.message)}</p>
                    </div>
                `;
            }
        }

        refreshCompanyInterns();

        const attendanceForm = $("companyAttendanceForm");
        if (attendanceForm) {
            const dateInput = $("companyAttendanceDate");
            if (dateInput && !dateInput.value) dateInput.value = new Date().toISOString().slice(0, 10);

            attendanceForm.addEventListener("submit", async e => {
                e.preventDefault();
                if (!activeCompanyIntern) return alert("Please select an intern first.");
                try {
                    const r = await apiJson("/api/auth/company/attendance", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            userId: user.userId,
                            internshipId: activeCompanyIntern.internshipId,
                            studentId: activeCompanyIntern.studentId,
                            attendanceDate: $("companyAttendanceDate").value,
                            status: $("companyAttendanceStatus").value,
                            remarks: $("companyAttendanceRemarks").value.trim()
                        })
                    });
                    alert(r.message);
                    await loadCompanyIntern(activeCompanyIntern);
                } catch (e) {
                    alert(e.message);
                }
            });
        }

        const taskForm = $("companyTaskForm");
        if (taskForm) {
            taskForm.addEventListener("submit", async e => {
                e.preventDefault();
                if (!activeCompanyIntern) return alert("Please select an intern first.");
                try {
                    const r = await apiJson("/api/auth/company/tasks", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            userId: user.userId,
                            internshipId: activeCompanyIntern.internshipId,
                            studentId: activeCompanyIntern.studentId,
                            title: $("companyTaskTitle").value.trim(),
                            description: $("companyTaskDescription").value.trim(),
                            taskDate: $("companyTaskDate").value || null,
                            dueDate: $("companyTaskDueDate").value || null
                        })
                    });
                    alert(r.message);
                    taskForm.reset();
                    await loadCompanyIntern(activeCompanyIntern);
                } catch (e) {
                    alert(e.message);
                }
            });
        }

        const feedbackForm = $("companyFeedbackForm");
        if (feedbackForm) {
            feedbackForm.addEventListener("submit", async e => {
                e.preventDefault();
                if (!activeCompanyIntern) return alert("Please select an intern first.");
                try {
                    const r = await apiJson("/api/auth/company/feedback", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            userId: user.userId,
                            internshipId: activeCompanyIntern.internshipId,
                            studentId: activeCompanyIntern.studentId,
                            rating: $("companyFeedbackRating").value,
                            comments: $("companyFeedbackComments").value.trim()
                        })
                    });
                    alert(r.message);
                    feedbackForm.reset();
                    await loadCompanyIntern(activeCompanyIntern);
                } catch (e) {
                    alert(e.message);
                }
            });
        }

        const completionForm = $("companyCompletionForm");
        if (completionForm) {
            completionForm.addEventListener("submit", async e => {
                e.preventDefault();
                if (!activeCompanyIntern) return alert("Please select an intern first.");
                try {
                    const r = await apiJson("/api/auth/internship-completion", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            userId: user.userId,
                            internshipId: activeCompanyIntern.internshipId,
                            studentId: activeCompanyIntern.studentId,
                            completionDate: $("companyCompletionDate").value,
                            completionStatus: $("companyCompletionStatus").value,
                            remarks: $("companyCompletionRemarks").value.trim()
                        })
                    });
                    alert(r.message);
                    const result = $("companyCompletionResult");
                    if (result) result.textContent = r.message;
                    await loadCompanyIntern(activeCompanyIntern);
                } catch (e) {
                    alert(e.message);
                }
            });
        }

        const companyModal = $("companyInternModal");
        if (companyModal) {
            companyModal.addEventListener("click", e => {
                if (e.target === companyModal) closeCompanyIntern();
            });
        }
    }

    // ---------------- COMPANY DASHBOARD STATS ----------------
    const companyQuickInfo = $("companyQuickInfo");
    if (companyQuickInfo && location.pathname.endsWith("company-dashboard.html")) { const user = getUser(); if (user && user.role === "company") { (async () => { try { const d = await apiJson(`/api/auth/company/stats/${user.userId}`); const boxes = companyQuickInfo.querySelectorAll(".info-box strong");[d.internships, d.applications, d.selected, d.pending].forEach((v, i) => { if (boxes[i]) boxes[i].textContent = v; }); } catch (e) { console.error(e); } })(); } }

    // ---------------- STUDENT PROGRESS ----------------
    const progressContainer = $("progressContainer");
    if (progressContainer) { const user = requireRole("student"); if (!user) return; (async () => { try { const d = await apiJson(`/api/auth/student/progress/${user.userId}`); const list = d.internships || []; progressContainer.innerHTML = list.length ? list.map(i => `<div class="dashboard-section"><h2>${escapeHtml(i.internship_title)} - ${escapeHtml(i.company_name)}</h2><p>${escapeHtml(i.start_date)} to ${escapeHtml(i.end_date)} | ${escapeHtml(i.role)}</p><h3>Task Progress: ${i.taskProgress}%</h3><p>Attendance: ${i.attendance.percentage}% (Present ${i.attendance.present}, Absent ${i.attendance.absent}, Leave ${i.attendance.leave})</p><h3>Tasks</h3>${i.tasks.length ? i.tasks.map(t => `<div class="info-box"><strong>${escapeHtml(t.title)}</strong> - ${escapeHtml(t.task_status)}<p>${escapeHtml(t.description)}</p>${t.company_feedback ? `<p>Feedback: ${escapeHtml(t.company_feedback)}</p>` : ""}</div>`).join("") : '<p>No tasks assigned yet.</p>'}<h3>Feedback</h3>${i.feedback.length ? i.feedback.map(f => `<div class="info-box">Rating: ${escapeHtml(f.rating)}/5 — ${escapeHtml(f.comments)} (${escapeHtml(f.giver_role)})</div>`).join("") : '<p>No feedback yet.</p>'}</div>`).join("") : '<div class="empty-state"><h2>No selected internship yet</h2><p>Progress will appear after a company selects your application.</p></div>'; } catch (e) { progressContainer.innerHTML = `<div class="empty-state"><h2>Unable to load progress</h2><p>${escapeHtml(e.message)}</p></div>`; } })(); }

    // ---------------- CERTIFICATES ----------------
    const certificatesContainer = $("certificatesContainer");
    if (certificatesContainer) { const user = requireRole("student"); if (!user) return; (async () => { try { const d = await apiJson(`/api/auth/student/certificates/${user.userId}`); const list = d.certificates || []; certificatesContainer.innerHTML = list.length ? list.map(c => `<div class="dashboard-section"><h2>${escapeHtml(c.certificate_number)}</h2><p><strong>Internship:</strong> ${escapeHtml(c.internship_title)}</p><p><strong>Company:</strong> ${escapeHtml(c.company_name)}</p><p><strong>Issue Date:</strong> ${escapeHtml(c.issue_date)}</p><p><strong>Status:</strong> ${escapeHtml(c.verification_status)}</p><p><strong>Verification Token:</strong> ${escapeHtml(c.qr_token)}</p>${c.certificate_path ? `<p><a href="/uploads/${encodeURIComponent(c.certificate_path)}" target="_blank">Open Certificate</a></p>` : ""}</div>`).join("") : '<div class="empty-state"><h2>No Certificates Yet</h2><p>Certificates are issued after internship completion.</p></div>'; } catch (e) { certificatesContainer.innerHTML = `<div class="empty-state"><h2>Unable to load certificates</h2><p>${escapeHtml(e.message)}</p></div>`; } })(); }

    // ---------------- DASHBOARD STATS ----------------
    const studentDashboard = document.querySelector(".quick-info");
    if (studentDashboard && location.pathname.endsWith("student-dashboard.html")) { const user = requireRole("student"); if (user) (async () => { try { const d = await apiJson(`/api/auth/student/stats/${user.userId}`); const boxes = studentDashboard.querySelectorAll(".info-box strong");[d.applications, d.selected, d.internships, d.certificates].forEach((v, i) => { if (boxes[i]) boxes[i].textContent = v; }); } catch (e) { console.error(e); } })(); }

    // ---------------- FACULTY DASHBOARD ----------------
    const facultyInternshipsEl = $("facultyInternships");
    if (facultyInternshipsEl && location.pathname.endsWith("faculty-dashboard.html")) {
        const user = requireRole("faculty");
        if (!user) return;

        const closeFacultyModalSafe = () => {
            const backdrop = $("facultyModalBackdrop");
            if (backdrop) backdrop.style.display = "none";
        };
        window.closeFacultyModal = closeFacultyModalSafe;

        const renderMonitoring = (data, type, studentName) => {
            const fields = $("facultyModalFields");
            const form = $("facultyActionForm");
            if (!fields || !form) return;

            form.onsubmit = e => e.preventDefault();
            const saveBtn = form.querySelector('button[type="submit"]');
            if (saveBtn) saveBtn.style.display = "none";

            const attendance = data.attendance || [];
            const tasks = data.tasks || [];
            const progress = data.progress || [];
            const feedback = data.feedback || [];

            const present = attendance.filter(x => x.status === "PRESENT").length;
            const absent = attendance.filter(x => x.status === "ABSENT").length;
            const leave = attendance.filter(x => x.status === "LEAVE").length;
            const total = present + absent + leave;
            const attendancePercentage = total ? Math.round((present / total) * 100) : 0;
            const completedTasks = tasks.filter(x => ["COMPLETED", "APPROVED"].includes(x.task_status)).length;
            const taskProgress = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;
            const latestProgress = progress.length ? Number(progress[0].progress_percentage || 0) : taskProgress;

            fields.innerHTML = `
                <div style="padding:4px">
                    <p><strong>Student:</strong> ${escapeHtml(studentName)}</p>
                    <p><strong>Internship Type:</strong> ${type === "COLLEGE" ? "College" : "Self Found"}</p>
                    <hr>
                    <h3>Attendance</h3>
                    <p>Present: <strong>${present}</strong></p>
                    <p>Absent: <strong>${absent}</strong></p>
                    <p>Leave: <strong>${leave}</strong></p>
                    <p>Attendance Percentage: <strong>${attendancePercentage}%</strong></p>

                    <hr>
                    <h3>Company Assigned Tasks</h3>
                    <p>Total Tasks: <strong>${tasks.length}</strong></p>
                    <p>Completed/Approved: <strong>${completedTasks}</strong></p>
                    <p>Task Progress: <strong>${taskProgress}%</strong></p>
                    ${tasks.length ? `
                        <div style="max-height:190px;overflow-y:auto">
                            ${tasks.map(t => `
                                <div style="padding:10px;margin-bottom:8px;border:1px solid #e2e8f0;border-radius:8px">
                                    <strong>${escapeHtml(t.title || "Task")}</strong>
                                    <br>Status: ${escapeHtml(t.task_status || "PENDING")}
                                    ${t.task_date ? `<br>Task Date: ${escapeHtml(t.task_date)}` : ""}
                                    ${t.due_date ? `<br>Due Date: ${escapeHtml(t.due_date)}` : ""}
                                    ${t.company_feedback ? `<br>Company Feedback: ${escapeHtml(t.company_feedback)}` : ""}
                                </div>
                            `).join("")}
                        </div>
                    ` : `<p style="color:#64748b">No company tasks found.</p>`}

                    <hr>
                    <h3>Progress</h3>
                    <p>Latest Progress: <strong>${latestProgress}%</strong></p>
                    ${progress.length ? `
                        <div style="max-height:160px;overflow-y:auto">
                            ${progress.map(p => `
                                <div style="padding:10px;margin-bottom:8px;border:1px solid #e2e8f0;border-radius:8px">
                                    <strong>${escapeHtml(p.progress_date || "")}</strong>
                                    — ${escapeHtml(p.progress_percentage)}%
                                    ${p.work_summary ? `<br>Work: ${escapeHtml(p.work_summary)}` : ""}
                                    ${p.faculty_remarks ? `<br>Faculty Remarks: ${escapeHtml(p.faculty_remarks)}` : ""}
                                </div>
                            `).join("")}
                        </div>
                    ` : `<p style="color:#64748b">No progress records found.</p>`}

                    <hr>
                    <h3>Company Feedback</h3>
                    ${feedback.length ? `
                        <div style="max-height:160px;overflow-y:auto">
                            ${feedback.map(f => `
                                <div style="padding:10px;margin-bottom:8px;border:1px solid #e2e8f0;border-radius:8px">
                                    <strong>Rating: ${escapeHtml(f.rating)}/5</strong>
                                    <br>${escapeHtml(f.comments)}
                                    ${f.created_at ? `<br><small>${escapeHtml(f.created_at)}</small>` : ""}
                                </div>
                            `).join("")}
                        </div>
                    ` : `<p style="color:#64748b">No company feedback found.</p>`}
                </div>
            `;
        };

        window.openFacultyMonitoring = async (type, internshipId, studentId, studentName) => {
            const backdrop = $("facultyModalBackdrop");
            const title = $("facultyModalTitle");
            const fields = $("facultyModalFields");
            const form = $("facultyActionForm");

            if (!backdrop || !title || !fields || !form) {
                alert("Faculty monitoring modal not found.");
                return;
            }

            title.textContent = `Internship Monitoring — ${studentName}`;
            form.onsubmit = e => e.preventDefault();
            const saveBtn = form.querySelector('button[type="submit"]');
            if (saveBtn) saveBtn.style.display = "none";
            fields.innerHTML = `
                <p><strong>Student:</strong> ${escapeHtml(studentName)}</p>
                <p><strong>Internship Type:</strong> ${type === "COLLEGE" ? "College" : "Self Found"}</p>
                <hr>
                <p style="color:#64748b">Loading attendance, tasks, progress and company feedback...</p>
            `;
            backdrop.style.display = "flex";

            try {
                const url = `/api/auth/faculty/internship-monitoring/${encodeURIComponent(internshipId)}/${encodeURIComponent(studentId)}?userId=${encodeURIComponent(user.userId)}&type=${encodeURIComponent(type)}`;
                const data = await apiJson(url);
                renderMonitoring(data, type, studentName);
            } catch (err) {
                console.error("Faculty monitoring fetch failed:", err);
                fields.innerHTML = `
                    <p><strong>Student:</strong> ${escapeHtml(studentName)}</p>
                    <hr>
                    <p style="color:#dc2626"><strong>Failed to load monitoring data.</strong></p>
                    <p style="color:#64748b">${escapeHtml(err.message)}</p>
                `;
            }
        };

        (async () => {
            try {
                const d = await apiJson(`/api/auth/faculty/assigned-internships/${user.userId}`);
                const list = d.internships || [];

                const totalEl = $("facultyTotalInternships");
                const activeEl = $("facultyActiveInternships");
                const studentsEl = $("facultyTotalStudents");
                const tasksEl = $("facultyPendingTasks");

                if (totalEl) totalEl.textContent = list.length;
                if (activeEl) activeEl.textContent = list.filter(i => i.internship_status === "ONGOING" || i.type === "SELF_FOUND").length;
                if (studentsEl) studentsEl.textContent = list.length;
                if (tasksEl) tasksEl.textContent = "—";

                if (!list.length) {
                    facultyInternshipsEl.innerHTML = '<div class="empty">No internships assigned to you yet. Contact TNP to get assigned.</div>';
                    const studentsGrid = $("facultyStudents");
                    if (studentsGrid) studentsGrid.innerHTML = '<div class="empty">No students under your supervision yet.</div>';
                    return;
                }

                facultyInternshipsEl.innerHTML = list.map(i => `
                    <div class="item">
                        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:8px">
                            <h3 style="margin:0;flex:1">${escapeHtml(i.internship_title)}</h3>
                            <span style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:${i.type === "COLLEGE" ? "#dbeafe" : "#fef3c7"};color:${i.type === "COLLEGE" ? "#1d4ed8" : "#b45309"}">
                                ${i.type === "COLLEGE" ? "College" : "Self Found"}
                            </span>
                        </div>
                        <p><strong>Company:</strong> ${escapeHtml(i.company_name)}</p>
                        <p><strong>Student:</strong> ${escapeHtml(i.student_name)} (${escapeHtml(i.enrollment_no)})</p>
                        <p><strong>Role:</strong> ${escapeHtml(i.role)}</p>
                        <p><strong>Location:</strong> ${escapeHtml(i.location)} | <strong>Mode:</strong> ${escapeHtml(i.work_mode)}</p>
                        <p><strong>Duration:</strong> ${escapeHtml(i.start_date)} → ${escapeHtml(i.end_date)}</p>
                        <button type="button" class="secondary faculty-monitor-btn"
                            data-type="${escapeHtml(i.type)}"
                            data-internship-id="${i.type === "COLLEGE" ? i.internship_id : i.self_found_internship_id}"
                            data-student-id="${i.student_id}"
                            data-student-name="${escapeHtml(i.student_name)}">
                            View Monitoring
                        </button>
                    </div>
                `).join("");

                const studentsGrid = $("facultyStudents");
                if (studentsGrid) {
                    studentsGrid.innerHTML = list.map(i => `
                        <div class="student-card">
                            <h3>${escapeHtml(i.student_name)}</h3>
                            <p class="muted">${escapeHtml(i.enrollment_no)}</p>
                            <div class="metrics">
                                <div class="metric"><small>Type</small><strong>${i.type === "COLLEGE" ? "College" : "Self Found"}</strong></div>
                                <div class="metric"><small>Start</small><strong>${escapeHtml(i.start_date)}</strong></div>
                                <div class="metric"><small>End</small><strong>${escapeHtml(i.end_date)}</strong></div>
                            </div>
                            <p style="margin:6px 0;color:#64748b;font-size:14px"><strong>Company:</strong> ${escapeHtml(i.company_name)}</p>
                            <p style="margin:6px 0;color:#64748b;font-size:14px"><strong>Internship:</strong> ${escapeHtml(i.internship_title)}</p>
                            <div class="actions">
                                <button type="button" class="secondary faculty-monitor-btn"
                                    data-type="${escapeHtml(i.type)}"
                                    data-internship-id="${i.type === "COLLEGE" ? i.internship_id : i.self_found_internship_id}"
                                    data-student-id="${i.student_id}"
                                    data-student-name="${escapeHtml(i.student_name)}">
                                    View Monitoring
                                </button>
                            </div>
                        </div>
                    `).join("");
                }

                document.querySelectorAll(".faculty-monitor-btn").forEach(btn => {
                    btn.addEventListener("click", () => {
                        window.openFacultyMonitoring(
                            btn.dataset.type,
                            Number(btn.dataset.internshipId),
                            Number(btn.dataset.studentId),
                            btn.dataset.studentName
                        );
                    });
                });
            } catch (err) {
                facultyInternshipsEl.innerHTML = `<div class="empty">Unable to load internships: ${escapeHtml(err.message)}</div>`;
                const studentsGrid = $("facultyStudents");
                if (studentsGrid) studentsGrid.innerHTML = `<div class="empty">Unable to load students: ${escapeHtml(err.message)}</div>`;
            }
        })();

        const modalBackdrop = $("facultyModalBackdrop");
        if (modalBackdrop) {
            modalBackdrop.addEventListener("click", e => {
                if (e.target === modalBackdrop) closeFacultyModalSafe();
            });
        }
    }

})();

