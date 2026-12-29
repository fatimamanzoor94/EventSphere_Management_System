import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

export const api = axios.create({
    baseURL: API_URL,
    timeout: 20000,
    withCredentials: true,
    headers: { "Content-Type": "application/json" }
});

// Backward-compatible no-ops (auth now uses httpOnly cookies).
export const TOKEN_KEY = "eventsphere_token";
export const getStoredToken = () => null;
export const setStoredToken = () => {};

// Normalize backend errors so pages can display a consistent message.
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const data = error.response?.data;

        if (status === 401) {
            // Session expired or logged out on another tab.
            window.dispatchEvent(new CustomEvent("EventSphere:unauthorized"));
        }

        const normalized = new Error(
            data?.message || error.message || "Something went wrong. Please try again."
        );

        normalized.status = status;
        normalized.data = data;
        normalized.headers = error.response?.headers || {};
        normalized.validation = Array.isArray(data?.errors) ? data.errors : null;

        return Promise.reject(normalized);
    }
);

// Small helpers used throughout the app.
export const http = {
    get: (url, config) => api.get(url, config).then((res) => res.data),
    post: (url, body, config) => api.post(url, body, config).then((res) => res.data),
    put: (url, body, config) => api.put(url, body, config).then((res) => res.data),
    patch: (url, body, config) => api.patch(url, body, config).then((res) => res.data),
    delete: (url, config) => api.delete(url, config).then((res) => res.data)
};

export default api;
