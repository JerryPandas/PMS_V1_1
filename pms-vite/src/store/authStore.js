import { create } from "zustand";

// ─── Token Expiry Helpers ────────────────────────────────────────────────────
// AccessToken:  30 minutes
// RefreshToken: 1 day — if expired, force re-login

const ACCESS_TOKEN_TTL = 30 * 60 * 1000; // 30 min in ms
const REFRESH_TOKEN_TTL = 24 * 60 * 60 * 1000; // 1 day  in ms

function saveAuth(accessToken, refreshToken, user) {
  const now = Date.now();
  localStorage.setItem("accessToken", accessToken);
  localStorage.setItem("accessTokenExpiry", String(now + ACCESS_TOKEN_TTL));
  localStorage.setItem("refreshToken", refreshToken);
  localStorage.setItem("refreshTokenExpiry", String(now + REFRESH_TOKEN_TTL));
  localStorage.setItem("user", JSON.stringify(user));
}

function clearAuth() {
  [
    "accessToken",
    "accessTokenExpiry",
    "refreshToken",
    "refreshTokenExpiry",
    "user",
  ].forEach((k) => localStorage.removeItem(k));
}

export function getAccessToken() {
  return localStorage.getItem("accessToken");
}
export function getRefreshToken() {
  return localStorage.getItem("refreshToken");
}

export function isAccessTokenValid() {
  const expiry = Number(localStorage.getItem("accessTokenExpiry") || 0);
  return expiry > Date.now();
}

export function isRefreshTokenValid() {
  const expiry = Number(localStorage.getItem("refreshTokenExpiry") || 0);
  return expiry > Date.now();
}

// ─── Store ───────────────────────────────────────────────────────────────────
const useAuthStore = create((set) => ({
  user: JSON.parse(localStorage.getItem("user") || "null"),
  isAuthenticated: isRefreshTokenValid(), // only valid if refresh token alive

  login: (accessToken, refreshToken, user) => {
    saveAuth(accessToken, refreshToken, user);
    set({ user, isAuthenticated: true });
  },

  // Called after silent refresh — only update access token, keep refresh token window
  refreshAccess: (accessToken) => {
    const expiry = Date.now() + ACCESS_TOKEN_TTL;
    localStorage.setItem("accessToken", accessToken);
    localStorage.setItem("accessTokenExpiry", String(expiry));
  },

  logout: () => {
    clearAuth();
    set({ user: null, isAuthenticated: false });
  },

  updateUser: (user) => {
    localStorage.setItem("user", JSON.stringify(user));
    set({ user });
  },
}));

export default useAuthStore;
