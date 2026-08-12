import { useState } from "react";
import { useParams, useNavigate } from "react-router";
import {
  Box,
  Typography,
  Chip,
  Button,
  Card,
  CardContent,
  Grid,
  LinearProgress,
  Avatar,
  AvatarGroup,
  Tooltip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Snackbar,
  Alert,
} from "@mui/material";
import { ArrowBack, Add, Edit, Delete, ChatBubbleOutline } from "@mui/icons-material";
import { useAddCommentMutation, useCreateSubItemMutation, useDeleteSubItemMutation, useGetProjectQuery, useGetUsersQuery, useUpdateSubItemMutation } from "../services/api";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../store/authSlice";
import {
  STATUS_MAP,
  PRIORITY_MAP,
  SUB_STATUS_MAP,
  formatDate,
  avatarColor,
  getInitials,
  isOverdue,
} from "../utils/helpers";

const INIT_SUB = {
  title: "",
  description: "",
  status: "Todo",
  priority: "Medium",
  assigneeId: "",
  startDate: "",
  dueDate: "",
  tags: [],
};

export default function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const [subDialog, setSubDialog] = useState(false);
  const [editSub, setEditSub] = useState(null);
  const [form, setForm] = useState(INIT_SUB);
  const [saving, setSaving] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [message, setMessage] = useState(null);
  const [commentTask, setCommentTask] = useState(null);
  const [commentText, setCommentText] = useState("");
  const { data: project, isLoading: loading, isError } = useGetProjectQuery(id);
  const { data: userData } = useGetUsersQuery({ pageSize: 100 });
  const [createSubItem] = useCreateSubItemMutation();
  const [updateSubItem] = useUpdateSubItemMutation();
  const [deleteSubItem] = useDeleteSubItemMutation();
  const [addComment, { isLoading: commenting }] = useAddCommentMutation();
  const users = userData?.items || [];

  const openCreate = () => {
    setEditSub(null);
    setForm(INIT_SUB);
    setTagInput("");
    setSubDialog(true);
  };

  const openEdit = (sub) => {
    setEditSub(sub);
    setForm({
      title: sub.title,
      description: sub.description || "",
      status: sub.status,
      priority: sub.priority,
      assigneeId: sub.assigneeId || "",
      startDate: sub.startDate?.slice(0, 10) || "",
      dueDate: sub.dueDate?.slice(0, 10) || "",
      tags: sub.tags || [],
    });
    setSubDialog(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        ...form,
        assigneeId: form.assigneeId || null,
        order: editSub?.order || 0,
      };
      if (editSub) await updateSubItem({ projectId: Number(id), subId: editSub.id, ...payload }).unwrap();
      else await createSubItem({ projectId: Number(id), ...payload }).unwrap();
      setSubDialog(false);
      setMessage({ severity: "success", text: editSub ? "Task updated" : "Task created" });
    } catch (err) {
      setMessage({ severity: "error", text: err.data?.message || "Unable to save task" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSub = async (subId) => {
    if (!confirm("Delete this task?")) return;
    try { await deleteSubItem({ projectId: Number(id), subId }).unwrap(); setMessage({ severity: "success", text: "Task deleted" }); }
    catch (err) { setMessage({ severity: "error", text: err.data?.message || "Unable to delete task" }); }
  };

  const handleAddComment = async () => {
    if (!commentText.trim()) return;
    try {
      await addComment({ projectId: Number(id), subId: commentTask.id, content: commentText.trim() }).unwrap();
      setCommentTask(null);
      setCommentText("");
      setMessage({ severity: "success", text: "Comment added" });
    } catch (err) {
      setMessage({ severity: "error", text: err.data?.message || "Unable to add comment" });
    }
  };

  if (loading)
    return (
      <Box sx={{ textAlign: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  if (isError || !project) return <Typography>Project not found or access denied</Typography>;

  const canManage = currentUser?.role === "Admin" || (currentUser?.role === "Manager" && project.managerId === currentUser.id);

  const statusInfo = STATUS_MAP[project.status] || {};
  const priorityInfo = PRIORITY_MAP[project.priority] || {};
  const subsByStatus = {
    Todo: project.subItems?.filter((s) => s.status === "Todo") || [],
    InProgress:
      project.subItems?.filter((s) => s.status === "InProgress") || [],
    Review: project.subItems?.filter((s) => s.status === "Review") || [],
    Done: project.subItems?.filter((s) => s.status === "Done") || [],
  };
  const sortedSubs = [...(project.subItems || [])].sort(
    (a, b) => a.id - b.id || a.order - b.order,
  );

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2, mb: 3, flexWrap: "wrap" }}>
        <IconButton onClick={() => navigate("/projects")}>
          <ArrowBack />
        </IconButton>
        <Box sx={{ flex: 1 }}>
          <Box
            sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 0.5 }}
          >
            <Typography
              variant="caption"
              color="primary.main"
              fontWeight={700}
              fontSize={13}
            >
              #{project.projectNo}
            </Typography>
            <Chip
              label={statusInfo.label}
              size="small"
              color={statusInfo.color || "default"}
            />
            <Chip
              label={priorityInfo.label}
              size="small"
              sx={{
                bgcolor: priorityInfo.color + "20",
                color: priorityInfo.color,
              }}
            />
          </Box>
          <Typography variant="h5" fontWeight={700}>
            {project.name}
          </Typography>
          {project.description && (
            <Typography color="text.secondary" mt={0.5}>
              {project.description}
            </Typography>
          )}
        </Box>
        {canManage && <Button variant="contained" startIcon={<Add />} onClick={openCreate}>
          Add task
        </Button>}
      </Box>

      {/* Info Cards */}
      <Grid container spacing={2} mb={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card>
            <CardContent>
              <Grid container spacing={3}>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">
                    Progress
                  </Typography>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      mt: 0.5,
                    }}
                  >
                    <LinearProgress
                      variant="determinate"
                      value={project.progress}
                      sx={{ flex: 1, height: 8, borderRadius: 4 }}
                    />
                    <Typography fontWeight={700} fontSize={14}>
                      {project.progress}%
                    </Typography>
                  </Box>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">
                    Total tasks
                  </Typography>
                  <Typography fontWeight={700} fontSize={20} mt={0.5}>
                    {project.subItems?.length || 0}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">
                    Start date
                  </Typography>
                  <Typography fontWeight={600} fontSize={14} mt={0.5}>
                    {formatDate(project.startDate)}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">
                   Due date
                  </Typography>
                  <Typography fontWeight={600} fontSize={14} mt={0.5}>
                    {formatDate(project.endDate)}
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Project Manager
              </Typography>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  mt: 1,
                  mb: 1.5,
                }}
              >
                <Avatar
                  sx={{
                    width: 32,
                    height: 32,
                    bgcolor: avatarColor(project.manager?.fullName || ""),
                    fontSize: 13,
                  }}
                >
                  {getInitials(project.manager?.fullName || "")}
                </Avatar>
                <Typography fontWeight={600} fontSize={14}>
                  {project.manager?.fullName}
                </Typography>
              </Box>
              <Typography variant="caption" color="text.secondary">
                Project Members ({project.members?.length || 0})
              </Typography>
              <AvatarGroup
                max={6}
                sx={{
                  mt: 0.5,
                  justifyContent: "flex-start",
                  "& .MuiAvatar-root": { width: 30, height: 30, fontSize: 12 },
                }}
              >
                {(project.members || []).map((m) => (
                  <Tooltip key={m.id} title={m.fullName}>
                    <Avatar sx={{ bgcolor: avatarColor(m.fullName) }}>
                      {getInitials(m.fullName)}
                    </Avatar>
                  </Tooltip>
                ))}
              </AvatarGroup>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Task List */}
      <Card>
        <CardContent>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              mb: 2,
            }}
          >
            <Typography variant="h6" fontWeight={600}>
              Tasks
            </Typography>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              {Object.entries(SUB_STATUS_MAP).map(([k, v]) => (
                <Chip
                  key={k}
                  size="small"
                  label={`${v.label} ${subsByStatus[k]?.length || 0}`}
                  sx={{ bgcolor: v.bg, color: v.color, fontWeight: 600 }}
                />
              ))}
            </Box>
          </Box>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow
                  sx={{
                    "& th": {
                      fontWeight: 600,
                      bgcolor: "#f8fafc",
                      borderBottom: "2px solid #e2e8f0",
                    },
                  }}
                >
                  <TableCell>Task ID</TableCell>
                  <TableCell>Title</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Priority</TableCell>
                  <TableCell>Assignee</TableCell>
                  <TableCell>Due date</TableCell>
                  <TableCell>Tags</TableCell>
                  <TableCell>Comments</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(!sortedSubs || sortedSubs.length === 0) && (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      align="center"
                      sx={{ py: 6, color: "text.secondary" }}
                    >
                      No tasks found
                    </TableCell>
                  </TableRow>
                )}
                {sortedSubs.map((sub) => {
                  const subStatus = SUB_STATUS_MAP[sub.status] || {};
                  const subPriority = PRIORITY_MAP[sub.priority] || {};
                  const overdue =
                    isOverdue(sub.dueDate) && sub.status !== "Done";
                  return (
                    <TableRow key={sub.id} hover>
                      <TableCell>
                        <Typography
                          variant="caption"
                          color="primary.main"
                          fontWeight={600}
                        >
                          {sub.subNo}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography fontSize={14} fontWeight={500}>
                          {sub.title}
                        </Typography>
                        {sub.description && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            display="block"
                            sx={{
                              maxWidth: 200,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {sub.description}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={subStatus.label}
                          size="small"
                          sx={{
                            bgcolor: subStatus.bg,
                            color: subStatus.color,
                            fontWeight: 600,
                            border: "none",
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography
                          fontSize={13}
                          sx={{ color: subPriority.color, fontWeight: 600 }}
                        >
                          {subPriority.label}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {sub.assignee ? (
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 0.5,
                            }}
                          >
                            <Avatar
                              sx={{
                                width: 24,
                                height: 24,
                                bgcolor: avatarColor(sub.assignee.fullName),
                                fontSize: 10,
                              }}
                            >
                              {getInitials(sub.assignee.fullName)}
                            </Avatar>
                            <Typography fontSize={13}>
                              {sub.assignee.fullName}
                            </Typography>
                          </Box>
                        ) : (
                          <Typography color="text.disabled" fontSize={13}>
                            Unassigned
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography
                          fontSize={13}
                          color={overdue ? "error.main" : "text.primary"}
                          fontWeight={overdue ? 600 : 400}
                        >
                          {formatDate(sub.dueDate)}
                          {overdue && " ⚠"}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Box
                          sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}
                        >
                          {(sub.tags || []).map((tag) => (
                            <Chip
                              key={tag}
                              label={tag}
                              size="small"
                              variant="outlined"
                              sx={{ height: 20, fontSize: 11 }}
                            />
                          ))}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Button size="small" startIcon={<ChatBubbleOutline />} onClick={() => { setCommentTask(sub); setCommentText(""); }}>
                          {sub.comments?.length || 0}
                        </Button>
                      </TableCell>
                      <TableCell align="right">
                        {(canManage || sub.assigneeId === currentUser?.id) && <IconButton size="small" onClick={() => openEdit(sub)}>
                          <Edit fontSize="small" />
                        </IconButton>}
                        {canManage && <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleDeleteSub(sub.id)}
                        >
                          <Delete fontSize="small" />
                        </IconButton>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      {/* Task Dialog */}
      <Dialog
        open={subDialog}
        onClose={() => setSubDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {editSub
            ? `Edit Task ${editSub.subNo}`
            : `Add Task to ${project.projectNo}`}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            <Grid size={12}>
              <TextField
                fullWidth
                size="small"
                label="Title *"
                value={form.title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, title: e.target.value }))
                }
              />
            </Grid>
            <Grid size={12}>
              <TextField
                fullWidth
                size="small"
                label="Description"
                multiline
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
              />
            </Grid>
            <Grid size={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Select
                  value={form.status}
                  label="Status"
                  onChange={(e) =>
                    setForm((f) => ({ ...f, status: e.target.value }))
                  }
                >
                  {Object.entries(SUB_STATUS_MAP).map(([k, v]) => (
                    <MenuItem key={k} value={k}>
                      {v.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Priority</InputLabel>
                <Select
                  value={form.priority}
                  label="Priority"
                  onChange={(e) =>
                    setForm((f) => ({ ...f, priority: e.target.value }))
                  }
                >
                  {Object.entries(PRIORITY_MAP).map(([k, v]) => (
                    <MenuItem key={k} value={k}>
                      {v.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={12}>
              <FormControl fullWidth size="small">
                <InputLabel>Assignee</InputLabel>
                <Select
                  value={form.assigneeId}
                  label="Assignee"
                  onChange={(e) =>
                    setForm((f) => ({ ...f, assigneeId: e.target.value }))
                  }
                >
                  <MenuItem value="">Unassigned</MenuItem>
                  {users.map((u) => (
                    <MenuItem key={u.id} value={u.id}>
                      {u.fullName}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={6}>
              <TextField
                fullWidth
                size="small"
                label="Start date"
                type="date"
                value={form.startDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, startDate: e.target.value }))
                }
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={6}>
              <TextField
                fullWidth
                size="small"
                label="Due date"
                type="date"
                value={form.dueDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, dueDate: e.target.value }))
                }
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={12}>
              <TextField
                fullWidth
                size="small"
                label="Add tags (press Enter to confirm)"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && tagInput.trim()) {
                    e.preventDefault();
                    if (!form.tags.includes(tagInput.trim()))
                      setForm((f) => ({
                        ...f,
                        tags: [...f.tags, tagInput.trim()],
                      }));
                    setTagInput("");
                  }
                }}
                helperText={
                  form.tags.length === 0
                    ? "No tags"
                    : form.tags.map((t) => `[${t}]`).join(" ")
                }
              />
              <Box sx={{ display: "flex", gap: 0.5, mt: 1, flexWrap: "wrap" }}>
                {form.tags.map((tag) => (
                  <Chip
                    key={tag}
                    label={tag}
                    size="small"
                    onDelete={() =>
                      setForm((f) => ({
                        ...f,
                        tags: f.tags.filter((t) => t !== tag),
                      }))
                    }
                  />
                ))}
              </Box>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSubDialog(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={saving || !form.title}
          >
            {saving ? <CircularProgress size={20} /> : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(commentTask)} onClose={() => setCommentTask(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Task Comments · {commentTask?.subNo}</DialogTitle>
        <DialogContent dividers>
          <Box sx={{ maxHeight: 260, overflowY: "auto", mb: 2 }}>
            {(commentTask?.comments || []).length === 0 ? (
              <Typography color="text.secondary" textAlign="center" sx={{ py: 3 }}>No comments yet</Typography>
            ) : (commentTask?.comments || []).map((comment) => (
              <Box key={comment.id} sx={{ mb: 1.5 }}>
                <Typography fontSize={13} fontWeight={700}>{comment.author?.fullName || "User"}</Typography>
                <Typography variant="body2">{comment.content}</Typography>
              </Box>
            ))}
          </Box>
          <TextField fullWidth multiline minRows={3} label="Add a comment" value={commentText} onChange={(event) => setCommentText(event.target.value)} inputProps={{ maxLength: 2000 }} />
        </DialogContent>
        <DialogActions><Button onClick={() => setCommentTask(null)}>Cancel</Button><Button variant="contained" onClick={handleAddComment} disabled={!commentText.trim() || commenting}>Post comment</Button></DialogActions>
      </Dialog>
      <Snackbar open={Boolean(message)} autoHideDuration={3500} onClose={() => setMessage(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}><Alert severity={message?.severity || "info"} onClose={() => setMessage(null)}>{message?.text}</Alert></Snackbar>
    </Box>
  );
}
