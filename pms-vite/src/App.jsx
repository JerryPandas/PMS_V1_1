import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider, CssBaseline } from "@mui/material";
import theme from "./utils/theme";
import useAuthStore from "./store/authStore";
import { isRefreshTokenValid } from "./store/authStore";
import Layout from "./components/Layout/Layout";
import AuthPage from "./pages/AuthPage";
import DashboardPage from "./pages/DashboardPage";
import ProjectsPage from "./pages/ProjectsPage";
import ProjectDetailPage from "./pages/ProjectDetailPage";
import KanbanPage from "./pages/KanbanPage";
import PersonnelPage from "./pages/PersonnelPage";

function RequireAuth({ children }) {
  // Check refresh token validity (if expired → force login)
  if (!isRefreshTokenValid()) return <Navigate to="/login" replace />;
  return children;
}

function GuestOnly({ children }) {
  if (isRefreshTokenValid()) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <HashRouter>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Routes>
          {/* Public routes */}
          <Route
            path="/login"
            element={
              <GuestOnly>
                <AuthPage mode="login" />
              </GuestOnly>
            }
          />
          <Route
            path="/register"
            element={
              <GuestOnly>
                <AuthPage mode="register" />
              </GuestOnly>
            }
          />

          {/* Protected routes */}
          <Route
            path="/"
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="projects/:id" element={<ProjectDetailPage />} />
            <Route path="kanban" element={<KanbanPage />} />
            <Route path="personnel" element={<PersonnelPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </ThemeProvider>
    </HashRouter>
  );
}
