namespace ProjectManagement.DTOs;

// Auth DTOs
public record LoginDto(string Username, string Password);
public record RegisterDto(string Username, string Password, string Email, string FullName);
public record RefreshTokenDto(string RefreshToken);
public record AuthResponseDto(string Token, string RefreshToken, DateTime RefreshTokenExpiresAt, UserDto User);
public record RefreshResponseDto(string Token, UserDto User);

// User DTOs
public record UserDto(int Id, string Username, string Email, string FullName, string Role,
    string? Avatar, string? Department, string? Phone, string? Position, bool IsActive, DateTime CreatedAt);

public record CreateUserDto(string Username, string Password, string Email, string FullName,
    string Role, string? Department, string? Phone, string? Position);

public record UpdateUserDto(string Email, string FullName, string Role,
    string? Department, string? Phone, string? Position, bool IsActive);

public record ChangePasswordDto(string CurrentPassword, string NewPassword);

// Project DTOs
public record ProjectDto(int Id, string ProjectNo, string Name, string? Description,
    string Status, string Priority, DateTime StartDate, DateTime? EndDate,
    int ManagerId, UserDto? Manager, List<UserDto> Members, List<SubItemDto> SubItems,
    int Progress, DateTime CreatedAt, DateTime UpdatedAt);

public record CreateProjectDto(string ProjectNo, string Name, string? Description,
    string Status, string Priority, DateTime StartDate, DateTime? EndDate, int ManagerId, List<int>? MemberIds);

public record UpdateProjectDto(string Name, string? Description, string Status,
    string Priority, DateTime StartDate, DateTime? EndDate, int ManagerId, List<int>? MemberIds);

// SubItem DTOs
public record SubItemDto(int Id, int ProjectId, string SubNo, string Title, string? Description,
    string Status, string Priority, int? AssigneeId, UserDto? Assignee,
    DateTime? StartDate, DateTime? DueDate, DateTime? CompletedAt,
    List<string> Tags, int Order, List<CommentDto> Comments, DateTime CreatedAt, DateTime UpdatedAt);

public record CreateSubItemDto(string Title, string? Description, string Status,
    string Priority, int? AssigneeId, DateTime? StartDate, DateTime? DueDate, List<string>? Tags);

public record UpdateSubItemDto(string Title, string? Description, string Status,
    string Priority, int? AssigneeId, DateTime? StartDate, DateTime? DueDate, List<string>? Tags, int Order);

public record MoveSubItemDto(string Status, int Order);

// Comment DTOs
public record CommentDto(int Id, int SubItemId, int AuthorId, UserDto? Author, string Content, DateTime CreatedAt);
public record CreateCommentDto(string Content);

// Common
public record ApiResponse<T>(bool Success, T? Data, string? Message, List<string>? Errors = null);
public record PagedResult<T>(List<T> Items, int TotalCount, int PageNumber, int PageSize);
public record ProjectStatsDto(int TotalProjects, int InProgress, int Completed, int TotalSubItems, int CompletedSubItems);
public record UserStatsDto(int Total, int Admins, int Managers, int Members, int Active);
public record NotificationDto(long Id, int UserId, int? ActorUserId, UserDto? ActorUser,
    string Type, string Title, string Message, string? Route, bool IsRead, DateTime CreatedAt, DateTime? ReadAt);
public record UnreadNotificationCountDto(int Count);
