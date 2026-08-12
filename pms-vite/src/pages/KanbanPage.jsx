import { useEffect, useState } from "react";
import {
  Box,
  Typography,
  Card,
  CardContent,
  Chip,
  Avatar,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  CircularProgress,
  Tooltip,
  Snackbar,
  Alert,
} from "@mui/material";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { CalendarToday } from "@mui/icons-material";
import { useGetProjectQuery, useGetProjectsQuery, useMoveSubItemMutation } from "../services/api";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../store/authSlice";
import {
  KANBAN_COLUMNS,
  SUB_STATUS_MAP,
  PRIORITY_MAP,
  formatDate,
  avatarColor,
  getInitials,
  isOverdue,
} from "../utils/helpers";

export default function KanbanPage() {
  const currentUser = useSelector(selectCurrentUser);
  const [selectedProject, setSelectedProject] = useState("");
  const [columns, setColumns] = useState({});
  const [message, setMessage] = useState(null);
  const { data: projectList, isLoading: projectsLoading } = useGetProjectsQuery({ pageSize: 100 });
  const projects = projectList?.items || [];
  const { data: project, isLoading: projectLoading, refetch } = useGetProjectQuery(selectedProject, { skip: !selectedProject });
  const [moveSubItem] = useMoveSubItemMutation();
  const loading = projectsLoading || projectLoading;

  useEffect(() => {
    if (!selectedProject && projects.length > 0) setSelectedProject(projects[0].id);
  }, [projects, selectedProject]);

  useEffect(() => {
    if (project) {
        const subs = project.subItems || [];
        const cols = {};
        KANBAN_COLUMNS.forEach((col) => {
          cols[col.id] = {
            ...col,
            items: subs
              .filter((s) => s.status === col.id)
              .sort((a, b) => a.order - b.order),
          };
        });
        setColumns(cols);
    }
  }, [project]);

  const onDragEnd = async (result) => {
    const { source, destination, draggableId } = result;
    if (!destination) return;
    if (
      source.droppableId === destination.droppableId &&
      source.index === destination.index
    )
      return;

    const srcCol = {
      ...columns[source.droppableId],
      items: [...columns[source.droppableId].items],
    };
    const dstCol =
      source.droppableId === destination.droppableId
        ? srcCol
        : {
            ...columns[destination.droppableId],
            items: [...columns[destination.droppableId].items],
          };

    const [moved] = srcCol.items.splice(source.index, 1);
    dstCol.items.splice(destination.index, 0, {
      ...moved,
      status: destination.droppableId,
    });

    const previousColumns = columns;
    setColumns((prev) => ({
      ...prev,
      [source.droppableId]: srcCol,
      [destination.droppableId]: dstCol,
    }));

    try {
      await moveSubItem({ projectId: Number(selectedProject), subId: moved.id,
        status: destination.droppableId,
        order: destination.index,
      }).unwrap();
      refetch();
    } catch (err) {
      setColumns(previousColumns);
      setMessage({ severity: "error", text: err.data?.message || "Move failed. The previous order was restored." });
    }
  };

  const currentProject = project || projects.find((p) => p.id === selectedProject);
  const canManage = currentUser?.role === "Admin" || (currentUser?.role === "Manager" && currentProject?.managerId === currentUser.id);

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
          Project Kanban
        </Typography>
        <FormControl size="small" sx={{ minWidth: { xs: "100%", sm: 260 } }}>
          <InputLabel>Select project</InputLabel>
          <Select
            value={selectedProject}
            label="Select project"
            onChange={(e) => setSelectedProject(e.target.value)}
          >
            {projects.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                <Typography fontSize={14}>
                  <b>#{p.projectNo}</b> {p.name}
                </Typography>
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {currentProject && (
        <Box sx={{ mb: 2 }}>
          <Chip
            label={`#${currentProject.projectNo}`}
            color="primary"
            size="small"
            sx={{ mr: 1 }}
          />
          <Typography component="span" fontWeight={600}>
            {currentProject.name}
          </Typography>
          <Typography component="span" color="text.secondary" fontSize={14}>
            {" "}
            · {currentProject.subItems?.length || 0} tasks
          </Typography>
        </Box>
      )}

      {loading ? (
        <Box sx={{ textAlign: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <Box
            sx={{
              display: "flex",
              gap: 2,
              overflowX: "auto",
              pb: 2,
              minHeight: "calc(100vh - 240px)",
            }}
          >
            {KANBAN_COLUMNS.map((col) => {
              const column = columns[col.id] || { ...col, items: [] };
              const statusInfo = SUB_STATUS_MAP[col.id];
              return (
                <Box
                  key={col.id}
                  sx={{ minWidth: 260, flex: "1 1 0" }}
                >
                  {/* Column header */}
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      mb: 1.5,
                      px: 1,
                    }}
                  >
                    <Box
                      sx={{
                        width: 10,
                        height: 10,
                        borderRadius: "50%",
                        bgcolor: col.color,
                      }}
                    />
                    <Typography fontWeight={700} fontSize={14}>
                      {col.title}
                    </Typography>
                    <Chip
                      label={column.items.length}
                      size="small"
                      sx={{
                        bgcolor: statusInfo.bg,
                        color: statusInfo.color,
                        fontWeight: 700,
                        height: 20,
                        fontSize: 12,
                      }}
                    />
                  </Box>

                  <Droppable droppableId={col.id}>
                    {(provided, snapshot) => (
                      <Box
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        sx={{
                          minHeight: 200,
                          borderRadius: 2,
                          p: 1,
                          transition: "background 0.2s",
                          bgcolor: snapshot.isDraggingOver
                            ? `${col.color}12`
                            : "#f1f5f9",
                          border: "2px dashed",
                          borderColor: snapshot.isDraggingOver
                            ? col.color
                            : "transparent",
                        }}
                      >
                        {column.items.map((item, index) => (
                          <Draggable
                            key={item.id}
                            draggableId={String(item.id)}
                            index={index}
                            isDragDisabled={!canManage && item.assigneeId !== currentUser?.id}
                          >
                            {(provided, snapshot) => (
                              <Card
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                sx={{
                                  mb: 1.5,
                                  cursor: "grab",
                                  transition: "box-shadow 0.15s",
                                  boxShadow: snapshot.isDragging
                                    ? "0 8px 24px rgba(0,0,0,0.15)"
                                    : undefined,
                                  transform: snapshot.isDragging
                                    ? "rotate(2deg)"
                                    : undefined,
                                  "&:active": { cursor: "grabbing" },
                                }}
                              >
                                <CardContent sx={{ p: "12px !important" }}>
                                  <Box
                                    sx={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      mb: 0.5,
                                    }}
                                  >
                                    <Typography
                                      variant="caption"
                                      color="primary.main"
                                      fontWeight={700}
                                    >
                                      {item.subNo}
                                    </Typography>
                                    <Typography
                                      variant="caption"
                                      fontWeight={700}
                                      sx={{
                                        color:
                                          PRIORITY_MAP[item.priority]?.color,
                                      }}
                                    >
                                      {PRIORITY_MAP[item.priority]?.label}
                                    </Typography>
                                  </Box>

                                  <Typography
                                    fontSize={14}
                                    fontWeight={600}
                                    mb={0.5}
                                  >
                                    {item.title}
                                  </Typography>
                                  {item.description && (
                                    <Typography
                                      variant="caption"
                                      color="text.secondary"
                                      display="block"
                                      mb={1}
                                      sx={{
                                        overflow: "hidden",
                                        display: "-webkit-box",
                                        WebkitLineClamp: 2,
                                        WebkitBoxOrient: "vertical",
                                      }}
                                    >
                                      {item.description}
                                    </Typography>
                                  )}

                                  {item.tags?.length > 0 && (
                                    <Box
                                      sx={{
                                        display: "flex",
                                        gap: 0.5,
                                        flexWrap: "wrap",
                                        mb: 1,
                                      }}
                                    >
                                      {item.tags.map((t) => (
                                        <Chip
                                          key={t}
                                          label={t}
                                          size="small"
                                          variant="outlined"
                                          sx={{ height: 18, fontSize: 10 }}
                                        />
                                      ))}
                                    </Box>
                                  )}

                                  <Box
                                    sx={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                      mt: 1,
                                    }}
                                  >
                                    {item.dueDate ? (
                                      <Box
                                        sx={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: 0.5,
                                        }}
                                      >
                                        <CalendarToday
                                          sx={{
                                            fontSize: 12,
                                            color:
                                              isOverdue(item.dueDate) &&
                                              item.status !== "Done"
                                                ? "error.main"
                                                : "text.secondary",
                                          }}
                                        />
                                        <Typography
                                          variant="caption"
                                          color={
                                            isOverdue(item.dueDate) &&
                                            item.status !== "Done"
                                              ? "error.main"
                                              : "text.secondary"
                                          }
                                        >
                                          {formatDate(item.dueDate)}
                                        </Typography>
                                      </Box>
                                    ) : (
                                      <Box />
                                    )}
                                    {item.assignee && (
                                      <Tooltip title={item.assignee.fullName}>
                                        <Avatar
                                          sx={{
                                            width: 24,
                                            height: 24,
                                            bgcolor: avatarColor(
                                              item.assignee.fullName,
                                            ),
                                            fontSize: 10,
                                          }}
                                        >
                                          {getInitials(item.assignee.fullName)}
                                        </Avatar>
                                      </Tooltip>
                                    )}
                                  </Box>
                                </CardContent>
                              </Card>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                        {column.items.length === 0 &&
                          !snapshot.isDraggingOver && (
                            <Box
                              sx={{
                                textAlign: "center",
                                py: 4,
                                color: "text.disabled",
                              }}
                            >
                              <Typography fontSize={13}>
                                Drop tasks here
                              </Typography>
                            </Box>
                          )}
                      </Box>
                    )}
                  </Droppable>
                </Box>
              );
            })}
          </Box>
        </DragDropContext>
      )}
      <Snackbar open={Boolean(message)} autoHideDuration={3500} onClose={() => setMessage(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}><Alert severity={message?.severity || "info"} onClose={() => setMessage(null)}>{message?.text}</Alert></Snackbar>
    </Box>
  );
}
