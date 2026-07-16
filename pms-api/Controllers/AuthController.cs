using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProjectManagement.Data;
using ProjectManagement.DTOs;
using ProjectManagement.Helpers;
using ProjectManagement.Models;
using System.Security.Claims;

namespace ProjectManagement.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtHelper _jwt;
    private readonly IConfiguration _config;

    public AuthController(AppDbContext db, JwtHelper jwt, IConfiguration config)
    {
        _db = db; _jwt = jwt; _config = config;
    }

    // POST /api/auth/login
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Username == dto.Username && u.IsActive);
        if (user == null || !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
            return Unauthorized(new ApiResponse<object>(false, null, "Invalid username or password"));

        return Ok(new ApiResponse<AuthResponseDto>(true, await IssueTokens(user), "Login successful"));
    }

    // POST /api/auth/register  — self-registration (role=Member)
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterDto dto)
    {
        if (await _db.Users.AnyAsync(u => u.Username == dto.Username))
            return BadRequest(new ApiResponse<object>(false, null, "Username already exists"));
        if (await _db.Users.AnyAsync(u => u.Email == dto.Email))
            return BadRequest(new ApiResponse<object>(false, null, "Email already registered"));

        var user = new User
        {
            Username     = dto.Username,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            Email        = dto.Email,
            FullName     = dto.FullName,
            Role         = "Member",
            IsActive     = true,
            CreatedAt    = DateTime.UtcNow,
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return Ok(new ApiResponse<UserDto>(true, MapUser(user), "Registration successful"));
    }

    // POST /api/auth/refresh
    // AccessToken  : 30 min  (set in appsettings AccessTokenExpirationMinutes=30)
    // RefreshToken : 1 day   (set in appsettings RefreshTokenExpirationDays=1)
    // If RefreshToken expired  → 401 → client must re-login
    // If RefreshToken valid    → issue new AccessToken only (keep same refresh window)
    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh([FromBody] RefreshTokenDto dto)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u =>
            u.RefreshToken == dto.RefreshToken &&
            u.RefreshTokenExpiry > DateTime.UtcNow &&
            u.IsActive);

        if (user == null)
            return Unauthorized(new ApiResponse<object>(false, null, "Refresh token expired, please sign in again"));

        // Issue only a new AccessToken — RefreshToken expiry is NOT extended (hard 1-day window)
        var newAccessToken = _jwt.GenerateToken(user);

        return Ok(new ApiResponse<RefreshResponseDto>(true,
            new RefreshResponseDto(newAccessToken, MapUser(user)), "Access token refreshed"));
    }

    // POST /api/auth/logout
    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
        var user   = await _db.Users.FindAsync(userId);
        if (user != null)
        {
            user.RefreshToken       = null;
            user.RefreshTokenExpiry = null;
            await _db.SaveChangesAsync();
        }
        return Ok(new ApiResponse<object>(true, null, "Signed out successfully"));
    }

    // GET /api/auth/profile
    [Authorize]
    [HttpGet("profile")]
    public async Task<IActionResult> Profile()
    {
        var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
        var user   = await _db.Users.FindAsync(userId);
        if (user == null) return NotFound();
        return Ok(new ApiResponse<UserDto>(true, MapUser(user), null));
    }

    private async Task<AuthResponseDto> IssueTokens(User user)
    {
        var accessToken  = _jwt.GenerateToken(user);
        var refreshToken = _jwt.GenerateRefreshToken();
        var expDays      = int.Parse(_config["JwtSettings:RefreshTokenExpirationDays"]!);

        user.RefreshToken       = refreshToken;
        user.RefreshTokenExpiry = DateTime.UtcNow.AddDays(expDays);
        await _db.SaveChangesAsync();

        return new AuthResponseDto(accessToken, refreshToken, MapUser(user));
    }

    private static UserDto MapUser(User u) => new(u.Id, u.Username, u.Email, u.FullName,
        u.Role, u.Avatar, u.Department, u.Phone, u.Position, u.IsActive, u.CreatedAt);
}
