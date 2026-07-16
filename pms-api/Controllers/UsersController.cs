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
        if (await _db.Users.AnyAsync(u => u.Username == dto.Username))
            return BadRequest(new ApiResponse<object>(false, null, "Username already exists"));
        if (await _db.Users.AnyAsync(u => u.Email == dto.Email))
            return BadRequest(new ApiResponse<object>(false, null, "Email already exists"));

        var user = new User
        {
            Username = dto.Username,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            Email = dto.Email,
            FullName = dto.FullName,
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
        user.Email = dto.Email; user.FullName = dto.FullName; user.Role = dto.Role;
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
        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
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
}
