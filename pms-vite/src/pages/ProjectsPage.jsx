import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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
} from "@mui/material";
import { Add, Search, Edit, Delete, OpenInNew } from "@mui/icons-material";
import { projectsApi, usersApi } from "../services/api";
import {
  STATUS_MAP,
  PRIORITY_MAP,
  formatDate,
  avatarColor,
  getInitials,
} from "../utils/helpers";
import useAuthStore from "../store/authStore";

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
  const { user } = useAuthStore();
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editProject, setEditProject] = useState(null);
  const [form, setForm] = useState(INIT_FORM);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [pRes, uRes] = await Promise.all([
        projectsApi.getAll({ search, status: statusFilter || undefined }),
        usersApi.getAll({ pageSize: 100 }),
      ]);
      setProjects(pRes.data.data?.items || []);
      setUsers(uRes.data.data?.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search, statusFilter]);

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
      if (editProject) await projectsApi.update(editProject.id, payload);
      else await projectsApi.create(payload);
      setDialogOpen(false);
      load();
    } catch (err) {
      alert(err.response?.data?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!confirm(`Delete project "${p.name}"?`)) return;
    await projectsApi.delete(p.id);
    load();
  };

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 3,
        }}
      >
        <Typography variant="h5" fontWeight={700}>
          Projects
        </Typography>
        <Button variant="contained" startIcon={<Add />} onClick={openCreate}>
          New Project
        </Button>
      </Box>

      {/* Filters */}
      <Box sx={{ display: "flex", gap: 2, mb: 3 }}>
        <TextField
          size="small"
          placeholder="Search by name or project no..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search fontSize="small" />
              </InputAdornment>
            ),
          }}
          sx={{ minWidth: 280 }}
        />
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Status</InputLabel>
          <Select
            value={statusFilter}
            label="Status"
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <MenuItem value="">All</MenuItem>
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
            <Grid item xs={12}>
              <Card>
                <CardContent sx={{ textAlign: "center", py: 8 }}>
                  <Typography color="text.secondary">
                    No projects yet. Click "New Project" to get started.
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          )}
          {projects.map((p) => {
            const statusInfo = STATUS_MAP[p.status] || {};
            const priorityInfo = PRIORITY_MAP[p.priority] || {};
            return (
              <Grid item xs={12} sm={6} lg={4} key={p.id}>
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
                        <IconButton size="small" onClick={() => openEdit(p)}>
                          <Edit fontSize="small" />
                        </IconButton>
                        {user?.role === "Admin" && (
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
                        / {p.subItems?.length || 0} tasks done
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

      {/* Create / Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {editProject ? "Edit Project" : "New Project"}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            <Grid item xs={12} sm={5}>
              <TextField
                fullWidth
                size="small"
                label="Project No *"
                value={form.projectNo}
                onChange={(e) =>
                  setForm((f) => ({ ...f, projectNo: e.target.value }))
                }
                placeholder="e.g. 26aa01"
                disabled={!!editProject}
                helperText="Cannot be changed after creation"
              />
            </Grid>
            <Grid item xs={12} sm={7}>
              <TextField
                fullWidth
                size="small"
                label="Project Name *"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
              />
            </Grid>
            <Grid item xs={12}>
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
            <Grid item xs={6}>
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
            <Grid item xs={6}>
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
            <Grid item xs={6}>
              <TextField
                fullWidth
                size="small"
                label="Start Date"
                type="date"
                value={form.startDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, startDate: e.target.value }))
                }
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                size="small"
                label="End Date"
                type="date"
                value={form.endDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, endDate: e.target.value }))
                }
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth size="small">
                <InputLabel>Project Manager *</InputLabel>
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
            <Grid item xs={12}>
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
                  <TextField {...params} label="Team Members" />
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
    </Box>
  );
}
