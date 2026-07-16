import { useState } from "react";
import { useNavigate, useLocation, Outlet } from "react-router-dom";
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Avatar,
  IconButton,
  Menu,
  MenuItem,
  Divider,
  Tooltip,
} from "@mui/material";
import {
  DashboardOutlined,
  AccountTreeOutlined,
  ViewKanbanOutlined,
  PeopleOutlined,
  Logout,
  MenuOpen,
  Menu as MenuIcon,
  KeyboardArrowDown,
} from "@mui/icons-material";
import useAuthStore from "../../store/authStore";
import { authApi } from "../../services/api";
import { avatarColor, getInitials, ROLE_MAP } from "../../utils/helpers";

const W_OPEN = 245;
const W_MINI = 60;

const NAV = [
  { path: "/dashboard", label: "Dashboard", icon: DashboardOutlined },
  { path: "/projects", label: "Projects", icon: AccountTreeOutlined },
  { path: "/kanban", label: "Kanban", icon: ViewKanbanOutlined },
  { path: "/personnel", label: "Personnel", icon: PeopleOutlined },
];

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const [mini, setMini] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);

  const handleLogout = async () => {
    setAnchorEl(null);
    try {
      await authApi.logout();
    } catch {}
    logout();
    navigate("/login", { replace: true });
  };

  const activeLabel =
    NAV.find((n) => location.pathname.startsWith(n.path))?.label || "";

  return (
    <Box
      sx={{
        display: "flex",
        height: "100vh",
        overflow: "hidden",
        bgcolor: "#F8F9FA",
      }}
    >
      {/* ── Sidebar ────────────────────────────────────────────── */}
      <Box
        sx={{
          width: mini ? W_MINI : W_OPEN,
          transition: "width 220ms cubic-bezier(.4,0,.2,1)",
          flexShrink: 0,
          bgcolor: "#fff",
          borderRight: "1px solid #E8EAED",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Top: logo + toggle */}
        <Box
          sx={{
            height: 56,
            px: mini ? 0 : 1.5,
            display: "flex",
            alignItems: "center",
            justifyContent: mini ? "center" : "space-between",
            flexShrink: 0,
            gap: 1,
          }}
        >
          {!mini && (
            <Box
              sx={{ display: "flex", alignItems: "center", gap: 1, px: 0.5 }}
            >
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                <rect width="22" height="22" rx="4" fill="#1A73E8" />
                <rect x="5" y="6" width="4" height="10" rx="0.5" fill="white" />
                <rect x="12" y="6" width="5" height="4" rx="0.5" fill="white" />
                <rect
                  x="12"
                  y="12"
                  width="5"
                  height="4"
                  rx="0.5"
                  fill="white"
                  opacity="0.7"
                />
              </svg>
              <Typography
                sx={{
                  fontSize: "0.9375rem",
                  fontWeight: 500,
                  color: "#202124",
                  fontFamily: "'Google Sans','Roboto',sans-serif",
                  whiteSpace: "nowrap",
                }}
              >
                Astra Project Manager
              </Typography>
            </Box>
          )}
          <Tooltip
            title={mini ? "Expand menu" : "Collapse menu"}
            placement="right"
          >
            <IconButton
              size="small"
              onClick={() => setMini((v) => !v)}
              sx={{
                color: "#5F6368",
                borderRadius: 1.5,
                "&:hover": { bgcolor: "#F1F3F4" },
              }}
            >
              {mini ? (
                <MenuIcon sx={{ fontSize: 20 }} />
              ) : (
                <MenuOpen sx={{ fontSize: 20 }} />
              )}
            </IconButton>
          </Tooltip>
        </Box>

        {/* Nav items */}
        <List sx={{ px: mini ? 0.5 : 1, flex: 1, py: 0.5 }} disablePadding>
          {NAV.map(({ path, label, icon: Icon }) => {
            const active = location.pathname.startsWith(path);
            return (
              <ListItem key={path} disablePadding sx={{ mb: 0.25 }}>
                <Tooltip
                  title={mini ? label : ""}
                  placement="right"
                  arrow={false}
                >
                  <ListItemButton
                    onClick={() => navigate(path)}
                    sx={{
                      minHeight: 40,
                      borderRadius: mini ? "12px" : "0 24px 24px 0",
                      mr: mini ? 0 : -1,
                      px: mini ? 0 : 1.75,
                      justifyContent: mini ? "center" : "flex-start",
                      bgcolor: active ? "#E8F0FE" : "transparent",
                      "&:hover": { bgcolor: active ? "#D2E3FC" : "#F1F3F4" },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: mini ? 0 : 36,
                        color: active ? "#1A73E8" : "#5F6368",
                        justifyContent: "center",
                      }}
                    >
                      <Icon sx={{ fontSize: 20 }} />
                    </ListItemIcon>
                    {!mini && (
                      <ListItemText
                        primary={label}
                        primaryTypographyProps={{
                          fontSize: "0.875rem",
                          fontWeight: active ? 600 : 400,
                          color: active ? "#1A73E8" : "#202124",
                          fontFamily: "'Google Sans','Roboto',sans-serif",
                        }}
                      />
                    )}
                  </ListItemButton>
                </Tooltip>
              </ListItem>
            );
          })}
        </List>

        {/* User row */}
        <Box sx={{ borderTop: "1px solid #E8EAED", p: mini ? 0.75 : 1.25 }}>
          <Tooltip title={mini ? user?.fullName : ""} placement="right">
            <Box
              onClick={(e) => setAnchorEl(e.currentTarget)}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                p: 0.75,
                borderRadius: 2,
                cursor: "pointer",
                justifyContent: mini ? "center" : "flex-start",
                "&:hover": { bgcolor: "#F1F3F4" },
              }}
            >
              <Avatar
                sx={{
                  width: 28,
                  height: 28,
                  flexShrink: 0,
                  bgcolor: avatarColor(user?.fullName || ""),
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {getInitials(user?.fullName || user?.username || "")}
              </Avatar>
              {!mini && (
                <>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography
                      sx={{
                        fontSize: "0.8125rem",
                        fontWeight: 500,
                        color: "#202124",
                        lineHeight: 1.4,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {user?.fullName}
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: "0.6875rem",
                        color: "#5F6368",
                        lineHeight: 1.3,
                      }}
                    >
                      {user?.role}
                    </Typography>
                  </Box>
                  <KeyboardArrowDown
                    sx={{ fontSize: 16, color: "#9AA0A6", flexShrink: 0 }}
                  />
                </>
              )}
            </Box>
          </Tooltip>
        </Box>
      </Box>

      {/* User menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        PaperProps={{
          sx: {
            minWidth: 210,
            borderRadius: 2,
            boxShadow: "0 4px 20px rgba(0,0,0,0.12)",
            border: "1px solid #E8EAED",
            mt: 0.5,
          },
        }}
        transformOrigin={{ horizontal: "left", vertical: "bottom" }}
        anchorOrigin={{ horizontal: "left", vertical: "top" }}
      >
        <Box sx={{ px: 2, py: 1.25 }}>
          <Typography
            sx={{ fontWeight: 500, fontSize: "0.875rem", color: "#202124" }}
          >
            {user?.fullName}
          </Typography>
          <Typography sx={{ fontSize: "0.75rem", color: "#5F6368" }}>
            {user?.email}
          </Typography>
        </Box>
        <Divider sx={{ borderColor: "#E8EAED" }} />
        <MenuItem onClick={handleLogout} sx={{ gap: 1.5, py: 1 }}>
          <Logout sx={{ fontSize: 18, color: "#5F6368" }} />
          <Typography sx={{ fontSize: "0.875rem", color: "#202124" }}>
            Sign out
          </Typography>
        </MenuItem>
      </Menu>

      {/* ── Main area ──────────────────────────────────────────── */}
      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          minWidth: 0,
        }}
      >
        {/* Top bar */}
        <Box
          sx={{
            height: 56,
            flexShrink: 0,
            bgcolor: "#fff",
            borderBottom: "1px solid #E8EAED",
            display: "flex",
            alignItems: "center",
            px: 3,
          }}
        >
          <Typography
            sx={{
              fontSize: "1.0625rem",
              fontWeight: 500,
              color: "#202124",
              fontFamily: "'Google Sans','Roboto',sans-serif",
            }}
          >
            {activeLabel}
          </Typography>
        </Box>

        {/* Scrollable content */}
        <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
