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
        var query = _db.Projects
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
        var p = await GetProjectQuery().FirstOrDefaultAsync(p => p.Id == id);
        if (p == null) return NotFound(new ApiResponse<object>(false, null, "Project not found"));
        return Ok(new ApiResponse<ProjectDto>(true, MapProject(p), null));
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateProjectDto dto)
    {
        if (await _db.Projects.AnyAsync(p => p.ProjectNo == dto.ProjectNo))
            return BadRequest(new ApiResponse<object>(false, null, $"Project number {dto.ProjectNo} already exists"));

        var project = new Project
        {
            ProjectNo = dto.ProjectNo, Name = dto.Name, Description = dto.Description,
            Status = dto.Status, Priority = dto.Priority, StartDate = dto.StartDate,
            EndDate = dto.EndDate, ManagerId = dto.ManagerId
        };

        _db.Projects.Add(project);
        await _db.SaveChangesAsync();

        if (dto.MemberIds != null)
        {
            foreach (var uid in dto.MemberIds)
                _db.ProjectMembers.Add(new ProjectMember { ProjectId = project.Id, UserId = uid });
            await _db.SaveChangesAsync();
        }

        var created = await GetProjectQuery().FirstAsync(p => p.Id == project.Id);
        return CreatedAtAction(nameof(GetById), new { id = project.Id },
            new ApiResponse<ProjectDto>(true, MapProject(created), "Project created"));
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateProjectDto dto)
    {
        var project = await _db.Projects.FindAsync(id);
        if (project == null) return NotFound(new ApiResponse<object>(false, null, "Project not found"));

        project.Name = dto.Name; project.Description = dto.Description;
        project.Status = dto.Status; project.Priority = dto.Priority;
        project.StartDate = dto.StartDate; project.EndDate = dto.EndDate;
        project.ManagerId = dto.ManagerId; project.UpdatedAt = DateTime.UtcNow;

        if (dto.MemberIds != null)
        {
            var existing = _db.ProjectMembers.Where(pm => pm.ProjectId == id);
            _db.ProjectMembers.RemoveRange(existing);
            foreach (var uid in dto.MemberIds)
                _db.ProjectMembers.Add(new ProjectMember { ProjectId = id, UserId = uid });
        }

        await _db.SaveChangesAsync();
        var updated = await GetProjectQuery().FirstAsync(p => p.Id == id);
        return Ok(new ApiResponse<ProjectDto>(true, MapProject(updated), "Project updated"));
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin,Manager")]
    public async Task<IActionResult> Delete(int id)
    {
        var project = await _db.Projects.FindAsync(id);
        if (project == null) return NotFound(new ApiResponse<object>(false, null, "Project not found"));
        _db.Projects.Remove(project);
        await _db.SaveChangesAsync();
        return Ok(new ApiResponse<object>(true, null, "Project deleted"));
    }

    [HttpGet("{id}/subitems")]
    public async Task<IActionResult> GetSubItems(int id)
    {
        var items = await _db.SubItems
            .Include(s => s.Assignee)
            .Include(s => s.Comments).ThenInclude(c => c.Author)
            .Where(s => s.ProjectId == id)
            .OrderBy(s => s.Status).ThenBy(s => s.Order)
            .ToListAsync();
        return Ok(new ApiResponse<List<SubItemDto>>(true, items.Select(MapSubItem).ToList(), null));
    }

    [HttpPost("{id}/subitems")]
    public async Task<IActionResult> CreateSubItem(int id, [FromBody] CreateSubItemDto dto)
    {
        var project = await _db.Projects.FindAsync(id);
        if (project == null) return NotFound(new ApiResponse<object>(false, null, "Project not found"));

        // Auto generate sub number (project-wide, for display only)
        var totalCount = await _db.SubItems.CountAsync(s => s.ProjectId == id);
        var subNo = $"{project.ProjectNo}-{(totalCount + 1):D2}";

        // Order is scoped per column (status) so it stays contiguous within a column
        var statusCount = await _db.SubItems
            .CountAsync(s => s.ProjectId == id && s.Status == dto.Status);

        var item = new SubItem
        {
            ProjectId = id, SubNo = subNo, Title = dto.Title,
            Description = dto.Description, Status = dto.Status, Priority = dto.Priority,
            AssigneeId = dto.AssigneeId, StartDate = dto.StartDate, DueDate = dto.DueDate,
            Tags = JsonSerializer.Serialize(dto.Tags ?? new List<string>()),
            Order = statusCount
        };

        _db.SubItems.Add(item);
        await _db.SaveChangesAsync();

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

        item.Title = dto.Title; item.Description = dto.Description;
        item.Status = dto.Status; item.Priority = dto.Priority;
        item.AssigneeId = dto.AssigneeId; item.StartDate = dto.StartDate;
        item.DueDate = dto.DueDate; item.Tags = JsonSerializer.Serialize(dto.Tags ?? new List<string>());
        item.Order = dto.Order; item.UpdatedAt = DateTime.UtcNow;
        if (dto.Status == "Done" && item.CompletedAt == null) item.CompletedAt = DateTime.UtcNow;
        else if (dto.Status != "Done") item.CompletedAt = null;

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
                .Where(s => s.ProjectId == id && s.Status == oldStatus)
                .OrderBy(s => s.Order).ThenBy(s => s.Id)
                .ToListAsync();
            for (int i = 0; i < srcItems.Count; i++)
                srcItems[i].Order = i;
        }

        await _db.SaveChangesAsync();
        return Ok(new ApiResponse<object>(true, null, "Task moved"));
    }

    [HttpDelete("{id}/subitems/{subId}")]
    public async Task<IActionResult> DeleteSubItem(int id, int subId)
    {
        var item = await _db.SubItems.FirstOrDefaultAsync(s => s.Id == subId && s.ProjectId == id);
        if (item == null) return NotFound();
        _db.SubItems.Remove(item);
        await _db.SaveChangesAsync();
        return Ok(new ApiResponse<object>(true, null, "Task deleted"));
    }

    [HttpPost("{id}/subitems/{subId}/comments")]
    public async Task<IActionResult> AddComment(int id, int subId, [FromBody] CreateCommentDto dto)
    {
        var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
        var comment = new Comment { SubItemId = subId, AuthorId = userId, Content = dto.Content };
        _db.Comments.Add(comment);
        await _db.SaveChangesAsync();
        var created = await _db.Comments.Include(c => c.Author).FirstAsync(c => c.Id == comment.Id);
        return Ok(new ApiResponse<CommentDto>(true, MapComment(created), "Comment added"));
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var totalProjects = await _db.Projects.CountAsync();
        var inProgress = await _db.Projects.CountAsync(p => p.Status == "InProgress");
        var completed = await _db.Projects.CountAsync(p => p.Status == "Completed");
        var totalSubs = await _db.SubItems.CountAsync();
        var completedSubs = await _db.SubItems.CountAsync(s => s.Status == "Done");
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
}
