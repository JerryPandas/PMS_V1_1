import { useEffect, useState } from "react";
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  Grid,
  Avatar,
  Chip,
  TextField,
  InputAdornment,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
  CircularProgress,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  Tooltip,
  Switch,
  Pagination,
  Snackbar,
  Alert,
} from "@mui/material";
import { Add, Search, Edit, Person } from "@mui/icons-material";
import { useCreateUserMutation, useGetUsersQuery, useGetUserStatsQuery, useUpdateUserMutation } from "../services/api";
import { ROLE_MAP, avatarColor, getInitials } from "../utils/helpers";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../store/authSlice";

const INIT_FORM = {
  username: "",
  password: "",
  email: "",
  fullName: "",
  role: "Member",
  department: "",
  phone: "",
  position: "",
};

export default function PersonnelPage() {
  const currentUser = useSelector(selectCurrentUser);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [form, setForm] = useState(INIT_FORM);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const { data, isLoading: loading, isFetching } = useGetUsersQuery({ search: debouncedSearch || undefined, role: roleFilter || undefined, page, pageSize: 20 });
  const { data: stats } = useGetUserStatsQuery();
  const [createUser] = useCreateUserMutation();
  const [updateUser] = useUpdateUserMutation();
  const users = data?.items || [];
  const total = data?.totalCount || 0;

  useEffect(() => {
    const timer = setTimeout(() => { setDebouncedSearch(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const openCreate = () => {
    setEditUser(null);
    setForm(INIT_FORM);
    setDialogOpen(true);
  };

  const openEdit = (u) => {
    setEditUser(u);
    setForm({
      username: u.username,
      password: "",
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      department: u.department || "",
      phone: u.phone || "",
      position: u.position || "",
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editUser) {
        await updateUser({ id: editUser.id,
          email: form.email,
          fullName: form.fullName,
          role: form.role,
          department: form.department,
          phone: form.phone,
          position: form.position,
          isActive: editUser.isActive,
        }).unwrap();
      } else {
        await createUser(form).unwrap();
      }
      setDialogOpen(false);
      setMessage({ severity: "success", text: editUser ? "User updated" : "User added" });
    } catch (err) {
      setMessage({ severity: "error", text: err.data?.message || "Unable to save user" });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u) => {
    try { await updateUser({ id: u.id,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      department: u.department,
      phone: u.phone,
      position: u.position,
      isActive: !u.isActive,
    }).unwrap(); } catch (err) { setMessage({ severity: "error", text: err.data?.message || "Unable to update status" }); }
  };

  const isAdmin = currentUser?.role === "Admin";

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
        <Box>
          <Typography variant="h5" fontWeight={700}>
            People
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {total} total
          </Typography>
        </Box>
        {isAdmin && (
          <Button variant="contained" startIcon={<Add />} onClick={openCreate}>
            Add user
          </Button>
        )}
      </Box>

      {/* Role stats */}
      <Grid container spacing={2} mb={3}>
        {Object.entries(ROLE_MAP).map(([role, info]) => (
          <Grid size={{ xs: 12, sm: 4 }} key={role}>
            <Card>
              <CardContent
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 2,
                  py: "16px !important",
                }}
              >
                <Person sx={{ color: `${info.color}.main`, fontSize: 32 }} />
                <Box>
                  <Typography variant="h5" fontWeight={700}>
                    {role === "Admin" ? stats?.admins || 0 : role === "Manager" ? stats?.managers || 0 : stats?.members || 0}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {info.label}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Filters */}
      <Box sx={{ display: "flex", gap: 2, mb: 3, flexWrap: "wrap" }}>
        <TextField
          size="small"
          placeholder="Search name, username, or email…"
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
          <InputLabel>Role</InputLabel>
          <Select
            value={roleFilter}
            label="Role"
            onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
          >
            <MenuItem value="">All roles</MenuItem>
            {Object.entries(ROLE_MAP).map(([k, v]) => (
              <MenuItem key={k} value={k}>
                {v.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {/* Table */}
      <Card>
        <TableContainer>
          <Table>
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
                <TableCell>User</TableCell>
                <TableCell>Contact</TableCell>
                <TableCell>Department / Position</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Status</TableCell>
                {isAdmin && <TableCell align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <CircularProgress />
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    align="center"
                    sx={{ py: 6, color: "text.secondary" }}
                  >
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                users.map((u) => {
                  const roleInfo = ROLE_MAP[u.role] || ROLE_MAP.Member;
                  return (
                    <TableRow
                      key={u.id}
                      hover
                      sx={{ opacity: u.isActive ? 1 : 0.5 }}
                    >
                      <TableCell>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 1.5,
                          }}
                        >
                          <Avatar
                            sx={{
                              width: 38,
                              height: 38,
                              bgcolor: avatarColor(u.fullName),
                              fontSize: 14,
                              fontWeight: 700,
                            }}
                          >
                            {getInitials(u.fullName)}
                          </Avatar>
                          <Box>
                            <Typography fontWeight={600} fontSize={14}>
                              {u.fullName}
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              @{u.username}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography fontSize={14}>{u.email}</Typography>
                        {u.phone && (
                          <Typography variant="caption" color="text.secondary">
                            {u.phone}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        {u.department && (
                          <Typography fontSize={14}>{u.department}</Typography>
                        )}
                        {u.position && (
                          <Typography variant="caption" color="text.secondary">
                            {u.position}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={roleInfo.label}
                          size="small"
                          color={roleInfo.color}
                          variant="filled"
                        />
                      </TableCell>
                      <TableCell>
                        {isAdmin ? (
                          <Tooltip
                            title={
                              u.id === currentUser?.id
                                ? "Cannot deactivate yourself"
                                : ""
                            }
                          >
                            <span>
                              <Switch
                                size="small"
                                checked={u.isActive}
                                onChange={() => handleToggleActive(u)}
                                disabled={u.id === currentUser?.id}
                              />
                            </span>
                          </Tooltip>
                        ) : (
                          <Chip
                              label={u.isActive ? "Active" : "Inactive"}
                            size="small"
                            color={u.isActive ? "success" : "default"}
                          />
                        )}
                      </TableCell>
                      {isAdmin && (
                        <TableCell align="right">
                          <IconButton size="small" onClick={() => openEdit(u)}>
                            <Edit fontSize="small" />
                          </IconButton>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
      {total > 20 && <Pagination sx={{ mt: 3, display: "flex", justifyContent: "center" }} page={page} count={Math.ceil(total / 20)} onChange={(_, value) => setPage(value)} disabled={isFetching} />}

      {/* Create / Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>{editUser ? "Edit user" : "Add user"}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            {!editUser && (
              <>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Username *"
                    value={form.username}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, username: e.target.value }))
                    }
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Initial password *"
                    type="password"
                    value={form.password}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, password: e.target.value }))
                    }
                  />
                </Grid>
              </>
            )}
            <Grid size={12}>
              <TextField
                fullWidth
                size="small"
                label="Full name *"
                value={form.fullName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fullName: e.target.value }))
                }
              />
            </Grid>
            <Grid size={12}>
              <TextField
                fullWidth
                size="small"
                label="Email *"
                value={form.email}
                onChange={(e) =>
                  setForm((f) => ({ ...f, email: e.target.value }))
                }
              />
            </Grid>
            <Grid size={6}>
              <TextField
                fullWidth
                size="small"
                label="Phone"
                value={form.phone}
                onChange={(e) =>
                  setForm((f) => ({ ...f, phone: e.target.value }))
                }
              />
            </Grid>
            <Grid size={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Role</InputLabel>
                <Select
                  value={form.role}
                  label="Role"
                  onChange={(e) =>
                    setForm((f) => ({ ...f, role: e.target.value }))
                  }
                >
                  {Object.entries(ROLE_MAP).map(([k, v]) => (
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
                label="Department"
                value={form.department}
                onChange={(e) =>
                  setForm((f) => ({ ...f, department: e.target.value }))
                }
              />
            </Grid>
            <Grid size={6}>
              <TextField
                fullWidth
                size="small"
                label="Position"
                value={form.position}
                onChange={(e) =>
                  setForm((f) => ({ ...f, position: e.target.value }))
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
            disabled={
              saving ||
              !form.fullName ||
              !form.email ||
              (!editUser && (!form.username || !form.password))
            }
          >
            {saving ? <CircularProgress size={20} /> : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={Boolean(message)} autoHideDuration={3500} onClose={() => setMessage(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}><Alert severity={message?.severity || "info"} onClose={() => setMessage(null)}>{message?.text}</Alert></Snackbar>
    </Box>
  );
}
