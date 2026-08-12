import { createSlice } from "@reduxjs/toolkit";

const STORAGE_KEY = "pms-auth";

function readStoredAuth() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!value?.refreshToken || !value?.user) return null;
    return value;
  } catch {
    return null;
  }
}

function tokenExpiresAt(token) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return Number(payload.exp || 0) * 1000;
  } catch {
    return 0;
  }
}

function persist(state) {
  if (!state.refreshToken || !state.user) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    accessToken: state.accessToken,
    refreshToken: state.refreshToken,
    refreshTokenExpiresAt: state.refreshTokenExpiresAt,
    user: state.user,
  }));
}

const stored = readStoredAuth();
const initialState = {
  accessToken: stored?.accessToken || null,
  refreshToken: stored?.refreshToken || null,
  refreshTokenExpiresAt: stored?.refreshTokenExpiresAt || 0,
  user: stored?.user || null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    credentialsReceived(state, { payload }) {
      state.accessToken = payload.token;
      state.refreshToken = payload.refreshToken ?? state.refreshToken;
      state.refreshTokenExpiresAt = payload.refreshTokenExpiresAt ?? state.refreshTokenExpiresAt;
      state.user = payload.user ?? state.user;
      persist(state);
    },
    accessTokenReceived(state, { payload }) {
      state.accessToken = payload.token;
      state.user = payload.user ?? state.user;
      persist(state);
    },
    userUpdated(state, { payload }) {
      state.user = payload;
      persist(state);
    },
    loggedOut(state) {
      state.accessToken = null;
      state.refreshToken = null;
      state.refreshTokenExpiresAt = 0;
      state.user = null;
      persist(state);
    },
  },
});

export const { credentialsReceived, accessTokenReceived, userUpdated, loggedOut } = authSlice.actions;
export const selectAuth = (state) => state.auth;
export const selectCurrentUser = (state) => state.auth.user;
export const selectIsAuthenticated = (state) => {
  const { refreshToken, refreshTokenExpiresAt } = state.auth;
  return Boolean(refreshToken && refreshTokenExpiresAt > Date.now());
};
export const isTokenExpired = (token) => !token || tokenExpiresAt(token) <= Date.now() + 5000;
export default authSlice.reducer;
