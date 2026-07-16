import { useEffect, useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  LinearProgress,
  Avatar,
  Chip,
  Skeleton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Divider,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
} from "@mui/material";
import {
  AccountTree,
  CheckCircle,
  TrendingUp,
  Group,
} from "@mui/icons-material";
import { BarChart } from "@mui/x-charts/BarChart";
import { LineChart } from "@mui/x-charts/LineChart";
import { PieChart } from "@mui/x-charts/PieChart";
import { ChartsTooltip } from "@mui/x-charts/ChartsTooltip";
import { projectsApi, usersApi } from "../services/api";
import {
  STATUS_MAP,
  PRIORITY_MAP,
  SUB_STATUS_MAP,
  formatDate,
  avatarColor,
  getInitials,
} from "../utils/helpers";

// Google palette
const G_BLUE = "#1A73E8";
const G_GREEN = "#34A853";
const G_YELLOW = "#FBBC04";
const G_RED = "#EA4335";
const G_PURPLE = "#9334E6";

function StatCard({ icon, label, value, color, sub }) {
  return (
    <Card>
      <CardContent sx={{ p: 2.5 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
          }}
        >
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              bgcolor: color + "14",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Box sx={{ color, display: "flex", fontSize: 22 }}>{icon}</Box>
          </Box>
        </Box>
        <Typography
          sx={{
            fontSize: "1.75rem",
            fontWeight: 400,
            mt: 1.5,
            mb: 0.25,
            color: "#202124",
            lineHeight: 1,
          }}
        >
          {value}
        </Typography>
        <Typography
          sx={{ fontSize: "0.8125rem", color: "#5F6368", fontWeight: 500 }}
        >
          {label}
        </Typography>
        {sub && (
          <Typography variant="caption" sx={{ color: "#5a5d5f" }}>
            {sub}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

function buildSubStatusData(subItems) {
  const counts = {};
  subItems.forEach((s) => {
    counts[s.status] = (counts[s.status] || 0) + 1;
  });
  return Object.entries(SUB_STATUS_MAP).map(([k, v]) => ({
    name: v.label,
    count: counts[k] || 0,
    fill: v.color,
  }));
}

function buildPriorityData(subItems) {
  const counts = {};
  subItems.forEach((s) => {
    counts[s.priority] = (counts[s.priority] || 0) + 1;
  });
  return Object.entries(PRIORITY_MAP).map(([k, v]) => ({
    name: v.label,
    value: counts[k] || 0,
    fill: v.color,
  }));
}

function buildExpectedData(projects) {
  return projects
    .map((p) => {
      const expected = (p.subItems || []).filter(
        (s) => s.dueDate && s.status !== "Done",
      ).length;
      return { name: p.name, expected };
    })
    .filter((d) => d.expected > 0)
    .sort((a, b) => b.expected - a.expected);
}

function buildMonthlyData(projects) {
  const months = {};
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = d.toLocaleString("en-US", { month: "short" });
    months[key] = { month: key, Created: 0, Completed: 0 };
  }
  projects.forEach((p) => {
    const key = new Date(p.createdAt).toLocaleString("en-US", {
      month: "short",
    });
    if (months[key]) months[key].Created++;
    if (p.status === "Completed") {
      const uk = new Date(p.updatedAt).toLocaleString("en-US", {
        month: "short",
      });
      if (months[uk]) months[uk].Completed++;
    }
  });
  return Object.values(months);
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      projectsApi.getStats(),
      projectsApi.getAll({ pageSize: 100 }),
      usersApi.getAll({ pageSize: 8 }),
    ])
      .then(([s, p, u]) => {
        setStats(s.data.data);
        setProjects(p.data.data?.items || []);
        setUsers(u.data.data?.items || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading)
    return (
      <Grid container spacing={2.5}>
        {Array(8)
          .fill(0)
          .map((_, i) => (
            <Grid item xs={12} sm={6} md={3} key={i}>
              <Skeleton
                height={110}
                variant="rounded"
                sx={{ borderRadius: 2 }}
              />
            </Grid>
          ))}
      </Grid>
    );

  const allSubItems = projects.flatMap((p) => p.subItems || []);
  const subStatusData = buildSubStatusData(allSubItems);
  const priorityData = buildPriorityData(allSubItems);
  const monthlyData = buildMonthlyData(projects);
  const expectedData = buildExpectedData(projects);
  const totalExpected = expectedData.reduce((s, d) => s + d.expected, 0);
  const completionRate = stats?.totalSubItems
    ? Math.round((stats.completedSubItems / stats.totalSubItems) * 100)
    : 0;

  const cardSx = {
    border: "1px solid #E8EAED",
    boxShadow: "none",
    borderRadius: 2,
    "&:hover": { boxShadow: "0 1px 4px rgba(0,0,0,0.1)" },
    transition: "box-shadow 0.15s",
  };

  return (
    <Box>
      <Typography sx={{ fontSize: "0.8125rem", color: "#5F6368", mb: 3 }}>
        {projects.length} projects · {allSubItems.length} tasks
      </Typography>

      {/* Stat cards */}
      <Grid container spacing={2} mb={3}>
        {[
          {
            icon: <AccountTree />,
            label: "Total Projects",
            value: stats?.totalProjects || 0,
            color: G_BLUE,
            sub: `${stats?.inProgress || 0} active`,
          },
          {
            icon: <TrendingUp />,
            label: "In Progress",
            value: stats?.inProgress || 0,
            color: G_YELLOW,
            sub: "Active projects",
          },
          {
            icon: <CheckCircle />,
            label: "Completed",
            value: stats?.completed || 0,
            color: G_GREEN,
            sub: "Finished",
          },
          {
            icon: <Group />,
            label: "Team Members",
            value: users.length,
            color: G_PURPLE,
            sub: "Active users",
          },
        ].map((c, i) => (
          <Grid item xs={6} sm={3} key={i}>
            <StatCard {...c} />
          </Grid>
        ))}
      </Grid>

      {/* Row 1: Gantt chart */}
      <Grid container spacing={2} mb={2}>
        <Grid item xs={12}>
          <Card sx={cardSx}>
            <CardContent>
              <Typography
                sx={{
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  color: "#202124",
                  mb: 2,
                }}
              >
                Task Timeline (by Assignee)
              </Typography>
              <GanttChart projects={projects} />
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Row 2: Trend + Expected Tasks */}
      <Grid container spacing={2} mb={2}>
        <Grid item xs={12} md={7}>
          <Card sx={{ ...cardSx, display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flexGrow: 1, pb: '16px !important' }}>
              <Typography
                sx={{
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  color: "#202124",
                  mb: 3,
                }}
              >
                Project Trend
              </Typography>
              <Box sx={{ width: '100%', height: 220 }}>
                <LineChart
                  height={220}
                  /* 增加了 left 和 bottom 边距，确保 Y 轴文字和底部图例不重叠 */
                  margin={{ top: 10, right: 15, bottom: 55, left: 35 }}
                  xAxis={[
                    {
                      scaleType: "band",
                      data: monthlyData.map((d) => d.month),
                      tickFontSize: 11,
                      tickLabelStyle: { fill: "#70757a" },
                      axisLine: false,
                      tickLine: false,
                    },
                  ]}
                  yAxis={[
                    {
                      tickFontSize: 11,
                      tickLabelStyle: { fill: "#70757a" },
                      axisLine: false,
                      tickLine: false,
                    },
                  ]}
                  grid={{ horizontal: true }}
                  slotProps={{
                    legend: {
                      direction: "row",
                      position: { vertical: "bottom", horizontal: "middle" },
                      padding: { top: 15 }, // 给图例留出顶部间距，防止贴着 X 轴
                      labelStyle: { fontSize: 12, fill: "#5f6368" }
                    },
                    area: { fillOpacity: 0.08 }, // 调浅 area 填充，避免抢走线条焦点
                  }}
                  series={[
                    {
                      data: monthlyData.map((d) => d.Created),
                      label: "Created",
                      area: true,
                      color: G_BLUE,
                      showMark: true, // 开启微小数据点，增强视线引导
                      curve: "linear",
                    },
                    {
                      data: monthlyData.map((d) => d.Completed),
                      label: "Completed",
                      area: true,
                      color: G_GREEN,
                      showMark: true,
                      curve: "linear",
                    },
                  ]}
                >
                  <ChartsTooltip />
                </LineChart>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card sx={{ ...cardSx, height: "100%", display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flexGrow: 1, pb: '16px !important' }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  mb: 2,
                }}
              >
                <Typography
                  sx={{
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    color: "#202124",
                  }}
                >
                  Expected Tasks by Project
                </Typography>
                {totalExpected > 0 && (
                  <Chip
                    size="small"
                    label={`${totalExpected} expected`}
                    sx={{
                      bgcolor: G_BLUE + "14",
                      color: G_BLUE,
                      fontWeight: 700,
                      height: 20,
                      fontSize: 11,
                    }}
                  />
                )}
              </Box>
              {expectedData.length === 0 ? (
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    height: 220,
                  }}
                >
                  <Typography sx={{ color: "#9AA0A6", fontSize: "0.875rem" }}>
                    No scheduled tasks
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ maxHeight: 220, overflowY: "auto", pr: 0.5 }}>
                  <BarChart
                    height={Math.max(180, expectedData.length * 40)}
                    layout="horizontal"
                    /* 1. 调大 left 到 120px，给 Y 轴文字腾出足够的位置 */
                    margin={{ top: 10, right: 20, bottom: 25, left: 150 }}
                    yAxis={[
                      {
                        scaleType: "band",
                        data: expectedData.map((d) => d.name),
                        axisLine: false,
                        tickLine: false,
                        /* 2. 精细控制 Y 轴文本，防止超长文字溢出 */
                        tickLabelStyle: {
                          fill: "#5F6368",
                          fontSize: 11,
                          /* 限制最大宽度，超过该宽度时文字会自动显示省略号（如 "Very Long Proj..."） */
                          width: 100,
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap"
                        },
                      },
                    ]}
                    xAxis={[
                      {
                        tickFontSize: 11,
                        tickLabelStyle: { fill: "#9AA0A6" },
                        axisLine: false,
                        tickLine: false,
                      },
                    ]}
                    grid={{ vertical: true }}
                    slotProps={{
                      legend: { hidden: true }
                    }}
                    series={[
                      {
                        data: expectedData.map((d) => d.expected),
                        label: "Expected",
                        color: G_BLUE,
                        valueFormatter: (v) => `${v}`,
                        highlightScope: { highlight: "item" },
                      },
                    ]}
                  >
                    <ChartsTooltip />
                  </BarChart>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

      </Grid>

      {/* Row 3: Tasks overview (status + priority) */}
      <Grid container spacing={2} mb={2}>
        <Grid item xs={12} md={6}>
          <Card sx={{ ...cardSx, display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flexGrow: 1, pb: '16px !important' }}>
              <Typography
                sx={{
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  color: "#202124",
                  mb: 2,
                }}
              >
                Task Status
              </Typography>
              {subStatusData.every((d) => d.count === 0) ? (
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    height: 240,
                  }}
                >
                  <Typography sx={{ color: "#9AA0A6", fontSize: "0.875rem" }}>
                    No tasks
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  {/* 使用 donut 环形图设计会比纯实心饼图显得更精致现代 */}
                  <PieChart
                    series={[
                      {
                        data: subStatusData.map((d) => ({
                          id: d.name,
                          value: d.count,
                          label: d.name,
                          color: d.fill,
                        })),
                        innerRadius: "60%", // 开启中空环形
                        outerRadius: "85%",
                        paddingAngle: 3,
                        cornerRadius: 4,
                        highlightScope: { fade: "global", highlight: "item" },
                      },
                    ]}
                    height={180}
                    margin={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    slotProps={{ legend: { hidden: true } }}
                  >
                    <ChartsTooltip />
                  </PieChart>

                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "center",
                      gap: 2,
                      flexWrap: "wrap",
                      mt: 2,
                      mb: 1,
                    }}
                  >
                    {subStatusData.map((d) => (
                      <Box
                        key={d.name}
                        sx={{ display: "flex", alignItems: "center", gap: 0.8 }}
                      >
                        <Box
                          sx={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            bgcolor: d.fill,
                          }}
                        />
                        <Typography variant="caption" sx={{ color: "#5F6368", fontWeight: 500 }}>
                          {d.name} ({d.count})
                        </Typography>
                      </Box>
                    ))}
                  </Box>

                  <Typography
                    variant="caption"
                    sx={{ color: "#70757a", mt: 1, fontWeight: 500 }}
                  >
                    {stats?.completedSubItems || 0} / {stats?.totalSubItems || 0} tasks · {completionRate}% done
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ ...cardSx, height: "100%", display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flexGrow: 1, pb: '16px !important' }}>
              <Typography
                sx={{
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  color: "#202124",
                  mb: 2,
                }}
              >
                Task Priority
              </Typography>
              <Box sx={{ width: '100%', height: 240 }}>
                <BarChart
                  height={240}
                  /* 预留出底部的图例与 X 轴刻度空间 */
                  margin={{ top: 10, right: 15, bottom: 45, left: 35 }}
                  xAxis={[
                    {
                      scaleType: "band",
                      data: priorityData.map((d) => d.name),
                      tickFontSize: 11,
                      tickLabelStyle: { fill: "#5F6368" },
                      axisLine: false,
                      tickLine: false,
                    },
                  ]}
                  yAxis={[
                    {
                      tickFontSize: 11,
                      tickLabelStyle: { fill: "#5F6368" },
                      axisLine: false,
                      tickLine: false,
                    },
                  ]}
                  grid={{ horizontal: true }}
                  slotProps={{
                    legend: {
                      direction: "row",
                      position: { vertical: "bottom", horizontal: "middle" },
                      padding: { top: 15 },
                      labelStyle: { fontSize: 12, fill: "#5f6368" }
                    },
                  }}
                  series={[
                    {
                      data: priorityData.map((d) => d.value),
                      label: "Tasks",
                      color: G_BLUE,
                      valueFormatter: (v) => `${v}`,
                    },
                  ]}
                >
                  <ChartsTooltip />
                </BarChart>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Row 4: Recent projects + team */}
      <Grid container spacing={2} mb={2}>
        <Grid item xs={12} md={7}>
          <Card sx={cardSx}>
            <CardContent>
              <Typography
                sx={{
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  color: "#202124",
                  mb: 2,
                }}
              >
                Recent Projects
              </Typography>
              {projects.slice(0, 5).length === 0 && (
                <Typography
                  sx={{
                    color: "#9AA0A6",
                    textAlign: "center",
                    py: 4,
                    fontSize: "0.875rem",
                  }}
                >
                  No projects yet
                </Typography>
              )}
              {projects.slice(0, 5).map((p, i) => (
                <Box key={p.id}>
                  {i > 0 && <Divider sx={{ my: 1.5 }} />}
                  <Box
                    sx={{ cursor: "pointer", "&:hover": { opacity: 0.75 } }}
                    onClick={() => navigate(`/projects/${p.id}`)}
                  >
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        mb: 0.75,
                      }}
                    >
                      <Box>
                        <Typography
                          sx={{
                            fontWeight: 500,
                            fontSize: "0.875rem",
                            color: "#202124",
                          }}
                        >
                          {p.name}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ color: "#1A73E8", fontWeight: 500 }}
                        >
                          #{p.projectNo}
                        </Typography>
                      </Box>
                      <Chip
                        label={STATUS_MAP[p.status]?.label}
                        size="small"
                        color={STATUS_MAP[p.status]?.color || "default"}
                      />
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <LinearProgress
                        variant="determinate"
                        value={p.progress}
                        sx={{ flex: 1 }}
                        color={p.progress === 100 ? "success" : "primary"}
                      />
                      <Typography
                        variant="caption"
                        sx={{ minWidth: 32, color: "#5F6368", fontWeight: 500 }}
                      >
                        {p.progress}%
                      </Typography>
                    </Box>
                    <Typography variant="caption" sx={{ color: "#9AA0A6" }}>
                      {p.subItems?.length || 0} tasks · Due{" "}
                      {formatDate(p.endDate)}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card sx={cardSx}>
            <CardContent>
              <Typography
                sx={{
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  color: "#202124",
                  mb: 2,
                }}
              >
                Team
              </Typography>
              <List disablePadding>
                {users.slice(0, 6).map((u) => (
                  <ListItem key={u.id} disablePadding sx={{ mb: 1 }}>
                    <ListItemAvatar sx={{ minWidth: 40 }}>
                      <Avatar
                        sx={{
                          bgcolor: avatarColor(u.fullName),
                          width: 32,
                          height: 32,
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        {getInitials(u.fullName)}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Typography
                          sx={{
                            fontSize: "0.875rem",
                            fontWeight: 500,
                            color: "#202124",
                          }}
                        >
                          {u.fullName}
                        </Typography>
                      }
                      secondary={
                        <Typography
                          sx={{ fontSize: "0.75rem", color: "#5F6368" }}
                        >
                          {u.department || u.position || "—"}
                        </Typography>
                      }
                    />
                    <Chip
                      size="small"
                      label={u.role}
                      color={
                        u.role === "Admin"
                          ? "error"
                          : u.role === "Manager"
                            ? "warning"
                            : "default"
                      }
                      variant="outlined"
                    />
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}

// ─── Gantt Chart Component ────────────────────────────────────────────────────
// Layout: sticky left label column + fixed-px-per-month scrollable timeline

const GANTT_COLORS = {
  Todo: { bar: "#DADCE0", text: "#5F6368", label: "To Do" },
  InProgress: { bar: "#AECBFA", text: "#1557B0", label: "In Progress" },
  Review: { bar: "#FDD663", text: "#B06000", label: "In Review" },
  Done: { bar: "#81C995", text: "#1E8E3E", label: "Done" },
};

const DAY_MS = 86400000;
const MONTH_PX = 120; // fixed pixels per month — controls horizontal scale
const ROW_H = 30; // px per task row
const HDR_H = 34; // header height
const LBL_W = 160; // sticky left column width (px)

function ganttComputeRange(projects) {
  let min = null;
  let max = null;

  projects.forEach((proj) =>
    (proj.subItems || []).forEach((task) => {
      if (!task.startDate && !task.dueDate) return;

      const s = +new Date(task.startDate || task.dueDate);
      const e = +new Date(task.dueDate || task.startDate);

      if (min === null || s < min) min = s;
      if (max === null || e > max) max = e;
    }),
  );

  if (min === null) {
    const now = new Date();
    min = +new Date(now.getFullYear(), now.getMonth(), 1);
    max = +new Date(now.getFullYear(), now.getMonth() + 6, 1);
  }

  const start = new Date(min);
  start.setDate(1);

  const end = new Date(max);
  end.setMonth(end.getMonth() + 3); // 原来是+2，改为+3更安全
  end.setDate(1);

  return {
    start: +start,
    end: +end,
  };
}

function monthsBetween(start, end) {
  const s = new Date(start);
  const e = new Date(end);

  return (
    (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth())
  );
}

function ganttBuildGroups(projects) {
  const map = new Map();
  projects.forEach((proj) => {
    (proj.subItems || []).forEach((task) => {
      if (!task.startDate && !task.dueDate) return;
      const key = task.assigneeId ?? "unassigned";
      const name = task.assignee?.fullName || "Unassigned";
      if (!map.has(key)) map.set(key, { name, tasks: [] });
      const s = +new Date(task.startDate || task.dueDate);
      const e = +new Date(task.dueDate || task.startDate);
      map.get(key).tasks.push({
        id: task.id,
        title: task.title,
        status: task.status || "Todo",
        priority: task.priority,
        projectName: proj.name,
        startDate: task.startDate,
        dueDate: task.dueDate,
        startMs: s,
        endMs: Math.max(e, s + DAY_MS),
      });
    });
  });
  return [...map.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((g) => ({
      ...g,
      tasks: [...g.tasks].sort((a, b) => a.startMs - b.startMs),
    }));
}

function ganttMonthTicks(start, end) {
  const ticks = [];
  const d = new Date(start);

  d.setDate(1);

  while (d <= end) {
    ticks.push({
      ms: +d,
      label: d.toLocaleString("en-US", {
        month: "short",
        year: "2-digit",
      }),
    });

    d.setMonth(d.getMonth() + 1);
  }

  return ticks;
}

// ms → px offset from range start
function ganttPx(ms, start) {
  const d = new Date(ms);
  const s = new Date(start);

  const monthDiff =
    (d.getFullYear() - s.getFullYear()) * 12 + (d.getMonth() - s.getMonth());

  const dayOffset = (d.getDate() - 1) / 30;

  return (monthDiff + dayOffset) * MONTH_PX;
}

function ganttTotalPx(start, end) {
  return monthsBetween(start, end) * MONTH_PX;
}

// ── Task tooltip ──────────────────────────────────────────────────────────────
function GanttTooltip({ task, anchorEl, onClose }) {
  if (!anchorEl || !task) return null;
  const c = GANTT_COLORS[task.status] || GANTT_COLORS.Todo;
  const rect = anchorEl.getBoundingClientRect();
  return (
    <>
      <Box
        onClick={onClose}
        sx={{ position: "fixed", inset: 0, zIndex: 1200 }}
      />
      <Box
        sx={{
          position: "fixed",
          top: rect.bottom + 6,
          left: Math.min(rect.left, window.innerWidth - 260),
          zIndex: 1300,
          bgcolor: "#fff",
          border: "1px solid #E8EAED",
          borderRadius: 2,
          p: 1.5,
          boxShadow: "0 4px 16px rgba(0,0,0,0.14)",
          minWidth: 220,
          maxWidth: 260,
          pointerEvents: "auto",
        }}
      >
        <Typography
          sx={{
            fontWeight: 600,
            fontSize: "0.8125rem",
            color: "#202124",
            mb: 0.5,
          }}
        >
          {task.title}
        </Typography>
        <Typography sx={{ fontSize: "0.75rem", color: "#5F6368", mb: 0.75 }}>
          {task.projectName}
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 0.5 }}>
          <Box
            sx={{
              width: 10,
              height: 10,
              borderRadius: 0.5,
              bgcolor: c.bar,
              flexShrink: 0,
            }}
          />
          <Typography
            sx={{ fontSize: "0.75rem", color: c.text, fontWeight: 500 }}
          >
            {c.label}
          </Typography>
          {task.priority && (
            <Typography sx={{ fontSize: "0.75rem", color: "#9AA0A6" }}>
              · {task.priority}
            </Typography>
          )}
        </Box>
        <Typography sx={{ fontSize: "0.75rem", color: "#9AA0A6" }}>
          {formatDate(task.startDate)} → {formatDate(task.dueDate)}
        </Typography>
      </Box>
    </>
  );
}

// ── Main GanttChart ───────────────────────────────────────────────────────────
function GanttChart({ projects }) {
  const [selectedProject, setSelectedProject] = useState("__all__");
  const [tooltip, setTooltip] = useState({ task: null, el: null });

  const filtered = useMemo(
    () =>
      selectedProject === "__all__"
        ? projects
        : projects.filter((p) => String(p.id) === selectedProject),
    [projects, selectedProject],
  );

  const range = useMemo(() => ganttComputeRange(filtered), [filtered]);
  const groups = useMemo(() => ganttBuildGroups(filtered), [filtered]);
  const ticks = useMemo(() => ganttMonthTicks(range.start, range.end), [range]);

  const px = useCallback((ms) => ganttPx(ms, range.start), [range.start]);

  const totalPx = ganttTotalPx(range.start, range.end);
  const todayMs = Date.now();
  const todayX = Math.max(0, Math.min(px(todayMs), totalPx));
  const showToday = todayMs >= range.start && todayMs <= range.end;

  const isEmpty = groups.length === 0;
  const totalTasks = groups.reduce((s, g) => s + g.tasks.length, 0);

  return (
    <Box>
      {/* ── Filter — always visible ───────────────────────────────── */}
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
        <FormControl size="small" sx={{ minWidth: 220 }}>
          <InputLabel>Project</InputLabel>
          <Select
            label="Project"
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
          >
            <MenuItem value="__all__">All projects</MenuItem>
            {projects.map((p) => (
              <MenuItem key={p.id} value={String(p.id)}>
                {p.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        {!isEmpty && (
          <Typography variant="caption" sx={{ color: "#9AA0A6" }}>
            {groups.length} assignees · {totalTasks} tasks
          </Typography>
        )}
      </Box>

      {/* ── Empty state ───────────────────────────────────────────── */}
      {isEmpty ? (
        <Box
          sx={{
            textAlign: "center",
            py: 6,
            border: "1px dashed #DADCE0",
            borderRadius: 1.5,
          }}
        >
          <Typography sx={{ color: "#9AA0A6", fontSize: "0.875rem" }}>
            No tasks with dates found
          </Typography>
        </Box>
      ) : (
        /* ── Chart wrapper: outer border + clip ─────────────────── */
        <Box
          sx={{
            border: "1px solid #E8EAED",
            borderRadius: 1.5,
            overflow: "hidden",
          }}
        >
          {/* Inner: sticky left col + scrollable right area side by side */}
          <Box sx={{ display: "flex", width: "100%" }}>
            {/* ── LEFT: sticky label column ──────────────────────── */}
            <Box
              sx={{
                flexShrink: 0,
                width: LBL_W,
                zIndex: 10,
                // Sticky via position, needs scrollable parent
                position: "sticky",
                left: 0,
                bgcolor: "#fff",
                borderRight: "1px solid #E8EAED",
              }}
            >
              {/* Header cell */}
              <Box
                sx={{
                  height: HDR_H,
                  bgcolor: "#F8F9FA",
                  borderBottom: "1px solid #E8EAED",
                  display: "flex",
                  alignItems: "center",
                  px: 1.5,
                }}
              >
                <Typography
                  sx={{
                    fontSize: "0.75rem",
                    fontWeight: 500,
                    color: "#020202",
                  }}
                >
                  Assignee
                </Typography>
              </Box>
              {/* Assignee cells */}
              {groups.map((g, gi) => (
                <Box
                  key={g.name}
                  sx={{
                    height: Math.max(g.tasks.length, 1) * ROW_H,
                    borderBottom:
                      gi < groups.length - 1 ? "1px solid #F1F3F4" : "none",
                    display: "flex",
                    alignItems: "center",
                    px: 1.5,
                    gap: 0.75,
                    bgcolor: "#fff",
                  }}
                >
                  <Avatar
                    sx={{
                      width: 24,
                      height: 24,
                      flexShrink: 0,
                      bgcolor: avatarColor(g.name),
                      fontSize: 9,
                      fontWeight: 700,
                    }}
                  >
                    {getInitials(g.name)}
                  </Avatar>
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 500,
                      color: "#202124",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {g.name}
                  </Typography>
                </Box>
              ))}
            </Box>

            {/* ── RIGHT: horizontally scrollable timeline ──────────── */}
            <Box sx={{ flex: 1, overflowX: "auto", overflowY: "visible" }}>
              {/* Inner fixed-width timeline canvas */}
              <Box
                sx={{ width: totalPx, minWidth: "100%", position: "relative" }}
              >
                {/* Header: month labels */}
                <Box
                  sx={{
                    height: HDR_H,
                    bgcolor: "#F8F9FA",
                    borderBottom: "1px solid #E8EAED",
                    position: "relative",
                  }}
                >
                  {ticks.map((t, i) => (
                    <Box
                      key={i}
                      sx={{
                        position: "absolute",
                        left: px(t.ms),
                        top: 0,
                        bottom: 0,
                        display: "flex",
                        alignItems: "center",
                        pl: 0.75,
                        borderLeft: i > 0 ? "1px dashed #E8EAED" : "none",
                      }}
                    >
                      <Typography
                        sx={{
                          fontSize: "0.6875rem",
                          color: "#000000",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {t.label}
                      </Typography>
                    </Box>
                  ))}
                  {/* Today badge in header */}
                  {showToday && (
                    <Box
                      sx={{
                        position: "absolute",
                        left: todayX,
                        top: "50%",
                        // transform: "translateY(-50%) translateX(-50%)",
                        bgcolor: "#EA4335",
                        color: "#fff",
                        fontSize: "0.625rem",
                        fontWeight: 700,
                        px: 0.75,
                        py: 0.25,
                        borderRadius: 1,
                        whiteSpace: "nowrap",
                        zIndex: 3,
                      }}
                    >
                      Today
                    </Box>
                  )}
                </Box>

                {/* Task rows */}
                {groups.map((g, gi) => {
                  const rowH = Math.max(g.tasks.length, 1) * ROW_H;
                  return (
                    <Box
                      key={g.name}
                      sx={{
                        height: rowH,
                        position: "relative",
                        borderBottom:
                          gi < groups.length - 1 ? "1px solid #F1F3F4" : "none",
                        "&:hover": { bgcolor: "rgba(26,115,232,0.025)" },
                      }}
                    >
                      {/* Month grid lines */}
                      {ticks.map(
                        (t, i) =>
                          i > 0 && (
                            <Box
                              key={i}
                              sx={{
                                position: "absolute",
                                left: px(t.ms),
                                top: 0,
                                bottom: 0,
                                width: "1px",
                                bgcolor: "#F1F3F4",
                                zIndex: 0,
                              }}
                            />
                          ),
                      )}
                      {/* Today line */}
                      {showToday && (
                        <Box
                          sx={{
                            position: "absolute",
                            left: todayX,
                            top: 0,
                            bottom: 0,
                            width: 2,
                            bgcolor: "#EA4335",
                            opacity: 0.6,
                            zIndex: 1,
                          }}
                        />
                      )}
                      {/* Task bars */}
                      {g.tasks.map((task, ti) => {
                        const barX = px(task.startMs);
                        const barW = Math.max(px(task.endMs) - barX, 6);
                        const c =
                          GANTT_COLORS[task.status] || GANTT_COLORS.Todo;
                        return (
                          <Box
                            key={task.id}
                            onClick={(e) =>
                              setTooltip({ task, el: e.currentTarget })
                            }
                            sx={{
                              position: "absolute",
                              left: barX,
                              width: barW,
                              top: ti * ROW_H + 5,
                              height: ROW_H - 10,
                              bgcolor: c.bar,
                              borderRadius: "3px",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              px: 0.75,
                              overflow: "hidden",
                              zIndex: 2,
                              transition: "filter 0.12s",
                              "&:hover": { filter: "brightness(0.92)" },
                            }}
                          >
                            <Typography
                              sx={{
                                fontSize: "0.6875rem",
                                fontWeight: 500,
                                color: c.text,
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {task.title}
                            </Typography>
                          </Box>
                        );
                      })}
                    </Box>
                  );
                })}
              </Box>
            </Box>
          </Box>
        </Box>
      )}

      {/* ── Legend ────────────────────────────────────────────────── */}
      {!isEmpty && (
        <Box
          sx={{
            display: "flex",
            gap: 2.5,
            mt: 1.5,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          {Object.entries(GANTT_COLORS).map(([k, c]) => (
            <Box
              key={k}
              sx={{ display: "flex", alignItems: "center", gap: 0.75 }}
            >
              <Box
                sx={{ width: 14, height: 8, borderRadius: 0.5, bgcolor: c.bar }}
              />
              <Typography sx={{ fontSize: "0.75rem", color: "#5F6368" }}>
                {c.label}
              </Typography>
            </Box>
          ))}
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            <Box
              sx={{
                width: 2,
                height: 14,
                bgcolor: "#EA4335",
                opacity: 0.7,
                borderRadius: 0.5,
              }}
            />
            <Typography sx={{ fontSize: "0.75rem", color: "#5F6368" }}>
              Today
            </Typography>
          </Box>
        </Box>
      )}

      {/* ── Task tooltip ─────────────────────────────────────────── */}
      <GanttTooltip
        task={tooltip.task}
        anchorEl={tooltip.el}
        onClose={() => setTooltip({ task: null, el: null })}
      />
    </Box>
  );
}
