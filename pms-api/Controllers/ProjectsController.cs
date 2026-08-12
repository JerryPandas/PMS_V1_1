using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProjectManagement.Data;
using ProjectManagement.DTOs;
using ProjectManagement.Models;
using System.Security.Claims;
using System.Text.Json;

namespace ProjectManagement.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class ProjectsController : ControllerBase
{
    private readonly AppDbContext _db;
    public ProjectsController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? status, [FromQuery] string? search,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var query = ApplyProjectScope(_db.Projects)
            .Include(p => p.Manager)
            .Include(p => p.Members).ThenInclude(m => m.User)
            .Include(p => p.SubItems).ThenInclude(s => s.Assignee)
            .AsQueryable();

        if (!string.IsNullOrEmpty(status)) query = query.Where(p => p.Status == status);
        if (!string.IsNullOrEmpty(search))
            query = query.Where(p => p.Name.Contains(search) || p.ProjectNo.Contains(search));

        var total = await query.CountAsync();
        var projects = await query.OrderByDescending(p => p.CreatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();

        return Ok(new ApiResponse<PagedResult<ProjectDto>>(true,
            new PagedResult<ProjectDto>(projects.Select(MapProject).ToList(), total, page, pageSize), null));
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        var p = await ApplyProjectScope(GetProjectQuery()).FirstOrDefaultAsync(p => p.Id == id);
        if (p == null) return NotFound(new ApiResponse<object>(false, null, "Project not found"));
        return Ok(new ApiResponse<ProjectDto>(true, MapProject(p), null));
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateProjectDto dto)
    {
        var validation = ValidateProject(dto.ProjectNo, dto.Name, dto.Status, dto.Priority, dto.StartDate, dto.EndDate);
        if (validation != null) return BadRequest(new ApiResponse<object>(false, null, validation));
        if (!IsAdmin() && dto.ManagerId != CurrentUserId())
            return Forbid();
        if (await _db.Projects.AnyAsync(p => p.ProjectNo == dto.ProjectNo))
            return BadRequest(new ApiResponse<object>(false, null, $"Project number {dto.ProjectNo} already exists"));
        var memberIds = (dto.MemberIds ?? []).Where(id => id != dto.ManagerId).Distinct().ToList();
        var userIds = memberIds.Append(dto.ManagerId).ToList();
        if (await _db.Users.CountAsync(u => userIds.Contains(u.Id) && u.IsActive) != userIds.Count)
            return BadRequest(new ApiResponse<object>(false, null, "Manager or member is invalid"));

        await using var transaction = await _db.Database.BeginTransactionAsync();
        var project = new Project
        {
            ProjectNo = dto.ProjectNo.Trim(), Name = dto.Name.Trim(), Description = dto.Description?.Trim(),
            Status = dto.Status, Priority = dto.Priority, StartDate = dto.StartDate,
            EndDate = dto.EndDate, ManagerId = dto.ManagerId
        };

        _db.Projects.Add(project);
        await _db.SaveChangesAsync();

        if (memberIds.Count > 0)
        {
            foreach (var uid in memberIds)
                _db.ProjectMembers.Add(new ProjectMember { ProjectId = project.Id, UserId = uid });
            await _db.SaveChangesAsync();
        }

        var actorId = CurrentUserId();
        foreach (var userId in userIds.Where(userId => userId != actorId))
            AddNotification(userId, actorId, userId == dto.ManagerId ? "ProjectManagerAssigned" : "ProjectMemberAdded",
                userId == dto.ManagerId ? "You are managing a new project" : "You were added to a project",
                $"{project.ProjectNo} · {project.Name}", $"/projects/{project.Id}");
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        var created = await GetProjectQuery().FirstAsync(p => p.Id == project.Id);
        return CreatedAtAction(nameof(GetById), new { id = project.Id },
            new ApiResponse<ProjectDto>(true, MapProject(created), "Project created"));
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateProjectDto dto)
    {
        var project = await _db.Projects.FindAsync(id);
        if (project == null) return NotFound(new ApiResponse<object>(false, null, "Project not found"));
        if (!CanManage(project)) return Forbid();
        if (!IsAdmin() && dto.ManagerId != CurrentUserId()) return Forbid();
        var validation = ValidateProject(project.ProjectNo, dto.Name, dto.Status, dto.Priority, dto.StartDate, dto.EndDate);
        if (validation != null) return BadRequest(new ApiResponse<object>(false, null, validation));
        var memberIds = (dto.MemberIds ?? []).Where(userId => userId != dto.ManagerId).Distinct().ToList();
        var userIds = memberIds.Append(dto.ManagerId).ToList();
        if (await _db.Users.CountAsync(u => userIds.Contains(u.Id) && u.IsActive) != userIds.Count)
            return BadRequest(new ApiResponse<object>(false, null, "Manager or member is invalid"));

        await using var transaction = await _db.Database.BeginTransactionAsync();
        var existingUserIds = await _db.ProjectMembers.Where(pm => pm.ProjectId == id).Select(pm => pm.UserId).ToListAsync();
        var previousManagerId = project.ManagerId;

        project.Name = dto.Name.Trim(); project.Description = dto.Description?.Trim();
        project.Status = dto.Status; project.Priority = dto.Priority;
        project.StartDate = dto.StartDate; project.EndDate = dto.EndDate;
        project.ManagerId = dto.ManagerId; project.UpdatedAt = DateTime.UtcNow;

        if (dto.MemberIds != null)
        {
            var existing = _db.ProjectMembers.Where(pm => pm.ProjectId == id);
            _db.ProjectMembers.RemoveRange(existing);
            foreach (var uid in memberIds)
                _db.ProjectMembers.Add(new ProjectMember { ProjectId = id, UserId = uid });
        }

        await _db.SaveChangesAsync();
        var actorId = CurrentUserId();
        foreach (var userId in memberIds.Except(existingUserIds).Where(userId => userId != actorId))
            AddNotification(userId, actorId, "ProjectMemberAdded", "You were added to a project",
                $"{project.ProjectNo} · {project.Name}", $"/projects/{project.Id}");
        if (previousManagerId != dto.ManagerId && dto.ManagerId != actorId)
            AddNotification(dto.ManagerId, actorId, "ProjectManagerAssigned", "You are now managing a project",
                $"{project.ProjectNo} · {project.Name}", $"/projects/{project.Id}");
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();
        var updated = await GetProjectQuery().FirstAsync(p => p.Id == id);
        return Ok(new ApiResponse<ProjectDto>(true, MapProject(updated), "Project updated"));
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin,Manager")]
    public async Task<IActionResult> Delete(int id)
    {
        var project = await _db.Projects.FindAsync(id);
        if (project == null) return NotFound(new ApiResponse<object>(false, null, "Project not found"));
        if (!CanManage(project)) return Forbid();
        _db.Projects.Remove(project);
        await _db.SaveChangesAsync();
        return Ok(new ApiResponse<object>(true, null, "Project deleted"));
    }

    [HttpGet("{id}/subitems")]
    public async Task<IActionResult> GetSubItems(int id)
    {
        if (!await ApplyProjectScope(_db.Projects).AnyAsync(p => p.Id == id)) return NotFound();
        var items = await _db.SubItems
            .Include(s => s.Assignee)
            .Include(s => s.Comments).ThenInclude(c => c.Author)
            .Where(s => s.ProjectId == id)
            .OrderBy(s => s.Status).ThenBy(s => s.Order)
            .ToListAsync();
        return Ok(new ApiResponse<List<SubItemDto>>(true, items.Select(MapSubItem).ToList(), null));
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPost("{id}/subitems")]
    public async Task<IActionResult> CreateSubItem(int id, [FromBody] CreateSubItemDto dto)
    {
        var project = await _db.Projects.FindAsync(id);
        if (project == null) return NotFound(new ApiResponse<object>(false, null, "Project not found"));
        if (!CanManage(project)) return Forbid();
        var validation = ValidateTask(dto.Title, dto.Status, dto.Priority, dto.StartDate, dto.DueDate);
        if (validation != null) return BadRequest(new ApiResponse<object>(false, null, validation));
        if (dto.AssigneeId != null && !await IsProjectParticipant(id, dto.AssigneeId.Value))
            return BadRequest(new ApiResponse<object>(false, null, "Assignee must be an active project participant"));

        var existingNumbers = await _db.SubItems.Where(s => s.ProjectId == id).Select(s => s.SubNo).ToListAsync();
        var nextNumber = existingNumbers.Select(number => int.TryParse(number.Split('-').Last(), out var value) ? value : 0).DefaultIfEmpty().Max() + 1;
        var subNo = $"{project.ProjectNo}-{nextNumber:D2}";

        // Order is scoped per column (status) so it stays contiguous within a column
        var statusCount = await _db.SubItems
            .CountAsync(s => s.ProjectId == id && s.Status == dto.Status);

        var item = new SubItem
        {
            ProjectId = id, SubNo = subNo, Title = dto.Title.Trim(),
            Description = dto.Description?.Trim(), Status = dto.Status, Priority = dto.Priority,
            AssigneeId = dto.AssigneeId, StartDate = dto.StartDate, DueDate = dto.DueDate,
            Tags = JsonSerializer.Serialize(dto.Tags ?? new List<string>()),
            Order = statusCount
        };

        _db.SubItems.Add(item);
        await _db.SaveChangesAsync();
        if (dto.AssigneeId != null && dto.AssigneeId != CurrentUserId())
        {
            AddNotification(dto.AssigneeId.Value, CurrentUserId(), "TaskAssigned", "A task was assigned to you",
                $"{subNo} · {dto.Title}", $"/projects/{id}");
            await _db.SaveChangesAsync();
        }

        var created = await _db.SubItems.Include(s => s.Assignee)
            .Include(s => s.Comments).ThenInclude(c => c.Author)
            .FirstAsync(s => s.Id == item.Id);
        return CreatedAtAction(nameof(GetSubItems), new { id },
            new ApiResponse<SubItemDto>(true, MapSubItem(created), "Task created"));
    }

    [HttpPut("{id}/subitems/{subId}")]
    public async Task<IActionResult> UpdateSubItem(int id, int subId, [FromBody] UpdateSubItemDto dto)
    {
        var item = await _db.SubItems.FirstOrDefaultAsync(s => s.Id == subId && s.ProjectId == id);
        if (item == null) return NotFound(new ApiResponse<object>(false, null, "Task not found"));
        var project = await _db.Projects.FindAsync(id);
        if (project == null || (!CanManage(project) && item.AssigneeId != CurrentUserId())) return Forbid();
        var validation = ValidateTask(dto.Title, dto.Status, dto.Priority, dto.StartDate, dto.DueDate);
        if (validation != null) return BadRequest(new ApiResponse<object>(false, null, validation));
        if (dto.AssigneeId != null && !await IsProjectParticipant(id, dto.AssigneeId.Value))
            return BadRequest(new ApiResponse<object>(false, null, "Assignee must be an active project participant"));

        var canManage = CanManage(project);
        var oldAssigneeId = item.AssigneeId;
        var oldStatus = item.Status;

        item.Title = dto.Title.Trim(); item.Description = dto.Description?.Trim();
        item.Status = dto.Status; item.Priority = dto.Priority;
        item.AssigneeId = canManage ? dto.AssigneeId : item.AssigneeId; item.StartDate = dto.StartDate;
        item.DueDate = dto.DueDate; item.Tags = JsonSerializer.Serialize(dto.Tags ?? new List<string>());
        item.Order = dto.Order; item.UpdatedAt = DateTime.UtcNow;
        if (dto.Status == "Done" && item.CompletedAt == null) item.CompletedAt = DateTime.UtcNow;
        else if (dto.Status != "Done") item.CompletedAt = null;

        await NormalizeColumn(id, oldStatus, item.Id);
        await NormalizeColumn(id, item.Status, item.Id, item);
        if (canManage && item.AssigneeId != oldAssigneeId && item.AssigneeId != null && item.AssigneeId != CurrentUserId())
            AddNotification(item.AssigneeId.Value, CurrentUserId(), "TaskAssigned", "A task was assigned to you",
                $"{item.SubNo} · {item.Title}", $"/projects/{id}");
        if (oldStatus != item.Status && item.AssigneeId != null && item.AssigneeId != CurrentUserId())
            AddNotification(item.AssigneeId.Value, CurrentUserId(), "TaskStatusChanged", "Your task status changed",
                $"{item.SubNo} · {item.Title}: {oldStatus} → {item.Status}", $"/projects/{id}");
        if (oldStatus != "Done" && item.Status == "Done" && project.ManagerId != CurrentUserId())
            AddNotification(project.ManagerId, CurrentUserId(), "TaskCompleted", "A project task was completed",
                $"{item.SubNo} · {item.Title}", $"/projects/{id}");
        await _db.SaveChangesAsync();
        var updated = await _db.SubItems.Include(s => s.Assignee)
            .Include(s => s.Comments).ThenInclude(c => c.Author)
            .FirstAsync(s => s.Id == subId);
        return Ok(new ApiResponse<SubItemDto>(true, MapSubItem(updated), "Task updated"));
    }

    [HttpPatch("{id}/subitems/{subId}/move")]
    public async Task<IActionResult> MoveSubItem(int id, int subId, [FromBody] MoveSubItemDto dto)
    {
        var item = await _db.SubItems.FirstOrDefaultAsync(s => s.Id == subId && s.ProjectId == id);
        if (item == null) return NotFound();
        var project = await _db.Projects.FindAsync(id);
        if (project == null || (!CanManage(project) && item.AssigneeId != CurrentUserId())) return Forbid();
        if (!ValidTaskStatus(dto.Status)) return BadRequest(new ApiResponse<object>(false, null, "Invalid task status"));
        var oldStatus = item.Status;

        // Rebuild the destination column order: take all cards already in the
        // target column (excluding the moved one), place the moved card at the
        // requested index, then renumber the whole column contiguously.
        var destItems = await _db.SubItems
            .Where(s => s.ProjectId == id && s.Status == dto.Status && s.Id != subId)
            .OrderBy(s => s.Order).ThenBy(s => s.Id)
            .ToListAsync();

        var idx = Math.Max(0, Math.Min(dto.Order, destItems.Count));
        destItems.Insert(idx, item);

        item.Status = dto.Status;
        item.UpdatedAt = DateTime.UtcNow;
        if (dto.Status == "Done" && item.CompletedAt == null) item.CompletedAt = DateTime.UtcNow;
        else if (dto.Status != "Done") item.CompletedAt = null;

        for (int i = 0; i < destItems.Count; i++)
            destItems[i].Order = i;

        // Renumber the source column too (only when the card changed columns)
        // so it stays contiguous after the card was removed from it.
        if (oldStatus != dto.Status)
        {
            var srcItems = await _db.SubItems
                .Where(s => s.ProjectId == id && s.Status == oldStatus && s.Id != subId)
                .OrderBy(s => s.Order).ThenBy(s => s.Id)
                .ToListAsync();
            for (int i = 0; i < srcItems.Count; i++)
                srcItems[i].Order = i;
        }

        if (oldStatus != dto.Status && item.AssigneeId != null && item.AssigneeId != CurrentUserId())
            AddNotification(item.AssigneeId.Value, CurrentUserId(), "TaskStatusChanged", "Your task status changed",
                $"{item.SubNo} · {item.Title}: {oldStatus} → {dto.Status}", $"/projects/{id}");
        if (oldStatus != "Done" && dto.Status == "Done" && project.ManagerId != CurrentUserId())
            AddNotification(project.ManagerId, CurrentUserId(), "TaskCompleted", "A project task was completed",
                $"{item.SubNo} · {item.Title}", $"/projects/{id}");

        await _db.SaveChangesAsync();
        return Ok(new ApiResponse<object>(true, null, "Task moved"));
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpDelete("{id}/subitems/{subId}")]
    public async Task<IActionResult> DeleteSubItem(int id, int subId)
    {
        var item = await _db.SubItems.FirstOrDefaultAsync(s => s.Id == subId && s.ProjectId == id);
        if (item == null) return NotFound();
        var project = await _db.Projects.FindAsync(id);
        if (project == null || !CanManage(project)) return Forbid();
        var oldStatus = item.Status;
        _db.SubItems.Remove(item);
        await _db.SaveChangesAsync();
        await NormalizeColumn(id, oldStatus);
        await _db.SaveChangesAsync();
        return Ok(new ApiResponse<object>(true, null, "Task deleted"));
    }

    [HttpPost("{id}/subitems/{subId}/comments")]
    public async Task<IActionResult> AddComment(int id, int subId, [FromBody] CreateCommentDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Content) || dto.Content.Trim().Length > 2000)
            return BadRequest(new ApiResponse<object>(false, null, "Comment is required and cannot exceed 2000 characters"));
        var task = await _db.SubItems.Include(s => s.Project).FirstOrDefaultAsync(s => s.Id == subId && s.ProjectId == id);
        if (task == null || !await ApplyProjectScope(_db.Projects).AnyAsync(p => p.Id == id)) return NotFound();
        var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
        var comment = new Comment { SubItemId = subId, AuthorId = userId, Content = dto.Content.Trim() };
        _db.Comments.Add(comment);
        if (task.AssigneeId != null && task.AssigneeId != userId)
            AddNotification(task.AssigneeId.Value, userId, "TaskCommented", "A comment was added to your task",
                $"{task.SubNo} · {task.Title}", $"/projects/{id}");
        await _db.SaveChangesAsync();
        var created = await _db.Comments.Include(c => c.Author).FirstAsync(c => c.Id == comment.Id);
        return Ok(new ApiResponse<CommentDto>(true, MapComment(created), "Comment added"));
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var projects = ApplyProjectScope(_db.Projects);
        var projectIds = projects.Select(p => p.Id);
        var totalProjects = await projects.CountAsync();
        var inProgress = await projects.CountAsync(p => p.Status == "InProgress");
        var completed = await projects.CountAsync(p => p.Status == "Completed");
        var totalSubs = await _db.SubItems.CountAsync(s => projectIds.Contains(s.ProjectId));
        var completedSubs = await _db.SubItems.CountAsync(s => projectIds.Contains(s.ProjectId) && s.Status == "Done");
        return Ok(new ApiResponse<ProjectStatsDto>(true,
            new ProjectStatsDto(totalProjects, inProgress, completed, totalSubs, completedSubs), null));
    }

    private IQueryable<Project> GetProjectQuery() => _db.Projects
        .Include(p => p.Manager)
        .Include(p => p.Members).ThenInclude(m => m.User)
        .Include(p => p.SubItems).ThenInclude(s => s.Assignee)
        .Include(p => p.SubItems).ThenInclude(s => s.Comments).ThenInclude(c => c.Author);

    private static ProjectDto MapProject(Project p)
    {
        var total = p.SubItems.Count;
        var done = p.SubItems.Count(s => s.Status == "Done");
        var progress = total == 0 ? 0 : (int)Math.Round((double)done / total * 100);
        return new ProjectDto(p.Id, p.ProjectNo, p.Name, p.Description, p.Status, p.Priority,
            p.StartDate, p.EndDate, p.ManagerId, p.Manager == null ? null : MapUser(p.Manager),
            p.Members.Select(m => MapUser(m.User!)).ToList(),
            p.SubItems.OrderBy(s => s.Order).Select(MapSubItem).ToList(),
            progress, p.CreatedAt, p.UpdatedAt);
    }

    private static SubItemDto MapSubItem(SubItem s)
    {
        var tags = JsonSerializer.Deserialize<List<string>>(s.Tags) ?? new List<string>();
        return new SubItemDto(s.Id, s.ProjectId, s.SubNo, s.Title, s.Description, s.Status,
            s.Priority, s.AssigneeId, s.Assignee == null ? null : MapUser(s.Assignee),
            s.StartDate, s.DueDate, s.CompletedAt, tags, s.Order,
            s.Comments.Select(MapComment).ToList(), s.CreatedAt, s.UpdatedAt);
    }

    private static CommentDto MapComment(Comment c) => new(c.Id, c.SubItemId, c.AuthorId,
        c.Author == null ? null : MapUser(c.Author), c.Content, c.CreatedAt);

    private static UserDto MapUser(User u) => new(u.Id, u.Username, u.Email, u.FullName,
        u.Role, u.Avatar, u.Department, u.Phone, u.Position, u.IsActive, u.CreatedAt);

    private int CurrentUserId() => int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    private bool IsAdmin() => User.IsInRole("Admin");
    private bool CanManage(Project project) => IsAdmin() || (User.IsInRole("Manager") && project.ManagerId == CurrentUserId());

    private IQueryable<Project> ApplyProjectScope(IQueryable<Project> query)
    {
        if (IsAdmin()) return query;
        var userId = CurrentUserId();
        return query.Where(p => p.ManagerId == userId || p.Members.Any(m => m.UserId == userId));
    }

    private async Task<bool> IsProjectParticipant(int projectId, int userId) =>
        await _db.Users.AnyAsync(u => u.Id == userId && u.IsActive) &&
        await _db.Projects.AnyAsync(p => p.Id == projectId &&
            (p.ManagerId == userId || p.Members.Any(m => m.UserId == userId)));

    private static bool ValidProjectStatus(string status) => status is "Planning" or "InProgress" or "OnHold" or "Completed" or "Cancelled";
    private static bool ValidTaskStatus(string status) => status is "Todo" or "InProgress" or "Review" or "Done";
    private static bool ValidPriority(string priority) => priority is "Low" or "Medium" or "High" or "Critical";

    private static string? ValidateProject(string projectNo, string name, string status, string priority, DateTime startDate, DateTime? endDate)
    {
        if (string.IsNullOrWhiteSpace(projectNo) || projectNo.Length > 50) return "Invalid project number";
        if (string.IsNullOrWhiteSpace(name) || name.Trim().Length > 200) return "Project name is required and cannot exceed 200 characters";
        if (!ValidProjectStatus(status) || !ValidPriority(priority)) return "Invalid project status or priority";
        if (endDate != null && endDate < startDate) return "End date cannot be before start date";
        return null;
    }

    private static string? ValidateTask(string title, string status, string priority, DateTime? startDate, DateTime? dueDate)
    {
        if (string.IsNullOrWhiteSpace(title) || title.Trim().Length > 300) return "Task title is required and cannot exceed 300 characters";
        if (!ValidTaskStatus(status) || !ValidPriority(priority)) return "Invalid task status or priority";
        if (dueDate != null && startDate != null && dueDate < startDate) return "Due date cannot be before start date";
        return null;
    }

    private async Task NormalizeColumn(int projectId, string status, int? excludedId = null, SubItem? insertedItem = null)
    {
        var items = await _db.SubItems
            .Where(s => s.ProjectId == projectId && s.Status == status && (excludedId == null || s.Id != excludedId))
            .OrderBy(s => s.Order).ThenBy(s => s.Id).ToListAsync();
        if (insertedItem != null)
            items.Insert(Math.Clamp(insertedItem.Order, 0, items.Count), insertedItem);
        for (var index = 0; index < items.Count; index++) items[index].Order = index;
    }

    private void AddNotification(int userId, int? actorUserId, string type, string title, string message, string? route) =>
        _db.Notifications.Add(new Notification
        {
            UserId = userId,
            ActorUserId = actorUserId == userId ? null : actorUserId,
            Type = type,
            Title = title,
            Message = message,
            Route = route,
        });
}
