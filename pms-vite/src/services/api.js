import axios from "axios";
import {
  getAccessToken,
  getRefreshToken,
  isAccessTokenValid,
  isRefreshTokenValid,
} from "../store/authStore";

// ─── Axios Instance ──────────────────────────────────────────────────────────
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: { "Content-Type": "application/json" },
});

// Prevent concurrent refresh calls
let isRefreshing = false;
let failedQueue = [];

function processQueue(error, token = null) {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  failedQueue = [];
}

function forceLogout() {
  [
    "accessToken",
    "accessTokenExpiry",
    "refreshToken",
    "refreshTokenExpiry",
    "user",
  ].forEach((k) => localStorage.removeItem(k));
  // hash router — redirect to #/login
  window.location.hash = "#/login";
}

// ─── Request Interceptor ─────────────────────────────────────────────────────
// Proactively refresh if access token is expired but refresh token is still valid
api.interceptors.request.use(async (config) => {
  // Skip auth endpoints
  if (config.url?.includes("/auth/")) return config;

  if (!isAccessTokenValid()) {
    // Access token expired — attempt silent refresh before the request
    if (!isRefreshTokenValid()) {
      forceLogout();
      return Promise.reject(new axios.Cancel("Refresh token expired"));
    }

    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const rt = getRefreshToken();
        const { data } = await axios.post("/api/auth/refresh", {
          refreshToken: rt,
        });
        const newAccess = data.data.token;
        // Update store without triggering re-render here (direct localStorage write)
        localStorage.setItem("accessToken", newAccess);
        localStorage.setItem(
          "accessTokenExpiry",
          String(Date.now() + 30 * 60 * 1000),
        );
        // NOTE: refreshToken is NOT rotated — server keeps same 1-day window
        processQueue(null, newAccess);
      } catch (err) {
        processQueue(err, null);
        forceLogout();
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    } else {
      // Queue this request until refresh completes
      return new Promise((resolve, reject) => {
        failedQueue.push({
          resolve: (token) => {
            config.headers.Authorization = `Bearer ${token}`;
            resolve(config);
          },
          reject,
        });
      });
    }
  }

  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ─── Response Interceptor ────────────────────────────────────────────────────
// Handle 401 that slipped through (e.g. token accepted but revoked server-side)
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;

      if (!isRefreshTokenValid()) {
        forceLogout();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token) => {
              original.headers.Authorization = `Bearer ${token}`;
              resolve(api(original));
            },
            reject,
          });
        });
      }

      isRefreshing = true;
      try {
        const rt = getRefreshToken();
        const { data } = await axios.post("/api/auth/refresh", {
          refreshToken: rt,
        });
        const newAccess = data.data.token;
        localStorage.setItem("accessToken", newAccess);
        localStorage.setItem(
          "accessTokenExpiry",
          String(Date.now() + 30 * 60 * 1000),
        );
        original.headers.Authorization = `Bearer ${newAccess}`;
        processQueue(null, newAccess);
        return api(original);
      } catch (err) {
        processQueue(err, null);
        forceLogout();
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  },
);

// ─── API Methods ─────────────────────────────────────────────────────────────
export const authApi = {
  login: (data) => api.post("/auth/login", data),
  register: (data) => api.post("/auth/register", data),
  logout: () => api.post("/auth/logout"),
  refresh: (data) => api.post("/auth/refresh", data),
  profile: () => api.get("/auth/profile"),
};

export const projectsApi = {
  getAll: (params) => api.get("/projects", { params }),
  getById: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post("/projects", data),
  update: (id, data) => api.put(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
  getStats: () => api.get("/projects/stats"),
  getSubItems: (id) => api.get(`/projects/${id}/subitems`),
  createSubItem: (id, data) => api.post(`/projects/${id}/subitems`, data),
  updateSubItem: (id, subId, data) =>
    api.put(`/projects/${id}/subitems/${subId}`, data),
  moveSubItem: (id, subId, data) =>
    api.patch(`/projects/${id}/subitems/${subId}/move`, data),
  deleteSubItem: (id, subId) => api.delete(`/projects/${id}/subitems/${subId}`),
  addComment: (id, subId, data) =>
    api.post(`/projects/${id}/subitems/${subId}/comments`, data),
};

export const usersApi = {
  getAll: (params) => api.get("/users", { params }),
  getById: (id) => api.get(`/users/${id}`),
  create: (data) => api.post("/users", data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
  changePassword: (data) => api.post("/users/change-password", data),
};

export default api;
