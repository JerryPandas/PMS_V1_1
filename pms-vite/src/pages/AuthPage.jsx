import { useState } from "react";
import { useNavigate, useLocation } from "react-router";
import { useDispatch } from "react-redux";
import {
  Box,
  TextField,
  Button,
  Typography,
  InputAdornment,
  IconButton,
  Alert,
  CircularProgress,
} from "@mui/material";
import { Visibility, VisibilityOff } from "@mui/icons-material";
import { useLoginMutation, useRegisterMutation } from "../services/api";
import { credentialsReceived } from "../store/authSlice";

export default function AuthPage({ mode = "login" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const [loginRequest] = useLoginMutation();
  const [registerRequest] = useRegisterMutation();
  const isLogin = mode === "login";

  const [form, setForm] = useState({
    username: "",
    password: "",
    email: "",
    fullName: "",
    confirmPassword: "",
  });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!isLogin && form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      if (isLogin) {
        const data = await loginRequest({
          username: form.username,
          password: form.password,
        }).unwrap();
        dispatch(credentialsReceived({
          ...data,
          refreshTokenExpiresAt: new Date(data.refreshTokenExpiresAt).getTime(),
        }));
        navigate(location.state?.from || "/dashboard", { replace: true });
      } else {
        await registerRequest({
          username: form.username,
          password: form.password,
          email: form.email,
          fullName: form.fullName,
        }).unwrap();
        setSuccess("Account created. Redirecting to sign in…");
        setTimeout(() => navigate("/login"), 1000);
      }
    } catch (err) {
      setError(err.data?.message || "Request failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ── shared input style ──────────────────────────────────────────
  const inputSx = {
    "& .MuiOutlinedInput-root": {
      borderRadius: "4px",
      fontSize: "1rem",
      "& fieldset": { borderColor: "#DADCE0" },
      "&:hover fieldset": { borderColor: "#AECBFA" },
      "&.Mui-focused fieldset": { borderColor: "#1A73E8", borderWidth: "2px" },
    },
    "& .MuiInputLabel-root.Mui-focused": { color: "#1A73E8" },
    "& .MuiInputBase-input": { py: "14px", px: "16px" },
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#f5f5f5", // solid Google blue background
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        px: 2,
        py: 4,
      }}
    >
      {/* White card */}
      <Box
        sx={{
          width: "100%",
          maxWidth: 448,
          bgcolor: "#fff",
          borderRadius: "8px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.2)",
          overflow: "hidden",
        }}
      >
        {/* Card header */}
        <Box sx={{ px: 4, pt: 4, pb: 3, textAlign: "left" }}>
          {/* Logo */}
          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 1.25,
              mb: 3,
            }}
          >
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <rect width="28" height="28" rx="5" fill="#1A73E8" />
              <rect x="7" y="8" width="5" height="12" rx="1" fill="white" />
              <rect x="15" y="8" width="6" height="5" rx="1" fill="white" />
              <rect
                x="15"
                y="15"
                width="6"
                height="5"
                rx="1"
                fill="white"
                opacity="0.7"
              />
            </svg>
            <Typography
              sx={{
                fontSize: "1.0625rem",
                fontWeight: 500,
                color: "#202124",
                fontFamily: "'Google Sans', 'Roboto', sans-serif",
                letterSpacing: "0",
              }}
            >
              Astra Project Management
            </Typography>
          </Box>

          <Typography
            sx={{
              fontSize: "1.5rem",
              fontWeight: 400,
              color: "#202124",
              mb: 0.75,
              fontFamily: "'Google Sans', 'Roboto', sans-serif",
            }}
          >
            {isLogin ? "Sign in" : "Create account"}
          </Typography>
        </Box>

        {/* Form body */}
        <Box component="form" onSubmit={handleSubmit} sx={{ px: 4, pb: 4 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2.5, fontSize: "0.875rem" }}>
              {error}
            </Alert>
          )}
          {success && (
            <Alert severity="success" sx={{ mb: 2.5, fontSize: "0.875rem" }}>
              {success}
            </Alert>
          )}

          <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {!isLogin && (
              <TextField
                fullWidth
                label="Full name"
                value={form.fullName}
                onChange={set("fullName")}
                required
                autoFocus={!isLogin}
                sx={inputSx}
              />
            )}

            <TextField
              fullWidth
              label="Username"
              value={form.username}
              onChange={set("username")}
              required
              autoFocus={isLogin}
              autoComplete="username"
              sx={inputSx}
            />

            {!isLogin && (
              <TextField
                fullWidth
                label="Email"
                type="email"
                value={form.email}
                onChange={set("email")}
                required
                sx={inputSx}
              />
            )}

            <TextField
              fullWidth
              label="Password"
              type={showPwd ? "text" : "password"}
              value={form.password}
              onChange={set("password")}
              required
              autoComplete={isLogin ? "current-password" : "new-password"}
              sx={inputSx}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      onClick={() => setShowPwd((v) => !v)}
                      edge="end"
                      tabIndex={-1}
                      sx={{ mr: 0.5, color: "#5F6368" }}
                    >
                      {showPwd ? (
                        <VisibilityOff fontSize="small" />
                      ) : (
                        <Visibility fontSize="small" />
                      )}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            {!isLogin && (
              <TextField
                fullWidth
                label="Confirm password"
                type="password"
                value={form.confirmPassword}
                onChange={set("confirmPassword")}
                required
                error={
                  !!form.confirmPassword &&
                  form.confirmPassword !== form.password
                }
                helperText={
                  form.confirmPassword && form.confirmPassword !== form.password
                    ? "Passwords do not match"
                    : ""
                }
                sx={inputSx}
              />
            )}

            {/* Action row */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                mt: 0.5,
              }}
            >
              <Button
                variant="text"
                onClick={() => navigate(isLogin ? "/register" : "/login")}
                sx={{
                  color: "#1A73E8",
                  fontWeight: 500,
                  fontSize: "0.875rem",
                  px: 1.5,
                  py: 1,
                  borderRadius: "4px",
                  "&:hover": { bgcolor: "rgba(26,115,232,0.06)" },
                }}
              >
                {isLogin ? "Create account" : "Back to sign in"}
              </Button>

              <Button
                type="submit"
                variant="contained"
                disabled={loading}
                sx={{
                  bgcolor: "#1A73E8",
                  color: "#fff",
                  fontWeight: 500,
                  fontSize: "0.875rem",
                  px: 3,
                  py: 1,
                  borderRadius: "4px",
                  boxShadow: "none",
                  minWidth: 100,
                  "&:hover": { bgcolor: "#1765CC", boxShadow: "none" },
                  "&:active": { bgcolor: "#1558B0" },
                  "&.Mui-disabled": { bgcolor: "#A8C7FA", color: "#fff" },
                }}
              >
                {loading ? (
                  <CircularProgress size={18} sx={{ color: "#fff" }} />
                ) : isLogin ? (
                    "Sign in"
                ) : (
                    "Create account"
                )}
              </Button>
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Footer links */}
      <Box sx={{ position: "fixed", bottom: 20, display: "flex", gap: 3 }}>
        {["Privacy", "Terms", "Help"].map((t) => (
          <Typography
            key={t}
            sx={{
              fontSize: "0.75rem",
              color: "rgba(255,255,255,0.75)",
              cursor: "pointer",
              "&:hover": { color: "#fff" },
            }}
          >
            {t}
          </Typography>
        ))}
      </Box>
    </Box>
  );
}
