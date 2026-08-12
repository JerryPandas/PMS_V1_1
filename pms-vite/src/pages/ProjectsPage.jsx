import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  Typography,
  Chip,
  Avatar,
  AvatarGroup,
  TextField,
  Select,
  MenuItem,
  InputAdornment,
  IconButton,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Autocomplete,
  CircularProgress,
  Tooltip,
  Pagination,
  Snackbar,
  Alert,
} from "@mui/material";
import { Add, Search, Edit, Delete, OpenInNew } from "@mui/icons-material";
import { useCreateProjectMutation, useDeleteProjectMutation, useGetProjectsQuery, useGetUsersQuery, useUpdateProjectMutation } from "../services/api";
import {
  STATUS_MAP,
  PRIORITY_MAP,
  formatDate,
  avatarColor,
  getInitials,
} from "../utils/helpers";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../store/authSlice";

const INIT_FORM = {
  projectNo: "",
  name: "",
  description: "",
  status: "Planning",
  priority: "Medium",
  startDate: "",
  endDate: "",
  managerId: "",
  memberIds: [],
};

export default function ProjectsPage() {
  const navigate = useNavigate();
  const user = useSelector(selectCurrentUser);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editProject, setEditProject] = useState(null);
  const [form, setForm] = useState(INIT_FORM);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const { data: projectData, isLoading: loading, isFetching } = useGetProjectsQuery({ page, pageSize: 12, search: debouncedSearch || undefined, status: statusFilter || undefined });
  const { data: userData } = useGetUsersQuery({ pageSize: 100 });
  const [createProject] = useCreateProjectMutation();
  const [updateProject] = useUpdateProjectMutation();
  const [deleteProject] = useDeleteProjectMutation();
  const projects = projectData?.items || [];
  const users = userData?.items || [];

  useEffect(() => {
    const timer = setTimeout(() => { setDebouncedSearch(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const openCreate = () => {
    setEditProject(null);
    setForm({ ...INIT_FORM, managerId: user?.id || "" });
    setDialogOpen(true);
  };

  const openEdit = (p) => {
    setEditProject(p);
    setForm({
      projectNo: p.projectNo,
      name: p.name,
      description: p.description || "",
      status: p.status,
      priority: p.priority,
      startDate: p.startDate?.slice(0, 10) || "",
      endDate: p.endDate?.slice(0, 10) || "",
      managerId: p.managerId,
      memberIds: p.members?.map((m) => m.id) || [],
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { ...form, managerId: Number(form.managerId) };
      if (editProject) await updateProject({ id: editProject.id, ...payload }).unwrap();
      else await createProject(payload).unwrap();
      setDialogOpen(false);
      setMessage({ severity: "success", text: editProject ? "Project updated" : "Project created" });
    } catch (err) {
      setMessage({ severity: "error", text: err.data?.message || "Unable to save project" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!confirm(`Delete project “${p.name}”?`)) return;
    try {
      await deleteProject(p.id).unwrap();
      setMessage({ severity: "success", text: "Project deleted" });
    } catch (err) {
      setMessage({ severity: "error", text: err.data?.message || "Unable to delete project" });
    }
  };

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 2,
          flexWrap: "wrap",
          mb: 3,
        }}
      >
        <Typography variant="h5" fontWeight={700}>
          Projects
        </Typography>
        {(user?.role === "Admin" || user?.role === "Manager") && <Button variant="contained" startIcon={<Add />} onClick={openCreate}>
          New project
        </Button>}
      </Box>

      {/* Filters */}
      <Box sx={{ display: "flex", gap: 2, mb: 3, flexWrap: "wrap" }}>
        <TextField
          size="small"
          placeholder="Search by project name or number…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search fontSize="small" />
              </InputAdornment>
            ),
          }}
          sx={{ minWidth: { xs: "100%", sm: 280 }, flex: { xs: "1 1 100%", sm: "0 1 auto" } }}
        />
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Status</InputLabel>
          <Select
            value={statusFilter}
            label="Status"
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          >
            <MenuItem value="">All statuses</MenuItem>
            {Object.entries(STATUS_MAP).map(([k, v]) => (
              <MenuItem key={k} value={k}>
                {v.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {loading ? (
        <Box sx={{ textAlign: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={3}>
          {projects.length === 0 && (
            <Grid size={12}>
              <Card>
                <CardContent sx={{ textAlign: "center", py: 8 }}>
                  <Typography color="text.secondary">
                    No projects found
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          )}
          {projects.map((p) => {
            const statusInfo = STATUS_MAP[p.status] || {};
            const priorityInfo = PRIORITY_MAP[p.priority] || {};
            return (
              <Grid size={{ xs: 12, sm: 6, lg: 4, xl: 3 }} key={p.id}>
                <Card
                  sx={{
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    cursor: "pointer",
                    transition: "box-shadow 0.2s",
                    "&:hover": { boxShadow: "0 4px 20px rgba(0,0,0,0.12)" },
                  }}
                >
                  <CardContent sx={{ flex: 1 }}>
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        mb: 1,
                      }}
                    >
                      <Box sx={{ display: "flex", gap: 1 }}>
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
                            border: "none",
                          }}
                        />
                      </Box>
                      <Box>
                        <Tooltip title="View details">
                          <IconButton
                            size="small"
                            onClick={() => navigate(`/projects/${p.id}`)}
                          >
                            <OpenInNew fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {(user?.role === "Admin" || (user?.role === "Manager" && p.managerId === user.id)) && <IconButton size="small" onClick={() => openEdit(p)}>
                          <Edit fontSize="small" />
                        </IconButton>}
                        {(user?.role === "Admin" || (user?.role === "Manager" && p.managerId === user.id)) && (
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDelete(p)}
                          >
                            <Delete fontSize="small" />
                          </IconButton>
                        )}
                      </Box>
                    </Box>

                    <Typography
                      variant="caption"
                      color="primary.main"
                      fontWeight={600}
                    >
                      #{p.projectNo}
                    </Typography>
                    <Typography
                      variant="h6"
                      fontWeight={600}
                      mb={0.5}
                      mt={0.25}
                      onClick={() => navigate(`/projects/${p.id}`)}
                    >
                      {p.name}
                    </Typography>
                    {p.description && (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        mb={1.5}
                        sx={{
                          overflow: "hidden",
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                        }}
                      >
                        {p.description}
                      </Typography>
                    )}

                    <Box sx={{ mb: 1.5 }}>
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          mb: 0.5,
                        }}
                      >
                        <Typography variant="caption" color="text.secondary">
                          Progress
                        </Typography>
                        <Typography variant="caption" fontWeight={600}>
                          {p.progress}%
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={p.progress}
                        sx={{ height: 6, borderRadius: 3 }}
                      />
                      <Typography variant="caption" color="text.secondary">
                        {p.subItems?.filter((s) => s.status === "Done")
                          .length || 0}{" "}
                        / {p.subItems?.length || 0} tasks completed
                      </Typography>
                    </Box>

                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <AvatarGroup
                        max={4}
                        sx={{
                          "& .MuiAvatar-root": {
                            width: 28,
                            height: 28,
                            fontSize: 11,
                          },
                        }}
                      >
                        {(p.members || []).map((m) => (
                          <Tooltip key={m.id} title={m.fullName}>
                            <Avatar sx={{ bgcolor: avatarColor(m.fullName) }}>
                              {getInitials(m.fullName)}
                            </Avatar>
                          </Tooltip>
                        ))}
                      </AvatarGroup>
                      <Typography variant="caption" color="text.secondary">
                        {formatDate(p.startDate)} – {formatDate(p.endDate)}
                      </Typography>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}
      {projectData?.totalCount > 12 && <Pagination sx={{ mt: 3, display: "flex", justifyContent: "center" }} page={page} count={Math.ceil(projectData.totalCount / 12)} onChange={(_, value) => setPage(value)} disabled={isFetching} />}

      {/* Create / Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {editProject ? "Edit project" : "New project"}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            <Grid size={{ xs: 12, sm: 5 }}>
              <TextField
                fullWidth
                size="small"
                label="Project number *"
                value={form.projectNo}
                onChange={(e) =>
                  setForm((f) => ({ ...f, projectNo: e.target.value }))
                }
                placeholder="e.g. 26aa01"
                disabled={!!editProject}
                helperText="Cannot be changed after creation"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 7 }}>
              <TextField
                fullWidth
                size="small"
                label="Project name *"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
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
                  {Object.entries(STATUS_MAP).map(([k, v]) => (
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
                label="End date"
                type="date"
                value={form.endDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, endDate: e.target.value }))
                }
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={12}>
              <FormControl fullWidth size="small">
                <InputLabel>Project manager *</InputLabel>
                <Select
                  value={form.managerId}
                  label="Project Manager *"
                  onChange={(e) =>
                    setForm((f) => ({ ...f, managerId: e.target.value }))
                  }
                >
                  {users.map((u) => (
                    <MenuItem key={u.id} value={u.id}>
                      {u.fullName}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={12}>
              <Autocomplete
                multiple
                size="small"
                options={users}
                value={users.filter((u) => form.memberIds.includes(u.id))}
                getOptionLabel={(o) => o.fullName}
                onChange={(_, vals) =>
                  setForm((f) => ({ ...f, memberIds: vals.map((v) => v.id) }))
                }
                renderInput={(params) => (
                  <TextField {...params} label="Project members" />
                )}
                renderTags={(vals, getProps) =>
                  vals.map((v, i) => (
                    <Chip
                      key={v.id}
                      label={v.fullName}
                      size="small"
                      {...getProps({ index: i })}
                    />
                  ))
                }
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={saving || !form.projectNo || !form.name}
          >
            {saving ? <CircularProgress size={20} /> : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={Boolean(message)} autoHideDuration={3500} onClose={() => setMessage(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}><Alert severity={message?.severity || "info"} onClose={() => setMessage(null)}>{message?.text}</Alert></Snackbar>
    </Box>
  );
}
