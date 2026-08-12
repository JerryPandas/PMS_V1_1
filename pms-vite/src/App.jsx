import { lazy, Suspense } from "react";
import { Navigate, Outlet, createHashRouter, useLocation } from "react-router";
import { RouterProvider } from "react-router/dom";
import { Box, Button, CircularProgress, Typography } from "@mui/material";
import { useSelector } from "react-redux";
import { selectIsAuthenticated } from "./store/authSlice";

const Layout = lazy(() => import("./components/Layout/Layout"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const ProjectsPage = lazy(() => import("./pages/ProjectsPage"));
const ProjectDetailPage = lazy(() => import("./pages/ProjectDetailPage"));
const KanbanPage = lazy(() => import("./pages/KanbanPage"));
const PersonnelPage = lazy(() => import("./pages/PersonnelPage"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));

function LoadingScreen() {
  return <Box sx={{ minHeight: 240, display: "grid", placeItems: "center" }}><CircularProgress size={30} /></Box>;
}

function RequireAuth() {
  const authenticated = useSelector(selectIsAuthenticated);
  const location = useLocation();
  return authenticated ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

function GuestOnly() {
  const authenticated = useSelector(selectIsAuthenticated);
  return authenticated ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

function RouteError() {
  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 3, textAlign: "center" }}>
      <Box>
        <Typography variant="h4" fontWeight={700}>Page unavailable</Typography>
        <Typography color="text.secondary" sx={{ my: 2 }}>Something went wrong while loading this page. Please try again.</Typography>
        <Button variant="contained" onClick={() => window.location.reload()}>Reload page</Button>
      </Box>
    </Box>
  );
}

function NotFound() {
  return (
    <Box sx={{ minHeight: 360, display: "grid", placeItems: "center", textAlign: "center" }}>
      <Box><Typography variant="h2" fontWeight={700}>404</Typography><Typography color="text.secondary" sx={{ mb: 2 }}>Page not found</Typography><Button href="#/dashboard">Back to dashboard</Button></Box>
    </Box>
  );
}

const wrap = (element) => <Suspense fallback={<LoadingScreen />}>{element}</Suspense>;

const router = createHashRouter([
  {
    element: <GuestOnly />,
    children: [
      { path: "/login", element: wrap(<AuthPage mode="login" />) },
      { path: "/register", element: wrap(<AuthPage mode="register" />) },
    ],
  },
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    children: [{
      path: "/",
      element: wrap(<Layout />),
      children: [
        { index: true, element: <Navigate to="/dashboard" replace /> },
        { path: "dashboard", element: wrap(<DashboardPage />) },
        { path: "projects", element: wrap(<ProjectsPage />) },
        { path: "projects/:id", element: wrap(<ProjectDetailPage />) },
        { path: "kanban", element: wrap(<KanbanPage />) },
        { path: "personnel", element: wrap(<PersonnelPage />) },
        { path: "notifications", element: wrap(<NotificationsPage />) },
        { path: "*", element: <NotFound /> },
      ],
    }],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
