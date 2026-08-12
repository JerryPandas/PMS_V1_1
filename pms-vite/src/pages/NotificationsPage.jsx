import { useState } from "react";
import { useNavigate } from "react-router";
import { Box, Button, Card, Chip, CircularProgress, Divider, FormControlLabel, Pagination, Switch, Typography } from "@mui/material";
import { NotificationsNone } from "@mui/icons-material";
import { useGetNotificationsQuery, useMarkAllNotificationsReadMutation, useMarkNotificationReadMutation } from "../services/api";
import { formatDateTime } from "../utils/helpers";

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { data, isLoading } = useGetNotificationsQuery({ page, pageSize: 15, unreadOnly: unreadOnly || undefined });
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead] = useMarkAllNotificationsReadMutation();
  const items = data?.items || [];

  const open = async (item) => {
    if (!item.isRead) await markRead(item.id);
    if (item.route) navigate(item.route);
  };

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", justifyContent: "space-between", mb: 2.5 }}>
        <Box><Typography variant="h5" fontWeight={700}>Notifications</Typography><Typography color="text.secondary" variant="body2">{data?.totalCount || 0} total</Typography></Box>
        <Box><FormControlLabel control={<Switch checked={unreadOnly} onChange={(event) => { setUnreadOnly(event.target.checked); setPage(1); }} />} label="Unread only" /><Button onClick={() => markAllRead()}>Mark all read</Button></Box>
      </Box>
      <Card>
        {isLoading ? <Box sx={{ py: 8, textAlign: "center" }}><CircularProgress /></Box> : items.length === 0 ? <Box sx={{ py: 8, textAlign: "center" }}><NotificationsNone sx={{ fontSize: 44, color: "text.disabled" }} /><Typography color="text.secondary">No notifications</Typography></Box> : items.map((item, index) => (
          <Box key={item.id}><Box onClick={() => open(item)} sx={{ p: 2, display: "flex", gap: 1.5, cursor: item.route ? "pointer" : "default", bgcolor: item.isRead ? "transparent" : "action.hover", "&:hover": { bgcolor: "action.selected" } }}>
            <Box sx={{ flex: 1 }}><Box sx={{ display: "flex", gap: 1, alignItems: "center" }}><Typography fontWeight={700}>{item.title}</Typography>{!item.isRead && <Chip label="Unread" color="primary" size="small" />}</Box><Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>{item.message}</Typography><Typography color="text.disabled" variant="caption">{formatDateTime(item.createdAt)}</Typography></Box>
          </Box>{index < items.length - 1 && <Divider />}</Box>
        ))}
      </Card>
      {data?.totalCount > 15 && <Pagination sx={{ mt: 2, display: "flex", justifyContent: "center" }} page={page} count={Math.ceil(data.totalCount / 15)} onChange={(_, value) => setPage(value)} />}
    </Box>
  );
}
