-- ============================================================
--  ProjectManagementDB  完整建库脚本
--  适用: SQL Server 2016+ / Azure SQL / SQL Server Express
--  执行方式: SSMS / sqlcmd / VSCode SQL Server 扩展
-- ============================================================

USE pms;
-- ============================================================
--  表结构
-- ============================================================

-- ── Users ────────────────────────────────────────────────────
CREATE TABLE Users
(
    Id INT IDENTITY(1,1) PRIMARY KEY,
    Username NVARCHAR(50) NOT NULL,
    PasswordHash NVARCHAR(256) NOT NULL,
    Email NVARCHAR(100) NOT NULL,
    FullName NVARCHAR(100) NOT NULL,
    Role NVARCHAR(20) NOT NULL DEFAULT 'Member',
    -- Admin | Manager | Member
    Avatar NVARCHAR(500) NULL,
    Department NVARCHAR(100) NULL,
    Phone NVARCHAR(30) NULL,
    Position NVARCHAR(100) NULL,
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    RefreshToken NVARCHAR(500) NULL,
    RefreshTokenExpiry DATETIME2 NULL,

    CONSTRAINT UQ_Users_Username UNIQUE (Username),
    CONSTRAINT UQ_Users_Email         UNIQUE (Email)
);
GO

-- ── Projects ─────────────────────────────────────────────────
CREATE TABLE Projects
(
    Id INT IDENTITY(1,1) PRIMARY KEY,
    ProjectNo NVARCHAR(50) NOT NULL,
    -- e.g. 26aa01
    Name NVARCHAR(200) NOT NULL,
    Description NVARCHAR(2000) NULL,
    Status NVARCHAR(20) NOT NULL DEFAULT 'Planning',
    -- Planning|InProgress|OnHold|Completed|Cancelled
    Priority NVARCHAR(20) NOT NULL DEFAULT 'Medium',
    -- Low|Medium|High|Critical
    StartDate DATETIME2 NOT NULL,
    EndDate DATETIME2 NULL,
    ManagerId INT NOT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT UQ_Projects_ProjectNo UNIQUE (ProjectNo),
    CONSTRAINT FK_Projects_Manager   FOREIGN KEY (ManagerId)
        REFERENCES Users(Id)
);
GO

-- ── ProjectMembers ────────────────────────────────────────────
CREATE TABLE ProjectMembers
(
    Id INT IDENTITY(1,1) PRIMARY KEY,
    ProjectId INT NOT NULL,
    UserId INT NOT NULL,
    Role NVARCHAR(20) NOT NULL DEFAULT 'Member',
    JoinedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT UQ_ProjectMembers       UNIQUE (ProjectId, UserId),
    CONSTRAINT FK_PM_Project FOREIGN KEY (ProjectId) REFERENCES Projects(Id) ON DELETE CASCADE,
    CONSTRAINT FK_PM_User    FOREIGN KEY (UserId)    REFERENCES Users(Id)
);
GO

-- ── SubItems (小项) ───────────────────────────────────────────
CREATE TABLE SubItems
(
    Id INT IDENTITY(1,1) PRIMARY KEY,
    ProjectId INT NOT NULL,
    SubNo NVARCHAR(50) NOT NULL,
    -- e.g. 26aa01-01
    Title NVARCHAR(300) NOT NULL,
    Description NVARCHAR(2000) NULL,
    Status NVARCHAR(20) NOT NULL DEFAULT 'Todo',
    -- Todo|InProgress|Review|Done
    Priority NVARCHAR(20) NOT NULL DEFAULT 'Medium',
    AssigneeId INT NULL,
    StartDate DATETIME2 NULL,
    DueDate DATETIME2 NULL,
    CompletedAt DATETIME2 NULL,
    Tags NVARCHAR(500) NOT NULL DEFAULT '[]',
    -- JSON array
    [Order] INT NOT NULL DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT FK_SubItems_Project  FOREIGN KEY (ProjectId)  REFERENCES Projects(Id) ON DELETE CASCADE,
    CONSTRAINT FK_SubItems_Assignee FOREIGN KEY (AssigneeId) REFERENCES Users(Id)
);
GO

-- ── Comments ──────────────────────────────────────────────────
CREATE TABLE Comments
(
    Id INT IDENTITY(1,1) PRIMARY KEY,
    SubItemId INT NOT NULL,
    AuthorId INT NOT NULL,
    Content NVARCHAR(2000) NOT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT FK_Comments_SubItem FOREIGN KEY (SubItemId) REFERENCES SubItems(Id) ON DELETE CASCADE,
    CONSTRAINT FK_Comments_Author  FOREIGN KEY (AuthorId)  REFERENCES Users(Id)
);
GO

-- ── Attachments ───────────────────────────────────────────────
CREATE TABLE Attachments
(
    Id INT IDENTITY(1,1) PRIMARY KEY,
    SubItemId INT NOT NULL,
    FileName NVARCHAR(300) NOT NULL,
    FilePath NVARCHAR(1000) NOT NULL,
    FileSize BIGINT NOT NULL DEFAULT 0,
    ContentType NVARCHAR(100) NOT NULL DEFAULT '',
    UploadedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT FK_Attachments_SubItem FOREIGN KEY (SubItemId) REFERENCES SubItems(Id) ON DELETE CASCADE
);
GO

-- ── Notifications ─────────────────────────────────────────────
CREATE TABLE Notifications
(
    Id BIGINT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL,
    ActorUserId INT NULL,
    Type NVARCHAR(50) NOT NULL,
    Title NVARCHAR(200) NOT NULL,
    Message NVARCHAR(1000) NOT NULL,
    Route NVARCHAR(500) NULL,
    IsRead BIT NOT NULL DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    ReadAt DATETIME2 NULL,

    CONSTRAINT FK_Notifications_User  FOREIGN KEY (UserId)      REFERENCES Users(Id) ON DELETE CASCADE,
    CONSTRAINT FK_Notifications_Actor FOREIGN KEY (ActorUserId) REFERENCES Users(Id)
);
GO

-- ── EF Core 迁移历史表（让 EF Core 认为迁移已执行）────────────
CREATE TABLE [__EFMigrationsHistory]
(
    MigrationId NVARCHAR(150) NOT NULL PRIMARY KEY,
    ProductVersion NVARCHAR(32) NOT NULL
);
GO

-- ============================================================
--  索引
-- ============================================================
CREATE INDEX IX_Projects_Status     ON Projects  (Status);
CREATE INDEX IX_Projects_ManagerId  ON Projects  (ManagerId);
CREATE INDEX IX_SubItems_ProjectId  ON SubItems  (ProjectId);
CREATE INDEX IX_SubItems_AssigneeId ON SubItems  (AssigneeId);
CREATE INDEX IX_SubItems_Status     ON SubItems  (Status);
CREATE INDEX IX_Comments_SubItemId  ON Comments  (SubItemId);
CREATE INDEX IX_Notifications_UserReadCreated ON Notifications (UserId, IsRead, CreatedAt DESC);
GO

-- ============================================================
--  种子数据
-- ============================================================

-- ── Admin account  admin / Admin@123 ─────────────────────────
-- BCrypt 12 rounds
INSERT INTO Users
    (Username, PasswordHash, Email, FullName, Role, Department, Position, IsActive, CreatedAt)
VALUES
    (
        'admin',
        '$2a$12$pAsc5u1kCsCrLqSMLNmqOOdGgJpH/lFRkKKx0HtZUT14uZmFaLwEG',
        'admin@company.com',
        'System Admin',
        'Admin',
        'IT',
        'System Administrator',
        1,
        '2024-01-01 00:00:00'
);
GO

-- ── Sample team members  password: Test@123 ──────────────────
INSERT INTO Users
    (Username, PasswordHash, Email, FullName, Role, Department, Position, IsActive, CreatedAt)
VALUES
    ('alice', '$2a$12$5PVyU8eiflMnF76suI9BBuxX.HyOlj4OzwU656fOs3ua7sAl142ye',
        'alice@company.com', 'Alice Johnson', 'Manager', 'Engineering', 'Project Manager', 1, GETUTCDATE()),
    ('bob', '$2a$12$5PVyU8eiflMnF76suI9BBuxX.HyOlj4OzwU656fOs3ua7sAl142ye',
        'bob@company.com', 'Bob Smith', 'Member', 'Engineering', 'Frontend Developer', 1, GETUTCDATE()),
    ('carol', '$2a$12$5PVyU8eiflMnF76suI9BBuxX.HyOlj4OzwU656fOs3ua7sAl142ye',
        'carol@company.com', 'Carol Williams', 'Member', 'Engineering', 'Backend Developer', 1, GETUTCDATE()),
    ('david', '$2a$12$5PVyU8eiflMnF76suI9BBuxX.HyOlj4OzwU656fOs3ua7sAl142ye',
        'david@company.com', 'David Brown', 'Member', 'QA', 'QA Engineer', 1, GETUTCDATE());
GO
-- All sample team members use Test@123

-- ── Sample projects ───────────────────────────────────────────
INSERT INTO Projects
    (ProjectNo, Name, Description, Status, Priority, StartDate, EndDate, ManagerId, CreatedAt, UpdatedAt)
VALUES
    ('26aa01', 'Smart City Platform', 'Build an integrated smart city management platform covering traffic, environment, and government data.', 'InProgress', 'High', '2026-01-01', '2026-12-31', 2, GETUTCDATE(), GETUTCDATE()),
    ('26bb02', 'ERP System Upgrade', 'Full upgrade of the existing ERP system with modern microservices architecture.', 'Planning', 'Medium', '2026-03-01', '2026-09-30', 2, GETUTCDATE(), GETUTCDATE()),
    ('26cc03', 'Mobile App Development', 'Develop iOS and Android project management mobile apps.', 'InProgress', 'High', '2026-02-01', '2026-08-31', 2, GETUTCDATE(), GETUTCDATE()),
    ('25dd04', 'Data Platform', 'Establish a unified data platform for enterprise data asset management.', 'Completed', 'Medium', '2025-06-01', '2025-12-31', 1, GETUTCDATE(), GETUTCDATE()),
    ('26ee05', 'Security Ops Platform', 'Build an enterprise-grade security operations management platform.', 'OnHold', 'Low', '2026-04-01', '2026-10-31', 2, GETUTCDATE(), GETUTCDATE());
GO

-- ── Sample project members ────────────────────────────────────
INSERT INTO ProjectMembers
    (ProjectId, UserId, Role, JoinedAt)
VALUES
    (1, 3, 'Member', GETUTCDATE()),
    (1, 4, 'Member', GETUTCDATE()),
    (1, 5, 'Member', GETUTCDATE()),
    (2, 3, 'Member', GETUTCDATE()),
    (2, 4, 'Member', GETUTCDATE()),
    (3, 4, 'Member', GETUTCDATE()),
    (3, 5, 'Member', GETUTCDATE()),
    (4, 1, 'Member', GETUTCDATE()),
    (4, 3, 'Member', GETUTCDATE()),
    (5, 4, 'Member', GETUTCDATE());
GO

-- ── Sample tasks (project 26aa01) ────────────────────────────
INSERT INTO SubItems
    (ProjectId, SubNo, Title, Description, Status, Priority, AssigneeId, StartDate, DueDate, CompletedAt, Tags, [Order], CreatedAt, UpdatedAt)
VALUES
    (1, '26aa01-01', 'Requirements Analysis', 'Gather business requirements from all departments and document them.', 'Done', 'High', 3, '2026-01-01', '2026-01-20', '2026-01-18', '["requirements","docs"]', 0, GETUTCDATE(), GETUTCDATE()),
    (1, '26aa01-02', 'System Architecture', 'Design microservices architecture and select tech stack.', 'Done', 'High', 4, '2026-01-15', '2026-02-05', '2026-02-03', '["architecture","design"]', 1, GETUTCDATE(), GETUTCDATE()),
    (1, '26aa01-03', 'Database Design', 'Design core database schema and ER diagrams.', 'InProgress', 'High', 5, '2026-02-01', '2026-02-28', NULL, '["database"]', 2, GETUTCDATE(), GETUTCDATE()),
    (1, '26aa01-04', 'Traffic Module', 'Develop smart traffic data ingestion and visualization module.', 'InProgress', 'Medium', 4, '2026-02-15', '2026-04-30', NULL, '["dev","traffic"]', 3, GETUTCDATE(), GETUTCDATE()),
    (1, '26aa01-05', 'Environment Monitoring', 'Build environmental quality monitoring data collection and analysis.', 'Todo', 'Medium', 5, '2026-03-01', '2026-05-31', NULL, '["dev","environment"]', 4, GETUTCDATE(), GETUTCDATE()),
    (1, '26aa01-06', 'Gov Data API', 'Integrate with government cloud platform data exchange APIs.', 'Todo', 'High', 3, '2026-03-15', '2026-06-15', NULL, '["api","integration"]', 5, GETUTCDATE(), GETUTCDATE()),
    (1, '26aa01-07', 'UI/UX Design', 'Design overall platform UI style and module interfaces.', 'Review', 'Medium', 4, '2026-01-20', '2026-03-01', NULL, '["ui","design"]', 6, GETUTCDATE(), GETUTCDATE()),
    (1, '26aa01-08', 'Integration Testing', 'End-to-end integration testing and performance testing across all modules.', 'Todo', 'Critical', 5, '2026-06-01', '2026-09-30', NULL, '["testing"]', 7, GETUTCDATE(), GETUTCDATE());
GO

-- ── Sample notifications ──────────────────────────────────────
INSERT INTO Notifications
    (UserId, ActorUserId, Type, Title, Message, Route, IsRead, CreatedAt, ReadAt)
VALUES
    (3, 2, 'ProjectMemberAdded', 'You were added to a project', '26aa01 · Smart City Platform', '/projects/1', 0, DATEADD(MINUTE, -30, GETUTCDATE()), NULL),
    (4, 2, 'TaskAssigned', 'A task was assigned to you', '26aa01-04 · Traffic Module', '/projects/1', 0, DATEADD(HOUR, -2, GETUTCDATE()), NULL),
    (2, 4, 'TaskCompleted', 'A project task was completed', '26aa01-02 · System Architecture', '/projects/1', 1, DATEADD(DAY, -1, GETUTCDATE()), DATEADD(HOUR, -20, GETUTCDATE()));
GO

-- ── Sample tasks (project 26cc03) ────────────────────────────
INSERT INTO SubItems
    (ProjectId, SubNo, Title, Description, Status, Priority, AssigneeId, StartDate, DueDate, Tags, [Order], CreatedAt, UpdatedAt)
VALUES
    (3, '26cc03-01', 'UI/UX Prototype', 'Complete interactive prototypes for all app screens.', 'Done', 'High', 4, '2026-02-01', '2026-02-20', '["design","prototype"]', 0, GETUTCDATE(), GETUTCDATE()),
    (3, '26cc03-02', 'iOS Development', 'Develop native iOS app using Swift.', 'InProgress', 'High', 4, '2026-02-20', '2026-06-30', '["ios","swift"]', 1, GETUTCDATE(), GETUTCDATE()),
    (3, '26cc03-03', 'Android Dev', 'Develop Android app using Kotlin.', 'InProgress', 'High', 5, '2026-02-20', '2026-06-30', '["android","kotlin"]', 2, GETUTCDATE(), GETUTCDATE()),
    (3, '26cc03-04', 'API Integration', 'Integrate with backend REST APIs.', 'Todo', 'Medium', 3, '2026-04-01', '2026-07-31', '["api"]', 3, GETUTCDATE(), GETUTCDATE());
GO

-- ── 注册 EF 迁移记录（跳过 dotnet ef 步骤）──────────────────
INSERT INTO [__EFMigrationsHistory]
    (MigrationId, ProductVersion)
VALUES
    ('20240101000000_InitialCreate', '8.0.22');
GO

-- ============================================================
--  验证
-- ============================================================
SELECT 'Database created successfully' AS Status;
SELECT 'Table' AS Type, name AS Name
FROM sys.tables
ORDER BY name;
SELECT 'User' AS Type, Username, FullName, Role
FROM Users;
SELECT 'Project' AS Type, ProjectNo, Name, Status
FROM Projects;
SELECT 'Notification' AS Type, UserId, Title, IsRead
FROM Notifications;
GO
