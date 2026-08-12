import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { accessTokenReceived, loggedOut } from "../store/authSlice";

const rawBaseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_URL || "/api",
  prepareHeaders: (headers, { getState }) => {
    const token = getState().auth.accessToken;
    if (token) headers.set("authorization", `Bearer ${token}`);
    return headers;
  },
});

let refreshPromise = null;

const baseQueryWithReauth = async (args, apiContext, extraOptions) => {
  let result = await rawBaseQuery(args, apiContext, extraOptions);
  if (result.error?.status !== 401 || String(args?.url || args).includes("/auth/refresh")) return result;

  const refreshToken = apiContext.getState().auth.refreshToken;
  const refreshTokenExpiresAt = apiContext.getState().auth.refreshTokenExpiresAt;
  if (!refreshToken || refreshTokenExpiresAt <= Date.now()) {
    apiContext.dispatch(loggedOut());
    return result;
  }

  if (!refreshPromise) {
    refreshPromise = rawBaseQuery(
      { url: "/auth/refresh", method: "POST", body: { refreshToken } },
      apiContext,
      extraOptions,
    ).finally(() => { refreshPromise = null; });
  }
  const refreshed = await refreshPromise;
  if (refreshed.data?.success) {
    apiContext.dispatch(accessTokenReceived(refreshed.data.data));
    result = await rawBaseQuery(args, apiContext, extraOptions);
  } else {
    apiContext.dispatch(loggedOut());
  }
  return result;
};

const unwrap = (response) => response.data;

export const api = createApi({
  reducerPath: "pmsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Profile", "Project", "ProjectList", "Stats", "User", "UserList", "Notification"],
  endpoints: (build) => ({
    login: build.mutation({ query: (body) => ({ url: "/auth/login", method: "POST", body }), transformResponse: unwrap }),
    register: build.mutation({ query: (body) => ({ url: "/auth/register", method: "POST", body }), transformResponse: unwrap }),
    logout: build.mutation({ query: () => ({ url: "/auth/logout", method: "POST" }) }),
    getProfile: build.query({ query: () => "/auth/profile", transformResponse: unwrap, providesTags: ["Profile"] }),

    getProjects: build.query({
      query: (params = {}) => ({ url: "/projects", params }),
      transformResponse: unwrap,
      providesTags: (result) => result ? ["ProjectList", ...result.items.map(({ id }) => ({ type: "Project", id: String(id) }))] : ["ProjectList"],
    }),
    getProject: build.query({ query: (id) => `/projects/${id}`, transformResponse: unwrap, providesTags: (_, __, id) => [{ type: "Project", id: String(id) }] }),
    createProject: build.mutation({ query: (body) => ({ url: "/projects", method: "POST", body }), invalidatesTags: ["ProjectList", "Stats", "Notification"] }),
    updateProject: build.mutation({ query: ({ id, ...body }) => ({ url: `/projects/${id}`, method: "PUT", body }), invalidatesTags: (_, __, { id }) => [{ type: "Project", id: String(id) }, "ProjectList", "Stats", "Notification"] }),
    deleteProject: build.mutation({ query: (id) => ({ url: `/projects/${id}`, method: "DELETE" }), invalidatesTags: ["ProjectList", "Stats"] }),
    getProjectStats: build.query({ query: () => "/projects/stats", transformResponse: unwrap, providesTags: ["Stats"] }),
    createSubItem: build.mutation({ query: ({ projectId, ...body }) => ({ url: `/projects/${projectId}/subitems`, method: "POST", body }), invalidatesTags: (_, __, { projectId }) => [{ type: "Project", id: String(projectId) }, "ProjectList", "Stats", "Notification"] }),
    updateSubItem: build.mutation({ query: ({ projectId, subId, ...body }) => ({ url: `/projects/${projectId}/subitems/${subId}`, method: "PUT", body }), invalidatesTags: (_, __, { projectId }) => [{ type: "Project", id: String(projectId) }, "ProjectList", "Stats", "Notification"] }),
    moveSubItem: build.mutation({ query: ({ projectId, subId, ...body }) => ({ url: `/projects/${projectId}/subitems/${subId}/move`, method: "PATCH", body }) }),
    deleteSubItem: build.mutation({ query: ({ projectId, subId }) => ({ url: `/projects/${projectId}/subitems/${subId}`, method: "DELETE" }), invalidatesTags: (_, __, { projectId }) => [{ type: "Project", id: String(projectId) }, "ProjectList", "Stats"] }),
    addComment: build.mutation({ query: ({ projectId, subId, ...body }) => ({ url: `/projects/${projectId}/subitems/${subId}/comments`, method: "POST", body }), invalidatesTags: (_, __, { projectId }) => [{ type: "Project", id: String(projectId) }, "Notification"] }),

    getUsers: build.query({ query: (params = {}) => ({ url: "/users", params }), transformResponse: unwrap, providesTags: (result) => result ? ["UserList", ...result.items.map(({ id }) => ({ type: "User", id }))] : ["UserList"] }),
    getUserStats: build.query({ query: () => "/users/stats", transformResponse: unwrap, providesTags: ["UserList"] }),
    createUser: build.mutation({ query: (body) => ({ url: "/users", method: "POST", body }), invalidatesTags: ["UserList"] }),
    updateUser: build.mutation({ query: ({ id, ...body }) => ({ url: `/users/${id}`, method: "PUT", body }), invalidatesTags: (_, __, { id }) => [{ type: "User", id }, "UserList"] }),
    changePassword: build.mutation({ query: (body) => ({ url: "/users/change-password", method: "POST", body }) }),

    getNotifications: build.query({ query: (params = {}) => ({ url: "/notifications", params }), transformResponse: unwrap, providesTags: ["Notification"] }),
    getUnreadNotificationCount: build.query({ query: () => "/notifications/unread-count", transformResponse: unwrap, providesTags: ["Notification"] }),
    markNotificationRead: build.mutation({ query: (id) => ({ url: `/notifications/${id}/read`, method: "PATCH" }), invalidatesTags: ["Notification"] }),
    markAllNotificationsRead: build.mutation({ query: () => ({ url: "/notifications/read-all", method: "PATCH" }), invalidatesTags: ["Notification"] }),
  }),
});

export const {
  useLoginMutation, useRegisterMutation, useLogoutMutation, useGetProfileQuery,
  useGetProjectsQuery, useGetProjectQuery, useCreateProjectMutation, useUpdateProjectMutation,
  useDeleteProjectMutation, useGetProjectStatsQuery, useCreateSubItemMutation,
  useUpdateSubItemMutation, useMoveSubItemMutation, useDeleteSubItemMutation, useAddCommentMutation,
  useGetUsersQuery, useGetUserStatsQuery, useCreateUserMutation, useUpdateUserMutation, useChangePasswordMutation,
  useGetNotificationsQuery, useGetUnreadNotificationCountQuery, useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
} = api;
