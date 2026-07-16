UPDATE Users
SET 
    Username = 'liang',
    -- Admin@123
    PasswordHash = '$2a$11$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
    Email = 'admin@company.com',
    FullName = 'System Admin',
    Role = 'Admin',
    Avatar = NULL,
    Department = 'IT',
    Phone = NULL,
    Position = 'System Administrator',
    IsActive = 1,
    CreatedAt = '2024-01-01 00:00:00.0000000',
    RefreshToken = NULL,
    RefreshTokenExpiry = NULL
WHERE Id = 1;
