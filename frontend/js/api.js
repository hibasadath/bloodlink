const API = {
    // Determine target server. Fallbacks to localhost or production deployment.
    baseUrl: localStorage.getItem("backend_url") ||
        ((window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
            ? window.location.origin
            : "https://blood-donation-backend.onrender.com"), // Placeholder: user can modify via localStorage if needed

    getToken() {
        return localStorage.getItem("access_token");
    },

    setToken(token) {
        localStorage.setItem("access_token", token);
    },

    clearToken() {
        localStorage.removeItem("access_token");
        localStorage.removeItem("user_role");
        localStorage.removeItem("user_name");
    },

    async request(path, options = {}) {
        const url = `${this.baseUrl}${path}`;
        const token = this.getToken();

        const headers = {
            "Content-Type": "application/json",
            ...options.headers,
        };

        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }

        const config = {
            ...options,
            headers,
        };

        try {
            const response = await fetch(url, config);

            // Check status codes
            if (response.status === 401) {
                // Unauthorized - clean expired token and trigger redirect to login
                this.clearToken();
                window.location.hash = "#login";
                showToast("Session expired. Please log in again.", "error");
                throw new Error("Session expired");
            }

            const data = await response.json();

            if (!response.ok) {
                const errMsg = data.detail || "An error occurred with our servers.";
                showToast(errMsg, "error");
                throw new Error(errMsg);
            }

            return data;
        } catch (err) {
            console.error(`API Error in request to ${path}:`, err);
            // Re-throw so page controllers can handle loader screens
            throw err;
        }
    },

    get(path) {
        return this.request(path, { method: "GET" });
    },

    post(path, body) {
        return this.request(path, {
            method: "POST",
            body: JSON.stringify(body),
        });
    },

    put(path, body) {
        return this.request(path, {
            method: "PUT",
            body: JSON.stringify(body),
        });
    },

    delete(path) {
        return this.request(path, { method: "DELETE" });
    }
};

// Global Helper to show Toast Messages
function showToast(message, type = "success") {
    // Check if toast-container exists
    let container = document.getElementById("toast-container");
    if (!container) {
        container = document.createElement("div");
        container.id = "toast-container";
        document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;

    // Icon based on type
    const icon = type === "success" ? "✓" : type === "error" ? "✗" : "ℹ";

    toast.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <span class="toast-msg">${message}</span>
    `;

    container.appendChild(toast);

    // Fade-in standard duration
    setTimeout(() => {
        toast.classList.add("show");
    }, 10);

    // Remove toast after 4 seconds
    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 4000);
}
window.API = API;
window.showToast = showToast;
