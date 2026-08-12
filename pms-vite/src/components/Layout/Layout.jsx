import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import {
  AppBar, Avatar, Badge, Box, Button, Divider, Drawer, IconButton, List,
  ListItemButton, ListItemIcon, ListItemText, Menu, MenuItem, Toolbar,
  Tooltip, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import {
  AccountTreeOutlined, DashboardOutlined, Logout, Menu as MenuIcon,
  NotificationsOutlined, PeopleOutlined, ViewKanbanOutlined,
} from "@mui/icons-material";
import { loggedOut, selectCurrentUser } from "../../store/authSlice";
import {
  api, useGetNotificationsQuery, useGetUnreadNotificationCountQuery,
  useLogoutMutation, useMarkAllNotificationsReadMutation, useMarkNotificationReadMutation,
} from "../../services/api";
import { avatarColor, getInitials } from "../../utils/helpers";

const COLLAPSED_WIDTH = 76;
const EXPANDED_WIDTH = 256;
const NAV = [
  { path: "/dashboard", label: "Dashboard", icon: DashboardOutlined },
  { path: "/projects", label: "Projects", icon: AccountTreeOutlined },
  { path: "/kanban", label: "Kanban", icon: ViewKanbanOutlined },
  { path: "/personnel", label: "People", icon: PeopleOutlined },
];

function Brand({ expanded }) {
  return (
    <Box sx={{ height: 64, display: "flex", alignItems: "center", justifyContent: expanded ? "flex-start" : "center", gap: expanded ? 1.25 : 0, px: expanded ? 2.25 : 0, transition: "padding 220ms ease, gap 220ms ease" }}>
      <Box sx={{ width: 32, height: 32, minWidth: 32, flexShrink: 0, borderRadius: 2, bgcolor: "primary.main", display: "grid", placeItems: "center", color: "white", fontWeight: 800 }}>A</Box>
      <Box sx={{ width: expanded ? 168 : 0, overflow: "hidden", opacity: expanded ? 1 : 0, transform: expanded ? "translateX(0)" : "translateX(-8px)", transition: "width 220ms ease, opacity 180ms ease, transform 220ms ease", whiteSpace: "nowrap" }}><Typography fontWeight={700} lineHeight={1.2}>Astra</Typography><Typography variant="caption" color="text.secondary">Project Management</Typography></Box>
    </Box>
  );
}

export default function Layout() {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("md"));
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [drawerExpanded, setDrawerExpanded] = useState(false);
  const [userAnchor, setUserAnchor] = useState(null);
  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const [logoutRequest] = useLogoutMutation();
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead] = useMarkAllNotificationsReadMutation();
  const { data: unread } = useGetUnreadNotificationCountQuery(undefined, { pollingInterval: 30000, skipPollingIfUnfocused: true });
  const { data: notificationData } = useGetNotificationsQuery({ pageSize: 6 });
  const notifications = notificationData?.items || [];
  const activeLabel = NAV.find((item) => location.pathname.startsWith(item.path))?.label || (location.pathname === "/notifications" ? "Notifications" : "Project Management");

  const handleLogout = async () => {
    setUserAnchor(null);
    try { await logoutRequest().unwrap(); } catch { /* local logout still applies */ }
    dispatch(loggedOut());
    dispatch(api.util.resetApiState());
    navigate("/login", { replace: true });
  };

  const openNotification = async (item) => {
    if (!item.isRead) await markRead(item.id);
    setNotificationAnchor(null);
    if (item.route) navigate(item.route);
  };

  const drawer = (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Brand expanded={!desktop || drawerExpanded} />
      <Divider />
      <List sx={{ px: 1.25, py: 2, flex: 1 }}>
        {NAV.map(({ path, label, icon: Icon }) => (
          <ListItemButton key={path} component={NavLink} to={path} onClick={() => setMobileOpen(false)}
            selected={location.pathname.startsWith(path)} sx={{ mb: 0.5, borderRadius: 2 }}>
            <Tooltip title={!drawerExpanded && desktop ? label : ""} placement="right">
              <ListItemIcon sx={{ minWidth: 40 }}><Icon fontSize="small" /></ListItemIcon>
            </Tooltip>
            <ListItemText primary={label} primaryTypographyProps={{ fontSize: 14, fontWeight: 600, noWrap: true }} sx={{ opacity: !desktop || drawerExpanded ? 1 : 0, transition: "opacity 160ms ease" }} />
          </ListItemButton>
        ))}
      </List>
      <Divider />
      <Button onClick={(event) => setUserAnchor(event.currentTarget)} sx={{ m: 1.25, p: 1, justifyContent: "flex-start", color: "text.primary", textAlign: "left" }}>
        <Avatar sx={{ width: 34, height: 34, mr: 1.25, bgcolor: avatarColor(user?.fullName), fontSize: 12 }}>{getInitials(user?.fullName || user?.username)}</Avatar>
        <Box sx={{ minWidth: 0, opacity: !desktop || drawerExpanded ? 1 : 0, transition: "opacity 160ms ease", whiteSpace: "nowrap" }}><Typography fontSize={13} fontWeight={700} noWrap>{user?.fullName}</Typography><Typography variant="caption" color="text.secondary">{user?.role}</Typography></Box>
      </Button>
    </Box>
  );

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Drawer variant={desktop ? "permanent" : "temporary"} open={desktop || mobileOpen} onClose={() => setMobileOpen(false)}
        onMouseEnter={() => desktop && setDrawerExpanded(true)} onMouseLeave={() => desktop && setDrawerExpanded(false)}
        ModalProps={{ keepMounted: true }} sx={{ "& .MuiDrawer-paper": { width: desktop ? (drawerExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH) : EXPANDED_WIDTH, boxSizing: "border-box", borderRightColor: "divider", overflowX: "hidden", transition: theme.transitions.create("width", { duration: theme.transitions.duration.shorter }), boxShadow: desktop && drawerExpanded ? "8px 0 24px rgba(15, 23, 42, 0.12)" : "none" } }}>{drawer}</Drawer>
      <Box sx={{ ml: { md: `${COLLAPSED_WIDTH}px` }, minWidth: 0 }}>
        <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: "divider" }}>
          <Toolbar sx={{ minHeight: "64px !important", px: { xs: 1.5, sm: 3 } }}>
            {!desktop && <IconButton onClick={() => setMobileOpen(true)} sx={{ mr: 1 }}><MenuIcon /></IconButton>}
            <Typography sx={{ flex: 1, fontWeight: 700 }}>{activeLabel}</Typography>
            <Tooltip title="Notifications">
              <IconButton onClick={(event) => setNotificationAnchor(event.currentTarget)}><Badge badgeContent={unread?.count || 0} color="error"><NotificationsOutlined /></Badge></IconButton>
            </Tooltip>
            {!desktop && <Avatar onClick={(event) => setUserAnchor(event.currentTarget)} sx={{ ml: 1, width: 32, height: 32, bgcolor: avatarColor(user?.fullName), fontSize: 11, cursor: "pointer" }}>{getInitials(user?.fullName)}</Avatar>}
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ p: { xs: 1.5, sm: 2.5, lg: 3 }, width: "100%", minWidth: 0 }}><Outlet /></Box>
      </Box>

      <Menu anchorEl={userAnchor} open={Boolean(userAnchor)} onClose={() => setUserAnchor(null)} PaperProps={{ sx: { minWidth: 220 } }}>
        <Box sx={{ px: 2, py: 1.25 }}><Typography fontWeight={700}>{user?.fullName}</Typography><Typography variant="caption" color="text.secondary">{user?.email}</Typography></Box>
        <Divider /><MenuItem onClick={handleLogout}><Logout fontSize="small" sx={{ mr: 1.5 }} />Sign out</MenuItem>
      </Menu>

      <Menu anchorEl={notificationAnchor} open={Boolean(notificationAnchor)} onClose={() => setNotificationAnchor(null)} PaperProps={{ sx: { width: { xs: "calc(100vw - 24px)", sm: 390 }, maxHeight: 520 } }}>
        <Box sx={{ px: 2, py: 1.25, display: "flex", alignItems: "center", justifyContent: "space-between" }}><Typography fontWeight={700}>Notifications</Typography>{(unread?.count || 0) > 0 && <Button size="small" onClick={() => markAllRead()}>Mark all read</Button>}</Box>
        <Divider />
        {notifications.length === 0 ? <Typography color="text.secondary" textAlign="center" sx={{ py: 4 }}>No notifications</Typography> : notifications.map((item) => (
          <MenuItem key={item.id} onClick={() => openNotification(item)} sx={{ whiteSpace: "normal", alignItems: "flex-start", gap: 1.25, py: 1.25, bgcolor: item.isRead ? "transparent" : "action.hover" }}>
            <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: item.isRead ? "transparent" : "primary.main", mt: 0.75, flexShrink: 0 }} />
            <Box><Typography fontSize={13} fontWeight={700}>{item.title}</Typography><Typography fontSize={12} color="text.secondary">{item.message}</Typography></Box>
          </MenuItem>
        ))}
        <Divider /><MenuItem onClick={() => { setNotificationAnchor(null); navigate("/notifications"); }} sx={{ justifyContent: "center", color: "primary.main", fontSize: 13 }}>View all notifications</MenuItem>
      </Menu>
    </Box>
  );
}
