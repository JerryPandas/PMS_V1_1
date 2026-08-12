using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProjectManagement.Data;
using ProjectManagement.DTOs;
using ProjectManagement.Models;
using System.Security.Claims;

namespace ProjectManagement.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class NotificationsController : ControllerBase
{
    private readonly AppDbContext _db;
    public NotificationsController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] bool? unreadOnly, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var userId = CurrentUserId();
        var query = _db.Notifications.Include(n => n.ActorUser).Where(n => n.UserId == userId);
        if (unreadOnly == true) query = query.Where(n => !n.IsRead);
        var total = await query.CountAsync();
        var notifications = await query.OrderByDescending(n => n.CreatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
        return Ok(new ApiResponse<PagedResult<NotificationDto>>(true,
            new PagedResult<NotificationDto>(notifications.Select(MapNotification).ToList(), total, page, pageSize), null));
    }

    [HttpGet("unread-count")]
    public async Task<IActionResult> GetUnreadCount()
    {
        var count = await _db.Notifications.CountAsync(n => n.UserId == CurrentUserId() && !n.IsRead);
        return Ok(new ApiResponse<UnreadNotificationCountDto>(true, new UnreadNotificationCountDto(count), null));
    }

    [HttpPatch("{id:long}/read")]
    public async Task<IActionResult> MarkRead(long id)
    {
        var notification = await _db.Notifications.FirstOrDefaultAsync(n => n.Id == id && n.UserId == CurrentUserId());
        if (notification == null) return NotFound(new ApiResponse<object>(false, null, "Notification not found"));
        if (!notification.IsRead)
        {
            notification.IsRead = true;
            notification.ReadAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }
        return Ok(new ApiResponse<object>(true, null, "Notification marked as read"));
    }

    [HttpPatch("read-all")]
    public async Task<IActionResult> MarkAllRead()
    {
        var now = DateTime.UtcNow;
        await _db.Notifications.Where(n => n.UserId == CurrentUserId() && !n.IsRead)
            .ExecuteUpdateAsync(setters => setters.SetProperty(n => n.IsRead, true).SetProperty(n => n.ReadAt, now));
        return Ok(new ApiResponse<object>(true, null, "All notifications marked as read"));
    }

    private int CurrentUserId() => int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);

    private static NotificationDto MapNotification(Notification notification) => new(
        notification.Id, notification.UserId, notification.ActorUserId,
        notification.ActorUser == null ? null : MapUser(notification.ActorUser), notification.Type,
        notification.Title, notification.Message, notification.Route, notification.IsRead,
        notification.CreatedAt, notification.ReadAt);

    private static UserDto MapUser(User user) => new(user.Id, user.Username, user.Email, user.FullName,
        user.Role, user.Avatar, user.Department, user.Phone, user.Position, user.IsActive, user.CreatedAt);
}
