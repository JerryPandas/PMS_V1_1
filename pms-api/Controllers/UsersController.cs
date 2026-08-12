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
public class UsersController : ControllerBase
{
    private readonly AppDbContext _db;
    public UsersController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? search, [FromQuery] string? role,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var query = _db.Users.AsQueryable();
        if (!string.IsNullOrEmpty(search))
            query = query.Where(u => u.FullName.Contains(search) || u.Username.Contains(search) || u.Email.Contains(search));
        if (!string.IsNullOrEmpty(role))
            query = query.Where(u => u.Role == role);

        var total = await query.CountAsync();
        var users = await query.OrderBy(u => u.FullName).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
        return Ok(new ApiResponse<PagedResult<UserDto>>(true,
            new PagedResult<UserDto>(users.Select(MapUser).ToList(), total, page, pageSize), null));
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        var user = await _db.Users.FindAsync(id);
        if (user == null) return NotFound(new ApiResponse<object>(false, null, "User not found"));
        return Ok(new ApiResponse<UserDto>(true, MapUser(user), null));
    }

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateUserDto dto)
    {
        var error = ValidateUser(dto.Username, dto.Password, dto.Email, dto.FullName, dto.Role);
        if (error != null) return BadRequest(new ApiResponse<object>(false, null, error));
        var normalizedUsername = dto.Username.Trim();
        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Username == normalizedUsername))
            return BadRequest(new ApiResponse<object>(false, null, "Username already exists"));
        if (await _db.Users.AnyAsync(u => u.Email == normalizedEmail))
            return BadRequest(new ApiResponse<object>(false, null, "Email already exists"));

        var user = new User
        {
            Username = normalizedUsername,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password, 12),
            Email = normalizedEmail,
            FullName = dto.FullName.Trim(),
            Role = dto.Role,
            Department = dto.Department,
            Phone = dto.Phone,
            Position = dto.Position
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(GetById), new { id = user.Id },
            new ApiResponse<UserDto>(true, MapUser(user), "User created"));
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateUserDto dto)
    {
        var user = await _db.Users.FindAsync(id);
        if (user == null) return NotFound(new ApiResponse<object>(false, null, "User not found"));
        var currentUserId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
        if (id == currentUserId && !dto.IsActive)
            return BadRequest(new ApiResponse<object>(false, null, "Cannot deactivate your own account"));
        if (id == currentUserId && dto.Role != user.Role)
            return BadRequest(new ApiResponse<object>(false, null, "Cannot change your own role"));
        if (!ValidRole(dto.Role) || string.IsNullOrWhiteSpace(dto.FullName) || string.IsNullOrWhiteSpace(dto.Email) || !dto.Email.Contains('@'))
            return BadRequest(new ApiResponse<object>(false, null, "Invalid user data"));
        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Id != id && u.Email == normalizedEmail))
            return BadRequest(new ApiResponse<object>(false, null, "Email already exists"));
        user.Email = normalizedEmail; user.FullName = dto.FullName.Trim(); user.Role = dto.Role;
        user.Department = dto.Department; user.Phone = dto.Phone;
        user.Position = dto.Position; user.IsActive = dto.IsActive;
        await _db.SaveChangesAsync();
        return Ok(new ApiResponse<UserDto>(true, MapUser(user), "User updated"));
    }

    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
    {
        var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
        var user = await _db.Users.FindAsync(userId);
        if (user == null || !BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.PasswordHash))
            return BadRequest(new ApiResponse<object>(false, null, "Current password is incorrect"));
        if (dto.NewPassword.Length < 8 || !dto.NewPassword.Any(char.IsUpper) || !dto.NewPassword.Any(char.IsLower) || !dto.NewPassword.Any(char.IsDigit))
            return BadRequest(new ApiResponse<object>(false, null, "New password does not meet complexity requirements"));
        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword, 12);
        await _db.SaveChangesAsync();
        return Ok(new ApiResponse<object>(true, null, "Password changed successfully"));
    }

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var currentUserId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
        if (id == currentUserId) return BadRequest(new ApiResponse<object>(false, null, "Cannot deactivate your own account"));
        var user = await _db.Users.FindAsync(id);
        if (user == null) return NotFound(new ApiResponse<object>(false, null, "User not found"));
        user.IsActive = false;
        await _db.SaveChangesAsync();
        return Ok(new ApiResponse<object>(true, null, "User deactivated"));
    }

    private static UserDto MapUser(User u) => new(u.Id, u.Username, u.Email, u.FullName,
        u.Role, u.Avatar, u.Department, u.Phone, u.Position, u.IsActive, u.CreatedAt);

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var total = await _db.Users.CountAsync();
        var admins = await _db.Users.CountAsync(u => u.Role == "Admin");
        var managers = await _db.Users.CountAsync(u => u.Role == "Manager");
        var members = await _db.Users.CountAsync(u => u.Role == "Member");
        var active = await _db.Users.CountAsync(u => u.IsActive);
        return Ok(new ApiResponse<UserStatsDto>(true, new UserStatsDto(total, admins, managers, members, active), null));
    }

    private static bool ValidRole(string role) => role is "Admin" or "Manager" or "Member";

    private static string? ValidateUser(string username, string password, string email, string fullName, string role)
    {
        if (string.IsNullOrWhiteSpace(username) || username.Trim().Length is < 3 or > 50) return "Invalid username";
        if (password.Length < 8 || !password.Any(char.IsUpper) || !password.Any(char.IsLower) || !password.Any(char.IsDigit)) return "Password does not meet complexity requirements";
        if (string.IsNullOrWhiteSpace(email) || email.Length > 100 || !email.Contains('@')) return "Invalid email";
        if (string.IsNullOrWhiteSpace(fullName) || fullName.Length > 100) return "Invalid full name";
        if (!ValidRole(role)) return "Invalid role";
        return null;
    }
}
