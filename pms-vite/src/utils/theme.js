import { createTheme } from "@mui/material/styles";

const theme = createTheme({
  palette: {
    primary: {
      main: "#1A73E8",
      light: "#4285F4",
      dark: "#1557B0",
      contrastText: "#fff",
    },
    secondary: { main: "#34A853", contrastText: "#fff" },
    error: { main: "#EA4335" },
    warning: { main: "#F9AB00" },
    success: { main: "#34A853" },
    info: { main: "#4285F4" },
    background: { default: "#F8F9FA", paper: "#FFFFFF" },
    text: { primary: "#202124", secondary: "#5F6368", disabled: "#9AA0A6" },
    divider: "#E8EAED",
  },
  typography: {
    fontFamily: "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    h4: { fontWeight: 400 },
    h5: { fontWeight: 400 },
    h6: { fontWeight: 500 },
    button: { textTransform: "none", fontWeight: 500 },
  },
  shape: { borderRadius: 4 },

  // Flat — no shadows except dialogs
  shadows: [
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "0 4px 20px rgba(0,0,0,0.12)",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
  ],

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        "*, *::before, *::after": {
          boxSizing: "border-box",
        },
        body: {
          background: "#F8F9FA",
          WebkitFontSmoothing: "antialiased",
        },
        "::-webkit-scrollbar": {
          width: 8,
          height: 8,
        },
        "::-webkit-scrollbar-thumb": {
          background: "#DADCE0",
          borderRadius: 4,
        },
        "::-webkit-scrollbar-thumb:hover": {
          background: "#9AA0A6",
        },
      },
    },

    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 4,
          fontWeight: 500,
          boxShadow: "none",
          "&:hover": { boxShadow: "none" },
        },
        contained: {
          "&:hover": { boxShadow: "none", filter: "brightness(0.94)" },
        },
        outlined: {
          borderColor: "#DADCE0",
          color: "#1A73E8",
          "&:hover": { borderColor: "#DADCE0", bgcolor: "#F8F9FA" },
        },
        text: {
          "&:hover": { bgcolor: "rgba(26,115,232,0.06)" },
        },
      },
    },

    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: "none",
          border: "1px solid #E8EAED",
          borderRadius: 8,
        },
      },
    },

    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { backgroundImage: "none" },
        outlined: { borderColor: "#E8EAED" },
      },
    },

    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 500,
          borderRadius: 4,
          height: 22,
          fontSize: "0.75rem",
        },
        sizeSmall: { height: 20, fontSize: "0.6875rem" },
      },
    },

    MuiTextField: {
      defaultProps: { variant: "outlined" },
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            borderRadius: 4,
            "& fieldset": { borderColor: "#DADCE0" },
            "&:hover fieldset": { borderColor: "#9AA0A6" },
            "&.Mui-focused fieldset": {
              borderColor: "#1A73E8",
              borderWidth: 2,
            },
          },
          "& .MuiInputLabel-root": { color: "#5F6368" },
          "& .MuiInputLabel-root.Mui-focused": { color: "#1A73E8" },
        },
      },
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 4 },
        notchedOutline: { borderColor: "#DADCE0" },
      },
    },

    MuiSelect: {
      styleOverrides: {
        outlined: { borderRadius: 4 },
      },
    },

    MuiTableCell: {
      styleOverrides: {
        root: { borderBottomColor: "#E8EAED", padding: "10px 14px" },
        head: {
          color: "#5F6368",
          fontWeight: 500,
          fontSize: "0.8rem",
          bgcolor: "#F8F9FA",
        },
      },
    },

    MuiTableRow: {
      styleOverrides: {
        root: { "&:hover": { bgcolor: "#F8F9FA" } },
      },
    },

    MuiDivider: {
      styleOverrides: { root: { borderColor: "#E8EAED" } },
    },

    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 2, height: 4, bgcolor: "#E8EAED" },
        bar: { borderRadius: 2 },
      },
    },

    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 8,
          boxShadow: "0 8px 30px rgba(0,0,0,0.15)",
        },
      },
    },

    MuiDialogTitle: {
      styleOverrides: {
        root: { fontSize: "1rem", fontWeight: 500, color: "#202124", pb: 1 },
      },
    },

    MuiAppBar: {
      styleOverrides: {
        root: { boxShadow: "none" },
      },
    },

    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          bgcolor: "#202124",
          fontSize: "0.75rem",
          borderRadius: 4,
          padding: "4px 8px",
        },
      },
    },

    MuiSwitch: {
      styleOverrides: {
        track: { borderRadius: 8, backgroundColor: "#DADCE0", opacity: 1 },
      },
    },

    MuiTab: {
      styleOverrides: {
        root: { textTransform: "none", fontWeight: 400, fontSize: "0.875rem" },
      },
    },

    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 4,
          "&.Mui-selected": { bgcolor: "#E8F0FE", color: "#1A73E8" },
          "&.Mui-selected:hover": { bgcolor: "#D2E3FC" },
          "&:hover": { bgcolor: "#F1F3F4" },
        },
      },
    },

    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 4 },
      },
    },
  },
});

export default theme;
