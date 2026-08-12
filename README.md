# Astra 星辰项目管理平台

Astra 是一个前后端分离的项目管理系统，包含项目、任务、看板、人员、统计图表、评论和站内通知。

## 技术栈

### 前端

- React 19
- React Router 8，使用 `createHashRouter`
- Vite 8
- Redux Toolkit、RTK Query
- Material UI 7、Nivo Charts 0.99
- `@hello-pangea/dnd`

前端不使用 Axios。所有 HTTP 请求、缓存、刷新和错误状态均由 RTK Query 管理。

### 后端

- ASP.NET Core 8 Web API
- Entity Framework Core 8、SQL Server
- JWT Bearer
- BCrypt
- Swagger

后端仅使用以下 NuGet 包：

```xml
<PackageReference Include="BCrypt.Net-Next" Version="4.1.0" />
<PackageReference Include="Microsoft.AspNetCore.Authentication.JwtBearer" Version="8.0.22" />
<PackageReference Include="Microsoft.EntityFrameworkCore" Version="8.0.22" />
<PackageReference Include="Microsoft.EntityFrameworkCore.SqlServer" Version="8.0.22" />
<PackageReference Include="Swashbuckle.AspNetCore" Version="6.6.2" />
```

## 环境要求

- Node.js 22.22 或更高版本
- npm 11 或更高版本
- .NET 8 SDK
- SQL Server 2016+、SQL Server Express 或 Azure SQL

## 初始化数据库

项目不在 API 启动时自动执行 EF Core Migration。数据库结构和测试数据统一由以下脚本维护：

```text
database/create_database.sql
```

1. 在 SQL Server 中创建名为 `pms` 的数据库。
2. 使用 SSMS、sqlcmd 或 SQL Server 扩展连接该实例。
3. 完整执行 `database/create_database.sql`。
4. 如果结构发生更新，请删除并重建整个 `pms` 数据库，然后重新执行脚本。

脚本会创建用户、项目、任务、评论、附件和通知表，并写入统一格式的测试数据。

### 测试账号

| 角色 | 用户名 | 密码 |
|---|---|---|
| 管理员 | `admin` | `Admin@123` |
| 项目经理 | `alice` | `Test@123` |
| 成员 | `bob`、`carol`、`david` | `Test@123` |

测试密码均为 BCrypt 12 轮哈希。生产部署前必须删除测试账号或更换密码。

## 配置后端

默认连接字符串位于 `pms-api/appsettings.json`：

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=localhost;Database=pms;Trusted_Connection=True;Trust Server Certificate=True;Encrypt=True"
  }
}
```

生产环境不要把真实 JWT 密钥提交到仓库。请通过环境变量覆盖：

```powershell
$env:JwtSettings__SecretKey = "replace-with-a-long-random-production-secret"
$env:ConnectionStrings__DefaultConnection = "your-production-connection-string"
```

## 启动项目

### 后端

```powershell
cd pms-api
dotnet restore
dotnet run
```

开发环境 Swagger 地址以 `pms-api/Properties/launchSettings.json` 中的端口为准。当前前端代理目标为 `http://localhost:63967`。

### 前端

```powershell
cd pms-vite
npm install
npm run dev
```

打开 `http://localhost:3000`。页面 URL 使用 Hash 路由，例如：

```text
http://localhost:3000/#/dashboard
http://localhost:3000/#/projects
```

可通过 `.env` 覆盖 API 地址：

```text
VITE_API_URL=http://localhost:63967/api
```

## 权限规则

- Admin：管理全部项目、任务和人员。
- Manager：创建项目，管理自己负责的项目和任务。
- Member：查看参与的项目，更新分配给自己的任务并发表评论。
- 项目和任务写操作在后端进行资源级权限校验，前端按钮隐藏仅用于改善交互体验。

## 站内通知

系统会在以下事件创建通知：

- 用户被添加到项目。
- 用户被指定为项目经理。
- 任务被分配或重新分配。
- 任务状态发生变化。
- 任务完成。
- 任务收到新评论。

顶部通知按钮每 30 秒刷新一次未读数量，页面失去焦点时暂停轮询。用户可以查看通知、单条标记已读或全部标记已读。

## API 结构

主要路由：

- `/api/auth`：注册、登录、刷新 Token、退出和个人资料。
- `/api/projects`：项目、任务、看板移动、评论和统计。
- `/api/users`：人员管理、人员统计和修改密码。
- `/api/notifications`：通知列表、未读数量和已读状态。

API 统一返回：

```json
{
  "success": true,
  "data": {},
  "message": null,
  "errors": null
}
```

## 构建验证

```powershell
cd pms-vite
npm run build
npm audit

cd ../pms-api
dotnet build
dotnet list package --vulnerable --include-transitive
```

前端采用页面级懒加载。Dashboard 图表会单独生成异步分包，避免首次登录时加载完整图表代码。
