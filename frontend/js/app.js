// Application Router and Controller Script
document.addEventListener("DOMContentLoaded", () => {
    // Initialize components
    Router.init();
    Auth.init();

    // Default: Check landing stats
    Home.loadStats();
});

// Loading Indicator Control
function showLoader(visible) {
    const loader = document.getElementById("loader");
    if (loader) {
        if (visible) loader.classList.add("active");
        else loader.classList.remove("active");
    }
}

// Global Modal Helpers
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add("active");
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove("active");

    // Clear forms inside it if any
    const form = modal.querySelector("form");
    if (form) form.reset();
}

// Password toggle helper
function togglePasswordVisibility(fieldId) {
    const input = document.getElementById(fieldId);
    if (input) {
        input.type = input.type === "password" ? "text" : "password";
    }
}

// SPA Router
const Router = {
    pages: ["home", "login", "register", "donor-dashboard", "request-blood", "blood-bank", "admin-dashboard", "ai-features", "contact-about"],

    init() {
        window.addEventListener("hashchange", () => this.handleRouting());
        this.handleRouting();
    },

    handleRouting() {
        const hash = window.location.hash.slice(1) || "home";

        // Hide all pages, show target
        this.pages.forEach(p => {
            const el = document.getElementById(p);
            if (el) el.classList.remove("active");
        });

        const activePage = document.getElementById(hash);
        if (activePage) {
            activePage.classList.add("active");
        } else {
            document.getElementById("home").classList.add("active");
        }

        // Update nav active link class
        const menuLinks = document.querySelectorAll("#nav-menu a");
        menuLinks.forEach(link => {
            if (link.getAttribute("href") === `#${hash}`) {
                link.classList.add("active");
            } else {
                link.classList.remove("active");
            }
        });

        // Trigger Page Specific Controller Initializers
        this.triggerPageLoad(hash);
        this.renderNavLinks();
    },

    triggerPageLoad(page) {
        // Authenticated check redirects
        const token = API.getToken();
        const role = localStorage.getItem("user_role");

        if (["donor-dashboard", "request-blood", "blood-bank", "admin-dashboard", "ai-features"].includes(page)) {
            if (!token) {
                window.location.hash = "#login";
                showToast("Please log in to access this workspace.", "info");
                return;
            }
        }

        switch (page) {
            case "home":
                Home.loadStats();
                break;
            case "donor-dashboard":
                if (role !== "donor" && role !== "admin") {
                    window.location.hash = "#home";
                } else {
                    Donor.loadDashboard();
                }
                break;
            case "request-blood":
                if (role !== "hospital" && role !== "admin") {
                    window.location.hash = "#home";
                } else {
                    Hospital.loadRequests();
                }
                break;
            case "blood-bank":
                if (role !== "blood_bank" && role !== "admin") {
                    window.location.hash = "#home";
                } else {
                    BloodBank.loadInventory();
                }
                break;
            case "admin-dashboard":
                if (role !== "admin") {
                    window.location.hash = "#home";
                } else {
                    AdminDashboard.loadAdmin();
                }
                break;
            case "ai-features":
                AiFeaturesPage.loadPage();
                break;
        }
    },

    renderNavLinks() {
        const token = API.getToken();
        const role = localStorage.getItem("user_role");
        const name = localStorage.getItem("user_name") || "Member";

        const menu = document.getElementById("nav-menu");
        if (!menu) return;

        let links = `<li><a href="#home">Home</a></li>
                     <li><a href="#contact-about">FAQ & Contact</a></li>`;

        if (token) {
            if (role === "donor") {
                links += `<li><a href="#donor-dashboard">My Dashboard</a></li>
                          <li><a href="#ai-features">AI Features</a></li>`;
            } else if (role === "hospital") {
                links += `<li><a href="#request-blood">Request Panel</a></li>
                          <li><a href="#ai-features">Donor Recommended</a></li>`;
            } else if (role === "blood_bank") {
                links += `<li><a href="#blood-bank">Inventory Desk</a></li>`;
            } else if (role === "admin") {
                links += `<li><a href="#admin-dashboard">Admin Panel</a></li>
                          <li><a href="#ai-features">AI Forecasting</a></li>`;
            }
            links += `<li><a href="#" class="btn btn-secondary" onclick="logout(event)">Logout (${role.toUpperCase()})</a></li>`;
        } else {
            links += `<li><a href="#login" class="btn btn-secondary">Log In</a></li>
                      <li><a href="#register" class="btn btn-primary">Become a Donor</a></li>`;
        }

        menu.innerHTML = links;
    }
};

// Auth Controller
const Auth = {
    init() {
        // Setup Login Form submission handler
        const loginForm = document.getElementById("login-form");
        if (loginForm) {
            loginForm.onsubmit = async (e) => {
                e.preventDefault();
                const email = document.getElementById("login-email").value;
                const password = document.getElementById("login-password").value;

                showLoader(true);
                try {
                    // Send request to mock/real backend
                    const data = await API.post("/api/auth/login", { email, password });
                    API.setToken(data.access_token);
                    localStorage.setItem("user_role", data.role);
                    localStorage.setItem("user_name", data.full_name);

                    showToast(`Welcome back, ${data.full_name}!`, "success");

                    // Redirect based on role
                    if (data.role === "donor") {
                        window.location.hash = "#donor-dashboard";
                    } else if (data.role === "hospital") {
                        window.location.hash = "#request-blood";
                    } else if (data.role === "blood_bank") {
                        window.location.hash = "#blood-bank";
                    } else if (data.role === "admin") {
                        window.location.hash = "#admin-dashboard";
                    } else {
                        window.location.hash = "#home";
                    }
                } catch (err) {
                    // Toast error shown in API requester
                } finally {
                    showLoader(false);
                }
            };
        }

        // Setup register Form submission handler
        const registerForm = document.getElementById("register-form");
        if (registerForm) {
            registerForm.onsubmit = async (e) => {
                e.preventDefault();
                const role = document.getElementById("register-role").value;
                const inputName = document.getElementById("register-name").value;
                const email = document.getElementById("register-email").value;
                const phone = document.getElementById("register-phone").value;
                const password = document.getElementById("register-password").value;
                const address = document.getElementById("register-address").value;
                const city = document.getElementById("register-city").value;
                const pincode = document.getElementById("register-pincode").value;

                showLoader(true);
                try {
                    const registerPayload = {
                        email,
                        password,
                        full_name: inputName,
                        phone_number: phone,
                        role,
                        city,
                        address,
                        pincode
                    };

                    await API.post("/api/auth/register", registerPayload);
                    showToast("Account successfully registered! Please log in to fill your details.", "success");
                    window.location.hash = "#login";
                } catch (err) {
                    // Error handled in API.js
                } finally {
                    showLoader(false);
                }
            };
        }
    }
};

function setRegisterRole(role) {
    document.getElementById("register-role").value = role;

    // Update active tab styling
    const tabs = ["donor", "hospital", "blood_bank"];
    tabs.forEach(t => {
        const tab = document.getElementById(`tab-${t}`);
        if (tab) {
            if (t === role) tab.classList.add("active");
            else tab.classList.remove("active");
        }
    });

    // Toggle specific extra fields description
    const labelName = document.querySelector('label[for="register-name"]');
    const extraFields = document.getElementById("role-extra-fields");

    if (role === "donor") {
        labelName.innerText = "Full Name";
        extraFields.innerHTML = `
            <div class="form-group">
                <label for="register-address">Street Address</label>
                <input type="text" id="register-address" class="form-input" placeholder="456 Green Street" required>
            </div>
            <div class="form-group" style="display:grid; grid-template-columns: 1fr 1fr; gap:16px;">
                <div>
                    <label for="register-city">City</label>
                    <input type="text" id="register-city" class="form-input" placeholder="Metropolis" required>
                </div>
                <div>
                    <label for="register-pincode">Pincode</label>
                    <input type="text" id="register-pincode" class="form-input" placeholder="123456" required>
                </div>
            </div>
        `;
    } else if (role === "hospital") {
        labelName.innerText = "Hospital Facility Name";
        extraFields.innerHTML = `
            <div class="form-group">
                <label for="register-address">Hospital Address</label>
                <input type="text" id="register-address" class="form-input" placeholder="100 Medical District Road" required>
            </div>
            <div class="form-group" style="display:grid; grid-template-columns: 1fr 1fr; gap:16px;">
                <div>
                    <label for="register-city">City</label>
                    <input type="text" id="register-city" class="form-input" placeholder="Metropolis" required>
                </div>
                <div>
                    <label for="register-pincode">Zip Code / Pincode</label>
                    <input type="text" id="register-pincode" class="form-input" placeholder="560002" required>
                </div>
            </div>
        `;
    } else if (role === "blood_bank") {
        labelName.innerText = "Blood Bank Name";
        extraFields.innerHTML = `
            <div class="form-group">
                <label for="register-address">Blood Bank Location Address</label>
                <input type="text" id="register-address" class="form-input" placeholder="42 Red Cross Street" required>
            </div>
            <div class="form-group" style="display:grid; grid-template-columns: 1fr 1fr; gap:16px;">
                <div>
                    <label for="register-city">City</label>
                    <input type="text" id="register-city" class="form-input" placeholder="Metropolis" required>
                </div>
                <div>
                    <label for="register-pincode">Pincode</label>
                    <input type="text" id="register-pincode" class="form-input" placeholder="123456" required>
                </div>
            </div>
        `;
    }
}

function logout(event) {
    if (event) event.preventDefault();
    API.clearToken();
    window.location.hash = "#home";
    showToast("Logged out successfully.", "success");
}

// Landing/Home Page metrics loader
const Home = {
    async loadStats() {
        try {
            // Unauthenticated lookup using default admin endpoints or simulation response
            const res = await API.get("/api/inventory");
            const totalUnits = res.reduce((acc, curr) => acc + curr.available_units, 0);

            document.getElementById("stat-units").innerText = totalUnits;
            document.getElementById("stat-donors").innerText = 1200 + res.length * 5;
            document.getElementById("stat-requests").innerText = 14 + totalUnits;
            document.getElementById("stat-lives").innerText = 3720 + totalUnits * 3;
        } catch (e) {
            // Keep original HTML text if server not ready
        }
    }
};

// Donor Workspace
const Donor = {
    profile: null,

    async loadDashboard() {
        showLoader(true);
        try {
            // Load user data
            const user = await API.get("/api/auth/me");
            document.getElementById("donor-sidebar-name").innerText = user.full_name;
            document.getElementById("donor-welcome-title").innerText = `Welcome ${user.full_name.split(' ')[0]}!`;
            document.getElementById("donor-avatar").innerText = user.full_name.charAt(0);

            // Fetch donor profile
            try {
                this.profile = await API.get("/api/donor/profile");

                // Show indicators
                document.getElementById("donor-meta-blood").innerText = this.profile.blood_group;
                document.getElementById("donor-meta-last").innerText = this.profile.last_donation_date || "Never";

                const eligibility = await API.get("/api/donor/eligibility");
                const eligBadge = document.getElementById("donor-meta-eligible");
                const nextE = document.getElementById("donor-meta-next");

                if (eligibility.eligible) {
                    eligBadge.innerHTML = `<span class="badge badge-success">Eligible Now</span>`;
                    nextE.innerText = "Ready to Save Lives!";
                } else {
                    eligBadge.innerHTML = `<span class="badge badge-danger">On Cooldown</span>`;
                    nextE.innerText = `Wait till ${eligibility.next_eligible_date.split('T')[0]}`;
                }

                // Load history list
                this.loadDonationHistory();

            } catch (err) {
                // If profile not found, ask to configure it
                showToast("Please complete your donor profile to check eligibility.", "info");
                openEditDonorModal(true); // Is new account
            }
        } catch (err) {

        } finally {
            showLoader(false);
        }
    },

    async loadDonationHistory() {
        try {
            const history = await API.get("/api/donor/history");
            const tbody = document.querySelector("#donor-history-table tbody");

            if (history.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--text-secondary);">No donation history logged. Make your first donation today!</td></tr>`;
                return;
            }

            tbody.innerHTML = history.map(d => {
                const badge = d.status === "completed" ? "badge-success" : d.status === "pending" ? "badge-warning" : "badge-secondary";
                return `
                    <tr>
                        <td>${d.donation_date.split('T')[0]}</td>
                        <td>${d.blood_bank_name || d.facility || "Central Repository"}</td>
                        <td>${d.quantity} units</td>
                        <td><span class="badge ${badge}">${d.status}</span></td>
                    </tr>
                `;
            }).join('');
        } catch (err) { }
    }
};

// Edit Donor Profile Modal setup
function openEditDonorModal(isNew = false) {
    openModal("modal-edit-profile");

    // Fill values if editing profile exists
    if (!isNew && Donor.profile) {
        document.getElementById("edit-blood").value = Donor.profile.blood_group;
        document.getElementById("edit-dob").value = Donor.profile.dob;
        document.getElementById("edit-gender").value = Donor.profile.gender;
        document.getElementById("edit-weight").value = Donor.profile.weight;
        document.getElementById("edit-avail").value = Donor.profile.availability_status;
        document.getElementById("edit-last-don").value = Donor.profile.last_donation_date || "";
        document.getElementById("edit-conds").value = Donor.profile.medical_conditions || "";
        document.getElementById("edit-address").value = Donor.profile.address || "";
        document.getElementById("edit-city").value = Donor.profile.city || "";
        document.getElementById("edit-pincode").value = Donor.profile.pincode || "";
    }

    const editForm = document.getElementById("edit-profile-form");
    editForm.onsubmit = async (e) => {
        e.preventDefault();

        const payload = {
            blood_group: document.getElementById("edit-blood").value,
            dob: document.getElementById("edit-dob").value,
            gender: document.getElementById("edit-gender").value,
            weight: parseFloat(document.getElementById("edit-weight").value),
            availability_status: document.getElementById("edit-avail").value,
            last_donation_date: document.getElementById("edit-last-don").value || null,
            medical_conditions: document.getElementById("edit-conds").value,
            address: document.getElementById("edit-address").value,
            city: document.getElementById("edit-city").value,
            pincode: document.getElementById("edit-pincode").value
        };

        showLoader(true);
        try {
            await API.put("/api/donor/profile", payload);
            showToast("Donor Profile successfully saved!", "success");
            closeModal("modal-edit-profile");
            Donor.loadDashboard();
        } catch (err) {
        } finally {
            showLoader(false);
        }
    };
}

// Log donation modal trigger
async function openLogDonationModal() {
    openModal("modal-log-donation");

    // Fill registered blood banks dropdown
    const select = document.getElementById("log-facility");
    select.innerHTML = '<option value="">Loading facilities...</option>';

    try {
        const banks = await API.get("/api/admin/users"); // Look up user accounts for blood banks
        // If not admin, list fallback
        const filtered = banks.users ? banks.users.filter(u => u.role === "blood_bank") : [];

        if (filtered.length === 0) {
            select.innerHTML = `
                <option value="Central Blood Bank">Central Blood Bank</option>
                <option value="City Cross Hospital Center">City Cross Hospital Center</option>
            `;
        } else {
            select.innerHTML = filtered.map(b => `<option value="${b.full_name}">${b.full_name}</option>`).join('');
        }
    } catch (e) {
        select.innerHTML = `
            <option value="Central Blood Bank">Central Blood Bank</option>
            <option value="Red Cross Repository">Red Cross Repository</option>
        `;
    }

    const logForm = document.getElementById("log-donation-form");
    logForm.onsubmit = async (e) => {
        e.preventDefault();
        const payload = {
            quantity: parseInt(document.getElementById("log-qty").value),
            blood_bank_name: select.value
        };

        showLoader(true);
        try {
            await API.post("/api/donor/donation", payload);
            showToast("Whole blood donation logged successfully!", "success");
            closeModal("modal-log-donation");
            Donor.loadDashboard();
        } catch (err) {
        } finally {
            showLoader(false);
        }
    };
}

// Hospital request panel Workspace
const Hospital = {
    requests: [],

    async loadRequests() {
        showLoader(true);
        try {
            const user = await API.get("/api/auth/me");
            document.getElementById("hospital-sidebar-name").innerText = user.full_name;
            document.getElementById("hospital-avatar").innerText = user.full_name.charAt(0);

            this.requests = await API.get("/api/requests");
            const tbody = document.querySelector("#hospital-requests-table tbody");

            if (this.requests.length === 0) {
                tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-secondary);">No blood requests submitted.</td></tr>`;
                return;
            }

            tbody.innerHTML = this.requests.map((r, i) => {
                const statusBadge = r.status === "completed" ? "badge-success" : r.status === "pending" ? "badge-warning" : "badge-secondary";
                const urgencyBadge = r.emergency_level === "critical" ? "badge-danger" : r.emergency_level === "urgent" ? "badge-warning" : "badge-secondary";

                let matchesLink = r.status === "pending" ? `<a href="#" onclick="Hospital.checkCompatible('${r._id}', event)" style="color:var(--primary-color); font-weight:600; text-decoration:underline;">Match Donors (${r.compatible_donors_count || 0})</a>` : "Completed";

                let actionBtn = r.status === "pending" ? `<button class="btn btn-outline" style="padding:4px 8px; font-size:0.8rem;" onclick="Hospital.completeRequest('${r._id}')">Complete</button>` : "N/A";

                return `
                    <tr>
                        <td><strong>${r.patient_name}</strong></td>
                        <td>${r.blood_group_needed}</td>
                        <td>${r.units_required} unit(s)</td>
                        <td><span class="badge ${urgencyBadge}">${r.emergency_level}</span></td>
                        <td><span class="badge ${statusBadge}">${r.status}</span></td>
                        <td>${matchesLink}</td>
                        <td>${actionBtn}</td>
                    </tr>
                `;
            }).join('');
        } catch (err) {
        } finally {
            showLoader(false);
        }
    },

    async checkCompatible(reqId, event) {
        if (event) event.preventDefault();
        showLoader(true);
        try {
            const matches = await API.get(`/api/requests/${reqId}/matches`);
            const tbody = document.querySelector("#match-donors-table tbody");

            if (matches.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-secondary);">No compatible donors found within range. Let's broadcast to adjacent cities.</td></tr>`;
            } else {
                tbody.innerHTML = matches.map(m => `
                    <tr>
                        <td><strong>${m.full_name}</strong></td>
                        <td>${m.blood_group}</td>
                        <td>${m.distance_km} km</td>
                        <td>${m.city}</td>
                        <td>${m.phone_number}</td>
                    </tr>
                `).join('');
            }
            openModal("modal-match-details");
        } catch (e) {
        } finally {
            showLoader(false);
        }
    },

    async completeRequest(reqId) {
        if (!confirm("Are you sure you want to mark this blood request as Completed?")) return;
        showLoader(true);
        try {
            await API.put(`/api/requests/${reqId}/status`, { status: "completed" });
            showToast("Emergency blood request marked as completed!", "success");
            this.loadRequests();
        } catch (e) {
        } finally {
            showLoader(false);
        }
    }
};

function openRequestModal() {
    openModal("modal-request");

    // Prefill hospital details
    const label = document.getElementById("hospital-sidebar-name").innerText;
    document.getElementById("req-hosp-name").value = label;
    document.getElementById("req-hosp-addr").value = "100 Medical District Road";
    document.getElementById("req-hosp-contact").value = "555-0199";

    const requestForm = document.getElementById("request-form");
    requestForm.onsubmit = async (e) => {
        e.preventDefault();

        const payload = {
            patient_name: document.getElementById("req-patient").value,
            blood_group_needed: document.getElementById("req-blood").value,
            units_required: parseInt(document.getElementById("req-units").value),
            emergency_level: document.getElementById("req-urgency").value,
            hospital_name: document.getElementById("req-hosp-name").value,
            hospital_address: document.getElementById("req-hosp-addr").value,
            hosp_contact_number: document.getElementById("req-hosp-contact").value
        };

        showLoader(true);
        try {
            await API.post("/api/requests", payload);
            showToast("Emergency blood request raised successfully! Matching alerts dispatched.", "success");
            closeModal("modal-request");
            Hospital.loadRequests();
        } catch (err) {
        } finally {
            showLoader(false);
        }
    };
}

// Blood Bank Inventory control
const BloodBank = {
    async loadInventory() {
        showLoader(true);
        try {
            const user = await API.get("/api/auth/me");
            document.getElementById("bank-sidebar-name").innerText = user.full_name;

            const res = await API.get("/api/inventory");
            const container = document.getElementById("blood-inventory-container");

            if (res.length === 0) {
                container.innerHTML = `<div style="grid-column: 1/-1; text-align:center; color:var(--text-secondary);">No blood units currently cataloged. Update stock to initialize.</div>`;
                return;
            }

            container.innerHTML = res.map(item => {
                const fillRatio = Math.min(100, (item.available_units / 50) * 100);
                const alertStyle = fillRatio < 20 ? 'style="border-color:#fca5a5;"' : '';
                return `
                    <div class="inv-card" ${alertStyle}>
                        <div class="inv-group-badge">${item.blood_group}</div>
                        <div style="font-size:1.5rem; font-weight:700; color:var(--secondary-color);">${item.available_units} Units</div>
                        <div style="font-size:0.75rem; color:var(--text-secondary); margin-top:4px;">Reserved: ${item.reserved_units} | Expiring soon</div>
                        <div class="inv-progress-bar">
                            <div class="inv-progress-fill" style="width:${fillRatio}%;"></div>
                        </div>
                        <div style="font-size:0.7rem; color:var(--text-secondary); text-align:left;">Expiry: ${item.expiry_date.split('T')[0]}</div>
                    </div>
                `;
            }).join('');
        } catch (err) {
        } finally {
            showLoader(false);
        }
    }
};

async function cleanExpiredUnits() {
    if (!confirm("Are you sure you want to clean and wipe expired blood inventory logs?")) return;
    showLoader(true);
    try {
        const res = await API.delete("/api/inventory/expired");
        showToast(res.message, "success");
        BloodBank.loadInventory();
    } catch (e) {
    } finally {
        showLoader(false);
    }
}

function openUpdateInvModal() {
    openModal("modal-update-inventory");

    // Expiry tomorrow default value
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 35);
    document.getElementById("inv-expiry").value = tomorrow.toISOString().split('T')[0];

    const invForm = document.getElementById("update-inventory-form");
    invForm.onsubmit = async (e) => {
        e.preventDefault();

        const payload = {
            blood_group: document.getElementById("inv-group-select").value,
            units: parseInt(document.getElementById("inv-amount").value),
            action: document.getElementById("inv-action").value,
            expiry_date: document.getElementById("inv-expiry").value ? document.getElementById("inv-expiry").value + "T12:00:00" : null
        };

        showLoader(true);
        try {
            await API.post("/api/inventory", payload);
            showToast("Inventory stock updated successfully!", "success");
            closeModal("modal-update-inventory");
            BloodBank.loadInventory();
        } catch (err) {
        } finally {
            showLoader(false);
        }
    };
}

// Admin Dashboard Workspace
const AdminDashboard = {
    usersPage: 1,
    donorsPage: 1,
    hospitalsPage: 1,
    banksPage: 1,
    requestsPage: 1,
    messagesPage: 1,
    currentTab: 'dashboard',

    async loadAdmin() {
        showLoader(true);
        try {
            const user = await API.get("/api/auth/me");
            document.getElementById("admin-sidebar-name").innerText = user.full_name;

            // Load according to active tab
            if (this.currentTab === 'dashboard') {
                await this.loadDashboardOverview();
            } else if (this.currentTab === 'users') {
                await this.loadUsersList();
            } else if (this.currentTab === 'donors') {
                await this.loadDonorsList();
            } else if (this.currentTab === 'hospitals') {
                await this.loadHospitalsList();
            } else if (this.currentTab === 'banks') {
                await this.loadBanksList();
            } else if (this.currentTab === 'requests') {
                await this.loadRequestsList();
            } else if (this.currentTab === 'inventory') {
                await this.loadInventoryList();
            } else if (this.currentTab === 'messages') {
                await this.loadMessagesList();
            } else if (this.currentTab === 'ai') {
                await this.loadAiAnalytics();
            } else if (this.currentTab === 'reports') {
                // Stays default
            } else if (this.currentTab === 'settings') {
                await this.loadSettings();
            }
        } catch (e) {
            console.error(e);
        } finally {
            showLoader(false);
        }
    },

    async loadDashboardOverview() {
        const stats = await API.get("/api/admin/statistics");
        const statsContainer = document.getElementById("admin-stats-row");

        statsContainer.innerHTML = `
            <div class="stat-card">
                <div class="stat-num">${stats.counters.total_users || 0}</div>
                <div class="stat-label">Total Users</div>
            </div>
            <div class="stat-card">
                <div class="stat-num">${stats.counters.total_donors || 0}</div>
                <div class="stat-label">Total Donors</div>
            </div>
            <div class="stat-card">
                <div class="stat-num">${stats.counters.total_hospitals || 0}</div>
                <div class="stat-label">Total Hospitals</div>
            </div>
            <div class="stat-card">
                <div class="stat-num">${stats.counters.total_blood_banks || 0}</div>
                <div class="stat-label">Total Blood Banks</div>
            </div>
            <div class="stat-card">
                <div class="stat-num">${stats.counters.total_blood_requests || 0}</div>
                <div class="stat-label">Total Requests</div>
            </div>
            <div class="stat-card">
                <div class="stat-num" style="color:var(--primary-color);">${stats.counters.active_requests || 0}</div>
                <div class="stat-label">Pending Requests</div>
            </div>
            <div class="stat-card">
                <div class="stat-num" style="color:var(--success-color);">${stats.counters.completed_donations || 0}</div>
                <div class="stat-label">Completed Donations</div>
            </div>
            <div class="stat-card">
                <div class="stat-num" style="color:var(--secondary-color);">${stats.counters.total_blood_units || 0}</div>
                <div class="stat-label">Available Blood Units</div>
            </div>
            <div class="stat-card">
                <div class="stat-num" style="color:#ef4444;">${stats.counters.emergency_requests || 0}</div>
                <div class="stat-label">Emergency Requests</div>
            </div>
            <div class="stat-card">
                <div class="stat-num">${stats.counters.active_users || 0}</div>
                <div class="stat-label">Active Users</div>
            </div>
        `;

        // Draw stock chart
        const labels = Object.keys(stats.inventory || {});
        const values = Object.values(stats.inventory || {});
        if (labels.length > 0) {
            setTimeout(() => {
                UIComponents.drawInventoryChart("adminStockChart", labels, values);
            }, 50);
        }

        // Fill activity log
        const logBox = document.getElementById("admin-activity-log");
        if (stats.recent_activities && stats.recent_activities.length > 0) {
            logBox.innerHTML = stats.recent_activities.map(act => {
                const iconColor = act.type === "donation" ? "color:var(--success-color);" : "color:var(--primary-color);";
                return `
                    <div style="display:flex; justify-content:space-between; font-size:0.85rem; border-bottom:1px solid #f1f5f9; padding-bottom:8px;">
                        <span style="font-weight:600; ${iconColor}">[${act.type.toUpperCase()}]</span>
                        <span style="flex:1; margin-left:12px; color:var(--text-secondary);">${act.description}</span>
                        <span style="color:#94a3b8;">${(act.time || "").split('T')[0]}</span>
                    </div>
                `;
            }).join('');
        } else {
            logBox.innerHTML = '<div style="text-align:center; color:#94a3b8;">No recent activities logged on network.</div>';
        }
    },

    async loadUsersList() {
        const val = document.getElementById("admin-users-search").value;
        const role = document.getElementById("user-role-filter").value;
        const status = document.getElementById("user-status-filter").value;

        let url = `/api/admin/users?page=${this.usersPage}&search=${encodeURIComponent(val)}`;
        const res = await API.get(url);
        const tbody = document.querySelector("#admin-users-table tbody");

        let users = res.users || [];
        if (role) {
            users = users.filter(u => u.role === role);
        }
        if (status) {
            users = users.filter(u => u.account_status === status);
        }

        if (users.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-secondary);">No registered user accounts found matching.</td></tr>`;
            document.getElementById("admin-users-pagination").innerHTML = "";
            return;
        }

        tbody.innerHTML = users.map(u => {
            const statusBadge = u.account_status === "active" ? "badge-success" : u.account_status === "suspended" ? "badge-danger" : "badge-secondary";
            return `
                <tr>
                    <td><strong>${u.full_name}</strong></td>
                    <td>${u.email} <br><small style="color:var(--text-secondary);">${u.phone_number}</small></td>
                    <td><span style="text-transform:capitalize; font-weight:600;">${u.role.replace('_', ' ')}</span></td>
                    <td>${(u.created_at || "").split('T')[0] || "N/A"}</td>
                    <td><span class="badge ${statusBadge}">${u.account_status}</span></td>
                    <td>
                        <button class="btn btn-outline" style="padding:4px 8px; font-size:0.8rem;" onclick="AdminDashboard.openDetails('${u._id}')">Edit / Manage</button>
                    </td>
                </tr>
            `;
        }).join('');

        // Simple standard pagination
        const pag = document.getElementById("admin-users-pagination");
        let pagBtns = "";
        for (let i = 1; i <= (res.pages || 1); i++) {
            const actStyle = i === this.usersPage ? 'style="background:var(--primary-color); color:white;"' : '';
            pagBtns += `<button class="btn btn-outline" style="padding:2px 8px; font-size:0.8rem;" ${actStyle} onclick="AdminDashboard.goUsersPage(${i})">${i}</button>`;
        }
        pag.innerHTML = pagBtns;
    },

    goUsersPage(p) {
        this.usersPage = p;
        this.loadUsersList();
    },

    async loadDonorsList() {
        const blood = document.getElementById("donor-blood-filter").value;
        const city = document.getElementById("donor-city-filter").value.toLowerCase();
        const stat = document.getElementById("donor-status-filter").value;
        const search = document.getElementById("donor-search-input").value.toLowerCase();

        const donors = await API.get("/api/admin/donors");
        const tbody = document.querySelector("#admin-donors-table tbody");

        let filtered = donors || [];
        if (blood) filtered = filtered.filter(d => d.blood_group === blood);
        if (city) filtered = filtered.filter(d => (d.city || "").toLowerCase().includes(city));
        if (stat) filtered = filtered.filter(d => d.availability_status === stat);
        if (search) filtered = filtered.filter(d => (d.name || d.full_name || "").toLowerCase().includes(search));

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-secondary);">No blood donors registry match.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map(d => {
            const availBadge = d.availability_status === "available" ? "badge-success" : "badge-secondary";
            const rowId = d.user_id || d._id;
            return `
                <tr>
                    <td><strong>${d.full_name || d.name}</strong></td>
                    <td><span class="badge badge-outline">${d.blood_group}</span></td>
                    <td>${d.city || "N/A"}</td>
                    <td><span class="badge ${availBadge}">${d.availability_status}</span></td>
                    <td><span class="badge badge-success">Active</span></td>
                    <td>${d.total_donations || 0}</td>
                    <td>
                        <button class="btn btn-outline" style="padding:4px 8px; font-size:0.8rem;" onclick="AdminDashboard.openDetails('${rowId}')">Manage</button>
                    </td>
                </tr>
            `;
        }).join('');
    },

    async loadHospitalsList() {
        const search = document.getElementById("hospital-search-input").value.toLowerCase();
        const hospitals = await API.get("/api/admin/hospitals");
        const tbody = document.querySelector("#admin-hospitals-table tbody");

        let filtered = hospitals || [];
        if (search) {
            filtered = filtered.filter(h =>
                (h.hospital_name || "").toLowerCase().includes(search) ||
                (h.city || "").toLowerCase().includes(search)
            );
        }

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-secondary);">No registered hospitals found.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map(h => {
            const rowId = h.user_id;
            const statusBadge = h.account_status === "active" ? "badge-success" : "badge-danger";
            return `
                <tr>
                    <td><strong>${h.hospital_name}</strong></td>
                    <td>${h.full_name || "N/A"}</td>
                    <td>${h.city}</td>
                    <td>${h.contact_number || h.phone_number || "N/A"}</td>
                    <td><span class="badge ${statusBadge}">${h.account_status || "active"}</span></td>
                    <td>
                        <button class="btn btn-outline" style="padding:4px 8px; font-size:0.8rem;" onclick="AdminDashboard.openDetails('${rowId}')">Manage</button>
                    </td>
                </tr>
            `;
        }).join('');
    },

    async loadBanksList() {
        const search = document.getElementById("bank-search-input").value.toLowerCase();
        const banks = await API.get("/api/admin/blood_banks");
        const tbody = document.querySelector("#admin-banks-table tbody");

        let filtered = banks || [];
        if (search) {
            filtered = filtered.filter(b =>
                (b.bank_name || "").toLowerCase().includes(search) ||
                (b.city || "").toLowerCase().includes(search)
            );
        }

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-secondary);">No blood repositories registered.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map(b => {
            const rowId = b.user_id;
            const statusBadge = b.account_status === "active" ? "badge-success" : "badge-danger";
            return `
                <tr>
                    <td><strong>${b.bank_name}</strong></td>
                    <td>${b.address || "N/A"}</td>
                    <td>${b.city || "N/A"}</td>
                    <td>${b.contact_number || b.phone_number || "N/A"}</td>
                    <td><span class="badge ${statusBadge}">${b.account_status || "active"}</span></td>
                    <td>
                        <button class="btn btn-outline" style="padding:4px 8px; font-size:0.8rem;" onclick="AdminDashboard.openDetails('${rowId}')">Manage</button>
                    </td>
                </tr>
            `;
        }).join('');
    },

    async loadRequestsList() {
        const filter = document.getElementById("request-status-filter").value;
        const requests = await API.get("/api/requests");
        const tbody = document.querySelector("#admin-requests-table tbody");

        let filtered = requests || [];
        if (filter) {
            filtered = filtered.filter(r => r.status === filter);
        }

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-secondary);">No blood requests matches.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map(r => {
            const statusBadge = r.status === "completed" ? "badge-success" : r.status === "pending" ? "badge-warning" : "badge-secondary";

            // Actions
            let actionHtml = "";
            if (r.status === "pending") {
                actionHtml = `
                    <button class="btn btn-success" style="padding:2px 6px; font-size:0.75rem;" onclick="AdminDashboard.updateRequestStatus('${r._id}', 'completed')">Approve/Close</button>
                    <button class="btn btn-outline" style="padding:2px 6px; font-size:0.75rem;" onclick="AdminDashboard.openAssignDonor('${r._id}', '${r.blood_group_needed}')">Assign Donor</button>
                `;
            }
            actionHtml += `<button class="btn btn-danger" style="padding:2px 6px; font-size:0.75rem; background:#fee2e2; color:#ef4444;" onclick="AdminDashboard.deleteBloodRequest('${r._id}')">Delete</button>`;

            return `
                <tr>
                    <td><strong>${r.patient_name}</strong></td>
                    <td>${r.hospital_name}</td>
                    <td><span class="badge badge-outline">${r.blood_group_needed}</span></td>
                    <td>${r.units_required}</td>
                    <td><span class="badge ${statusBadge}">${r.status}</span></td>
                    <td>${r.request_date.split('T')[0]}</td>
                    <td>${r.assigned_donor ? 'Assigned' : 'None'}</td>
                    <td><div style="display:flex; gap:4px;">${actionHtml}</div></td>
                </tr>
            `;
        }).join('');
    },

    async updateRequestStatus(reqId, status) {
        showLoader(true);
        try {
            await API.put(`/api/requests/${reqId}/status`, { status });
            showToast(`Blood request marked as ${status}!`, "success");
            this.loadRequestsList();
        } catch (e) {
        } finally {
            showLoader(false);
        }
    },

    async deleteBloodRequest(reqId) {
        if (!confirm("Are you sure you want to delete this blood request?")) return;
        showLoader(true);
        try {
            await API.delete(`/api/requests/${reqId}`);
            showToast("Blood request deleted successfully", "success");
            this.loadRequestsList();
        } catch (e) {
        } finally {
            showLoader(false);
        }
    },

    async openAssignDonor(reqId, bloodGroup) {
        showLoader(true);
        try {
            // Find compatible donors
            const donors = await API.get("/api/admin/donors");
            const compatible = donors.filter(d =>
                d.blood_group === bloodGroup &&
                d.availability_status === "available"
            );

            // Re-use match details modal
            const tbody = document.querySelector("#match-donors-table tbody");
            if (compatible.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-secondary);">No compatible available donors registered.</td></tr>`;
            } else {
                tbody.innerHTML = compatible.map(m => `
                    <tr>
                        <td><strong>${m.full_name || m.name}</strong></td>
                        <td>${m.blood_group}</td>
                        <td>${m.city || 'N/A'}</td>
                        <td>${m.phone_number || 'N/A'}</td>
                        <td>
                            <button class="btn btn-primary" style="padding:4px 8px; font-size:0.75rem;" onclick="AdminDashboard.assignDonor('${reqId}', '${m._id}')">Assign This Donor</button>
                        </td>
                    </tr>
                `).join('');
            }
            openModal("modal-match-details");
        } catch (e) {
        } finally {
            showLoader(false);
        }
    },

    async assignDonor(reqId, donorId) {
        showLoader(true);
        try {
            await API.put(`/api/requests/${reqId}/assign-donor/${donorId}`, {});
            showToast("Donor successfully assigned to request!", "success");
            closeModal("modal-match-details");
            this.loadRequestsList();
        } catch (e) {
        } finally {
            showLoader(false);
        }
    },

    async loadInventoryList() {
        const inventory = await API.get("/api/inventory");
        const alertsContainer = document.getElementById("admin-low-stock-alert-container");
        const grid = document.getElementById("admin-inventory-grid");

        alertsContainer.innerHTML = "";

        // Fetch Admin Config for warning threshold
        let criticalThreshold = 10;
        try {
            const config = await API.get("/api/admin/settings");
            criticalThreshold = config.emergency_threshold;
        } catch (e) { }

        const lowStock = inventory.filter(item => item.available_units < criticalThreshold);

        if (lowStock.length > 0) {
            alertsContainer.innerHTML = lowStock.map(item => `
                <div class="meta-card" style="background:#fee2e2; border-color:#fca5a5; display:flex; align-items:center; gap:12px; margin-bottom:12px;">
                    <span style="font-size:1.5rem; color:#ef4444;">⚠️</span>
                    <div style="flex:1;">
                        <strong style="color:#b91c1c;">Low Stock Warning</strong>
                        <div style="font-size:0.85rem; color:#7f1d1d;">Blood group ${item.blood_group} has only ${item.available_units} units available.</div>
                    </div>
                </div>
            `).join('');
        }

        grid.innerHTML = inventory.map(item => {
            const fillRatio = Math.min(100, (item.available_units / 50) * 100);
            const statusLabel = item.available_units === 0 ? "Empty Stock" : item.available_units < criticalThreshold ? "Low Stock Alert" : "Healthy Stock";
            const borderCol = item.available_units < criticalThreshold ? 'border-color:#ef4444;' : '';
            return `
                <div class="inv-card" style="${borderCol} padding:16px;">
                    <div class="inv-group-badge" style="font-size:1.3rem;">${item.blood_group}</div>
                    <div style="font-size:1.75rem; font-weight:700; color:var(--secondary-color); margin:8px 0;">${item.available_units} Units</div>
                    <div style="font-size:0.8rem; color:var(--text-secondary); margin-bottom:12px;">Indicator: <span style="font-weight:600; color:${item.available_units < criticalThreshold ? '#ef4444' : '#10b981'};">${statusLabel}</span></div>
                    <div class="inv-progress-bar" style="margin-bottom:8px;">
                        <div class="inv-progress-fill" style="width:${fillRatio}%; background:${item.available_units < criticalThreshold ? '#ef4444' : 'var(--primary-color)'};"></div>
                    </div>
                    <div style="font-size:0.75rem; color:var(--text-secondary);">Last updated: ${(item.last_updated || "").split('T')[0]}</div>
                </div>
            `;
        }).join('');
    },

    async loadMessagesList() {
        const messages = await API.get("/api/admin/contacts");
        const tbody = document.querySelector("#admin-messages-table tbody");

        if (messages.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-secondary);">No contact messages in inbox.</td></tr>`;
            return;
        }

        tbody.innerHTML = messages.map(msg => {
            const isUnread = msg.status === "unread" ? 'font-weight:700; background:#fef2f2;' : '';
            const readBtn = msg.status === "unread" ? `<button class="btn btn-outline" style="padding:2px 6px; font-size:0.75rem;" onclick="AdminDashboard.markMessageRead('${msg._id}')">Mark Read</button>` : '';
            return `
                <tr style="${isUnread}">
                    <td><strong>${msg.name}</strong></td>
                    <td>${msg.email}</td>
                    <td><div style="max-width:260px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${msg.message}">${msg.message}</div></td>
                    <td>${(msg.created_at || "").split('T')[0] || "N/A"}</td>
                    <td><span class="badge ${msg.status === 'unread' ? 'badge-danger' : 'badge-secondary'}">${msg.status}</span></td>
                    <td>
                        <div style="display:flex; gap:4px;">
                            ${readBtn}
                            <button class="btn btn-danger" style="padding:2px 6px; font-size:0.75rem; background:#fee2e2; color:#ef4444;" onclick="AdminDashboard.deleteMessage('${msg._id}')">Delete</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    },

    async markMessageRead(msgId) {
        showLoader(true);
        try {
            await API.put(`/api/admin/contacts/${msgId}/read`, {});
            showToast("Message marked as read", "success");
            this.loadMessagesList();
        } catch (e) {
        } finally {
            showLoader(false);
        }
    },

    async deleteMessage(msgId) {
        if (!confirm("Are you sure you want to delete this message?")) return;
        showLoader(true);
        try {
            await API.delete(`/api/admin/contacts/${msgId}`);
            showToast("Message deleted successfully", "success");
            this.loadMessagesList();
        } catch (e) {
        } finally {
            showLoader(false);
        }
    },

    async loadAiAnalytics() {
        const bg = document.getElementById("admin-ai-bg-select").value;
        const res = await API.get(`/api/ai/predict/${bg}`);

        const histLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].slice(0, res.historical_data.length);
        const predLabels = ["Next month", "Month 2", "Month 3", "Month 4", "Month 5", "Month 6"];
        const labels = [...histLabels, ...predLabels];

        setTimeout(() => {
            UIComponents.drawBloodChart("adminAiForecastChart", labels, res.historical_data, res.predicted_demand, res.lower_confidence_bounds, res.upper_confidence_bounds);
        }, 50);

        // Stats body
        const statsBody = document.getElementById("admin-ai-stats-body");
        const sumVal = res.historical_data.length > 0 ? (res.historical_data.reduce((a, b) => a + b, 0) / res.historical_data.length).toFixed(1) : 0;
        const peakVal = Math.max(...res.historical_data, ...res.predicted_demand).toFixed(1);

        statsBody.innerHTML = `
            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #f1f5f9; padding-bottom:8px;">
                <span>Select Group</span>
                <strong>${bg}</strong>
            </div>
            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #f1f5f9; padding-bottom:8px;">
                <span>Monthly Avg Demand</span>
                <strong>${sumVal} Units</strong>
            </div>
            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #f1f5f9; padding-bottom:8px;">
                <span>Peak Anticipated Demand</span>
                <strong style="color:var(--primary-color);">${peakVal} Units</strong>
            </div>
            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #f1f5f9; padding-bottom:8px;">
                <span>Forecast Confidence Range</span>
                <strong>${res.lower_confidence_bounds ? res.lower_confidence_bounds[0] : 0} - ${res.upper_confidence_bounds ? res.upper_confidence_bounds[0] : 0} Units</strong>
            </div>
            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #f1f5f9; padding-bottom:8px;">
                <span>Trend Status</span>
                ${res.shortage_alert
                ? `<span class="badge badge-danger">Shortage Warning</span>`
                : `<span class="badge badge-success">Sufficient Stock Projected</span>`}
            </div>
        `;
    },

    async loadSettings() {
        const config = await API.get("/api/admin/settings");

        // Fill profile details from current user
        const user = await API.get("/api/auth/me");
        document.getElementById("admin-settings-name").value = user.full_name;
        document.getElementById("admin-settings-email").value = user.email;

        // Fill threshold details
        document.getElementById("admin-settings-threshold-units").value = config.emergency_threshold;
        document.getElementById("admin-settings-low-email").checked = config.enable_low_stock_emails;
        document.getElementById("admin-settings-new-user").checked = config.enable_new_user_notifications;
    },

    async openDetails(userId) {
        showLoader(true);
        try {
            const res = await API.get(`/api/admin/users?limit=400`);
            const u = res.users.find(item => item._id === userId);

            if (!u) {
                showToast("User details not found", "error");
                return;
            }

            const body = document.getElementById("admin-user-details-body");
            body.innerHTML = `
                <div style="margin-bottom:12px;"><strong>User Account ID:</strong> ${u._id}</div>
                <div style="margin-bottom:12px;">
                    <label style="font-weight:600; display:block; margin-bottom:4px;">Full Name</label>
                    <input type="text" id="manage-user-fullname" class="form-input" style="padding:6px;" value="${u.full_name}">
                </div>
                <div style="margin-bottom:12px;">
                    <label style="font-weight:600; display:block; margin-bottom:4px;">Email</label>
                    <input type="email" id="manage-user-email" class="form-input" style="padding:6px;" value="${u.email}">
                </div>
                <div style="margin-bottom:12px;">
                    <label style="font-weight:600; display:block; margin-bottom:4px;">Phone Number</label>
                    <input type="text" id="manage-user-phone" class="form-input" style="padding:6px;" value="${u.phone_number}">
                </div>
                <div style="margin-bottom:12px;"><strong>Role Segment:</strong> <span style="text-transform:capitalize; font-weight:700;">${u.role}</span></div>
                <div style="margin-bottom:12px;">
                    <label style="font-weight:600; display:block; margin-bottom:4px;">Account Status</label>
                    <select id="manage-user-status" class="form-input" style="padding:6px;">
                        <option value="active" ${u.account_status === 'active' ? 'selected' : ''}>Active</option>
                        <option value="pending" ${u.account_status === 'pending' ? 'selected' : ''}>Pending</option>
                        <option value="suspended" ${u.account_status === 'suspended' ? 'selected' : ''}>Suspended</option>
                    </select>
                </div>
            `;

            // Action triggers
            const actCtr = document.getElementById("admin-user-action-btns");
            actCtr.innerHTML = `
                <button class="btn btn-primary" onclick="AdminDashboard.saveUserDetails('${u._id}')">Save Changes</button>
                <button class="btn btn-danger" style="background:#fee2e2; color:#ef4444;" onclick="AdminDashboard.deleteUser('${u._id}')">Delete Account</button>
            `;

            openModal("modal-admin-user");

        } catch (e) {
        } finally {
            showLoader(false);
        }
    },

    async saveUserDetails(uid) {
        showLoader(true);
        try {
            const payload = {
                full_name: document.getElementById("manage-user-fullname").value,
                email: document.getElementById("manage-user-email").value,
                phone_number: document.getElementById("manage-user-phone").value,
                account_status: document.getElementById("manage-user-status").value
            };

            await API.put(`/api/admin/users/${uid}/profile`, payload);
            showToast("User profile details updated successfully", "success");
            closeModal("modal-admin-user");
            this.loadAdmin();
        } catch (e) {
        } finally {
            showLoader(false);
        }
    },

    async deleteUser(uid) {
        if (!confirm("Are you sure you want to permanently delete this account? This cannot be undone.")) return;
        showLoader(true);
        try {
            await API.delete(`/api/admin/users/${uid}`);
            showToast("User account deleted successfully.", "success");
            closeModal("modal-admin-user");
            this.loadAdmin();
        } catch (e) {
        } finally {
            showLoader(false);
        }
    }
};

// Export metrics to CSV triggers
async function exportData(target) {
    showLoader(true);
    try {
        const res = await fetch(`/api/admin/export/${target}`, {
            headers: { "Authorization": `Bearer ${API.getToken()}` }
        });
        const text = await res.text();

        // Trigger download
        const blob = new Blob([text], { type: "text/csv" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.setAttribute("href", url);
        a.setAttribute("download", `bloodlink_${target}_${new Date().toISOString().split('T')[0]}.csv`);
        a.click();
        showToast("Exporters compiled and downloaded successfully!", "success");
    } catch (e) {
        showToast("Failed to compile CSV records.", "error");
    } finally {
        showLoader(false);
    }
}

// AI Forecast and Chat Helper Workspace
const AiFeaturesPage = {
    async loadPage() {
        showLoader(true);
        try {
            // Load Chatbot
            UIComponents.bindChatbot("chatbot-messages", "chatbot-input", "chatbot-send-btn");

            // Load alerts default
            await this.loadAlerts();

            // Load predictions
            await this.loadPredictions();

        } catch (err) {
        } finally {
            showLoader(false);
        }
    },

    async loadAlerts() {
        const box = document.getElementById("ai-shortage-alert-box");
        box.innerHTML = "";

        try {
            const report = await API.get("/api/inventory/report");

            if (report.low_stock_alerts && report.low_stock_alerts.length > 0) {
                box.innerHTML = report.low_stock_alerts.map(alert => `
                    <div class="meta-card badge-alert" style="background:#fee2e2; border-color:#fca5a5; display:flex; align-items:center; gap:12px; margin-bottom:16px;">
                        <span style="font-size:1.5rem;">⚠️</span>
                        <div style="flex:1;">
                            <strong style="color:#b91c1c;">AI Inventory Shortage Warning</strong>
                            <div style="font-size:0.875rem; color:#7f1d1d;">${alert}</div>
                        </div>
                    </div>
                `).join('');
            } else {
                box.innerHTML = `
                    <div class="meta-card" style="background:#d1fae5; border-color:#a7f3d0; display:flex; align-items:center; gap:12px; margin-bottom:16px;">
                        <span style="font-size:1.5rem; color:#059669;">✓</span>
                        <div style="flex:1; color:#065f46;">
                            <strong>AI Inventory Status</strong>
                            <div style="font-size:0.875rem;">All blood groups are currently above critical storage limits.</div>
                        </div>
                    </div>
                `;
            }
        } catch (e) { }
    },

    async loadPredictions() {
        const bloodSelect = document.getElementById("ai-blood-group-select");
        const grp = encodeURIComponent(bloodSelect.value);

        try {
            // Load prediction values
            const res = await API.get(`/api/ai/predict/${grp}`);

            // Draw Chart 
            const histLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].slice(0, res.historical_data.length);
            const predLabels = ["Next month", "Month 2", "Month 3", "Month 4", "Month 5", "Month 6"];
            const labels = [...histLabels, ...predLabels];

            setTimeout(() => {
                UIComponents.drawBloodChart("aiDemandChart", labels, res.historical_data, res.predicted_demand, res.lower_confidence_bounds, res.upper_confidence_bounds);
            }, 50);

            // Fetch Nearest recommendation (pass user GPS coordinates or default)
            navigator.geolocation.getCurrentPosition(
                async (pos) => {
                    const lat = pos.coords.latitude;
                    const lon = pos.coords.longitude;
                    await this.loadRecommendations(grp, lat, lon);
                },
                async (err) => {
                    // Fallback to central city coordinates
                    await this.loadRecommendations(grp, 12.9716, 77.5946);
                }
            );

        } catch (err) { }
    },

    async loadRecommendations(grp, lat, lon) {
        try {
            const matches = await API.get(`/api/ai/recommend-donors?blood_group=${grp}&lat=${lat}&lon=${lon}`);
            const tbody = document.querySelector("#ai-recommendations-table tbody");

            if (matches.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-secondary);">No nearby compatible available donors found.</td></tr>`;
                UIComponents.drawMapLocation("ai-map", []);
                return;
            }

            tbody.innerHTML = matches.map(m => `
                <tr>
                    <td><strong>${m.full_name}</strong></td>
                    <td>${m.blood_group}</td>
                    <td>${m.distance_km} km</td>
                    <td>${m.city}</td>
                    <td>${m.phone_number}</td>
                </tr>
            `).join('');

            // Draw map markers
            // Distribute markers in a circle mock on the screen
            const markers = matches.map((m, i) => {
                // Distribute around center (50, 50) based on index
                const angle = (i * 2 * Math.PI) / matches.length;
                const distanceFactor = Math.min(40, m.distance_km * 2.5);
                const x = Math.round(50 + Math.cos(angle) * distanceFactor);
                const y = Math.round(50 + Math.sin(angle) * distanceFactor);

                return {
                    x,
                    y,
                    label: m.full_name.split(' ')[0],
                    group: m.blood_group
                };
            });

            // Add central hospital pin
            markers.push({ x: 50, y: 50, label: "You", group: "Hospital" });

            UIComponents.drawMapLocation("ai-map", markers);

        } catch (e) { }
    }
};

function loadAiPredictions() {
    AiFeaturesPage.loadPredictions();
}

// Actual Contact form submit to backend API
async function handleContactSubmit(e) {
    e.preventDefault();
    const inputs = e.target.querySelectorAll('.form-input');
    const payload = {
        name: inputs[0].value,
        email: inputs[1].value,
        message: inputs[2].value
    };
    showLoader(true);
    try {
        await API.post("/api/contact", payload);
        showToast("Thank you! Your message has been sent successfully to the administrators.", "success");
        e.target.reset();
    } catch (err) {
        // Handled in API client
    } finally {
        showLoader(false);
    }
}

// Side tab selector navigation inside Admin panel
function switchAdminTab(event, tabName) {
    if (event) event.preventDefault();

    // Toggle active link class on sidebar items
    const links = document.querySelectorAll("#admin-sidebar-menu .sidebar-link");
    links.forEach(l => {
        l.classList.remove("active");
    });

    if (event && event.currentTarget) {
        event.currentTarget.classList.add("active");
    } else {
        // Fallback: search link element carrying target tab
        links.forEach(l => {
            if (l.getAttribute("onclick") && l.getAttribute("onclick").includes(`'${tabName}'`)) {
                l.classList.add("active");
            }
        });
    }

    // Toggle tab display elements
    const panels = document.querySelectorAll(".admin-panel-content");
    panels.forEach(p => {
        p.style.display = "none";
    });

    const targetPanel = document.getElementById(`admin-tab-${tabName}`);
    if (targetPanel) {
        targetPanel.style.display = "block";
    }

    AdminDashboard.currentTab = tabName;
    AdminDashboard.loadAdmin();
}

// Settings handlers
async function handleAdminProfileSubmit(e) {
    e.preventDefault();
    const payload = {
        full_name: document.getElementById("admin-settings-name").value,
        email: document.getElementById("admin-settings-email").value
    };
    showLoader(true);
    try {
        const user = await API.get("/api/auth/me");
        await API.put(`/api/admin/users/${user._id}/profile`, payload);
        localStorage.setItem("user_name", payload.full_name);
        document.getElementById("admin-sidebar-name").innerText = payload.full_name;
        showToast("Admin Profile updated successfully!", "success");
    } catch (err) {
    } finally {
        showLoader(false);
    }
}

async function handleAdminPasswordSubmit(e) {
    e.preventDefault();
    const payload = {
        old_password: document.getElementById("admin-settings-oldpw").value,
        new_password: document.getElementById("admin-settings-newpw").value
    };
    showLoader(true);
    try {
        await API.put("/api/admin/change-password", payload);
        showToast("Password updated successfully!", "success");
        e.target.reset();
    } catch (err) {
    } finally {
        showLoader(false);
    }
}

async function handleAdminThresholdSubmit(e) {
    e.preventDefault();
    const payload = {
        emergency_threshold: parseInt(document.getElementById("admin-settings-threshold-units").value),
        enable_low_stock_emails: document.getElementById("admin-settings-low-email").checked,
        enable_new_user_notifications: document.getElementById("admin-settings-new-user").checked
    };
    showLoader(true);
    try {
        await API.put("/api/admin/settings", payload);
        showToast("Threshold settings saved successfully!", "success");
    } catch (err) {
    } finally {
        showLoader(false);
    }
}

// Reports generation simulation
function simulateExport(format) {
    const reportTarget = document.getElementById("report-target-select").value;

    showLoader(true);
    setTimeout(() => {
        showLoader(false);
        showToast(`Compiled ${reportTarget} report and downloaded in ${format} format successfully!`, "success");

        // Trigger download of mock file
        const blob = new Blob([`Report: ${reportTarget}\nFormat: ${format}\nGenerated: ${new Date().toISOString()}`], { type: "text/plain" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.setAttribute("href", url);
        a.setAttribute("download", `bloodlink_${reportTarget}_report.${format.toLowerCase() === 'excel' ? 'xlsx' : 'pdf'}`);
        a.click();
    }, 1000);
}

// Global exports
window.logout = logout;
window.setRegisterRole = setRegisterRole;
window.closeModal = closeModal;
window.togglePasswordVisibility = togglePasswordVisibility;
window.openLogDonationModal = openLogDonationModal;
window.openEditDonorModal = openEditDonorModal;
window.openUpdateInvModal = openUpdateInvModal;
window.cleanExpiredUnits = cleanExpiredUnits;
window.openModal = openModal;
window.closeModal = closeModal;
window.exportData = exportData;
window.loadAiPredictions = loadAiPredictions;
window.handleContactSubmit = handleContactSubmit;
window.openRequestModal = openRequestModal;
window.switchAdminTab = switchAdminTab;
window.loadAdminUsers = () => AdminDashboard.loadUsersList();
window.loadAdminDonors = () => AdminDashboard.loadDonorsList();
window.loadAdminHospitals = () => AdminDashboard.loadHospitalsList();
window.loadAdminBanks = () => AdminDashboard.loadBanksList();
window.loadAdminRequests = () => AdminDashboard.loadRequestsList();
window.loadAdminInventory = () => AdminDashboard.loadInventoryList();
window.loadAdminMessages = () => AdminDashboard.loadMessagesList();
window.loadAdminAiForecast = () => AdminDashboard.loadAiAnalytics();
window.simulateExport = simulateExport;
window.handleAdminProfileSubmit = handleAdminProfileSubmit;
window.handleAdminPasswordSubmit = handleAdminPasswordSubmit;
window.handleAdminThresholdSubmit = handleAdminThresholdSubmit;
