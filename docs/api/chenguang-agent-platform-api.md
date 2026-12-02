# 辰光 Agent 平台 API 文档

> Swagger / OpenAPI 风格接口文档 · 对应 PRD V3 · RBAC 与数据范围已落地

| 项目 | 内容 |
|---|---|
| 产品 | 辰光 Agent 平台 |
| 文档版本 | V3.0 |
| OpenAPI 规范 | 3.1.0 |
| 服务版本 | 1.0.0 |
| 生成日期 | 2026-12-02 |
| 来源 | FastAPI `app.openapi()` + `docs/prd/PROJECT_PRD_V3.md` + `docs/test/backend/RBAC测试报告.md` |
| 文档状态 | AI 自查通过，待本人终审 |

---

## 目录

- [1. 基础信息](#1-基础信息)
- [2. 认证与授权](#2-认证与授权)
- [3. 通用响应与错误](#3-通用响应与错误)
- [4. 接口详情](#4-接口详情)
- [5. 数据模型（Schemas）](#5-数据模型schemas)
- [6. 权限目录](#6-权限目录)
- [7. 典型调用示例](#7-典型调用示例)
- [8. 当前实现边界](#8-当前实现边界)
- [9. OpenAPI 与客户端生成](#9-openapi-与客户端生成)

---

## 1. 基础信息

### 1.1 服务地址

| 环境 | Base URL | 说明 |
|---|---|---|
| 本地开发 | `http://localhost:8080` | `uvicorn src.main:app --port 8080 --reload` |
| API 前缀 | `/api/v1` | 除 `/health` 外全部接口 |
| Swagger UI | `http://localhost:8080/docs` | 开发环境可用 |
| OpenAPI JSON | `http://localhost:8080/openapi.json` | 可用于生成客户端 |

### 1.2 请求约定

| 项 | 约定 |
|---|---|
| 请求体 | `Content-Type: application/json`；文件上传使用 `multipart/form-data` |
| 响应体 | `Content-Type: application/json`，统一封装 `{code, message, data}` |
| 日期时间 | ISO 8601 字符串，如 `2026-12-02T10:30:00` |
| 资源 ID | 整数（BigInteger / SQLite Integer） |
| 归属字段 `created_by` | 十进制用户 ID 字符串，如 `"3"` |
| 字符编码 | UTF-8 |

### 1.3 模块索引

| 模块 | 接口数 | 说明 |
|---|---:|---|
| 认证与验证码 | 4 | 健康检查、验证码、登录 |
| 用户 | 12 | 当前用户、CRUD、启停、重置密码、角色分配 |
| 角色 | 7 | 角色 CRUD、数据范围、分配权限 |
| 权限 | 6 | 权限目录只读查询；P2 超管维护 |
| Agent | 10 | CRUD、启停、发布、版本、回滚 |
| Prompt | 8 | CRUD、发布、版本、回滚 |
| 知识库 | 15 | 知识库、文档、分段、检索测试 |
| 工具 | 8 | CRUD、启停、测试 |
| 模型 | 5 | CRUD |
| 供应商 | 6 | CRUD、连接测试 |
| **合计** | **81** | 含 `GET /health` |

---

## 2. 认证与授权

### 2.1 登录流程

```
GET  /api/v1/captcha        获取验证码 {key, image(base64)}
POST /api/v1/auth/login     提交 {username, password, captcha_key, captcha_code}
                            -> {access_token, token_type}
GET  /api/v1/users/me       使用 Bearer token 获取权限上下文
```

### 2.2 Bearer Token

除公开白名单外，所有接口必须携带：

```http
Authorization: Bearer <access_token>
```

JWT 声明：

| 声明 | 类型 | 说明 |
|---|---|---|
| `sub` | string | 用户 ID |
| `ver` | integer | token 版本，与 `users.token_version` 一致 |
| `username` | string | 用户名（可选） |
| `email` | string | 邮箱（可选） |
| `exp` / `iat` | number | 过期时间 / 签发时间 |

- Token 有效期 **30 分钟**。
- 修改本人密码、管理员重置密码后 `token_version` 递增，旧 token 立即失效（HTTP 401 + `40100`）。
- 升级前签发的不含 `ver` 的旧 token 一律视为无效。

### 2.3 公开白名单

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/health` | 健康检查 |
| GET | `/api/v1/captcha` | 获取验证码 |
| POST | `/api/v1/auth/login` | 登录 |
| GET | `/docs`、`/redoc`、`/openapi.json` | 仅开发环境 |

> `POST /api/v1/captcha` **不在**公开白名单，需要登录（`AUTH_ONLY`）。

### 2.4 RBAC 权限模型

- 权限码格式：`<resource>:<action>`，全小写。
- 有效权限：用户所有角色权限的并集；超管恒为 `*`。
- 通配规则：精确相等、同资源 `资源:*`、全局 `*`；不支持 `agent:up*` 前缀匹配。
- 权限之间无继承：`update` 不隐含 `list`。
- 权限变更下一次请求立即生效，无需重新登录。
- 每个接口的权限码见第 5 章接口详情。

### 2.5 数据范围

| 范围 | 说明 |
|---|---|
| `all` | 不受归属限制；任一角色为 `all` 即取 `all`；超管恒为 `all` |
| `own` | 列表 SQL 层追加 `created_by = 当前用户ID`；详情/写操作校验归属 |
| `none` | 无角色用户，无业务数据范围 |

个人资源：Agent、Prompt、知识库、`http_api` / `custom_function` 工具。

平台资源：模型、供应商、用户、角色、权限；只受权限码约束。

内置工具（`type=builtin`）：平台共享，`own` 用户可查看/测试，免归属校验；创建/修改/删除仅管理员。

**越权响应**：个人资源不存在或无权访问统一返回 HTTP 404 + `40401` + “资源不存在或无权访问”，防止资源枚举。

---

## 3. 通用响应与错误

### 3.1 成功响应

所有接口（含删除）返回统一结构：

```json
{
  "code": 200,
  "message": "success",
  "data": {}
}
```

### 3.2 分页响应

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [],
    "total": 0,
    "page": 1,
    "page_size": 10
  }
}
```

分页参数（`PageParams`）：

| 参数 | 位置 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|---|
| `page` | query | integer | 否 | `1` | 页码，从 1 开始，最小 1 |
| `page_size` | query | integer | 否 | `10` | 每页条数，1–100 |
| `keyword` | query | string \| null | 否 | `null` | 模糊搜索关键词 |

> `GET /api/v1/users` 使用 `offset` / `limit`（默认 `0` / `100`），其余列表使用分页参数。

### 3.3 错误码

| HTTP | 业务码 | 含义 | 典型场景 |
|---:|---:|---|---|
| 401 | 40100 | 未登录 / token 无效 / 过期 / 版本不匹配 | 缺少 token、旧 token |
| 401 | 40101 | 账号不存在或已禁用 | 用户被删除/禁用 |
| 403 | 40300 | 无操作权限 | 缺少权限码、非超管访问 P2 权限维护 |
| 404 | 40401 | 资源不存在或无权访问（同构） | 个人资源数据范围拒绝 |
| 409 | 40901 | 不能删除/禁用自己 | 自我操作保护 |
| 409 | 40902 | 不能删除/禁用最后一个超管 | 超管保护 |
| 409 | 40903 | 系统角色不可删除/修改编码/改权限 | `admin` 角色锁定 |
| 409 | 40904 | 角色仍被用户引用 | 删除角色前校验 |
| 409 | 40905 | 权限仍被角色引用 | 删除权限前校验 |
| 409 | 40906 | 权限提升被拒绝 | 分配/创建超出自身权限 |
| 409 | 40907 | 不能操作超管账号 | 非超管操作超管 |
| 422 | — | 请求参数校验失败 | FastAPI 默认 `{"detail": [...]}` |
| 500 | 500 | 服务器内部错误 | 未捕获异常 |

> 业务错误（如用户名重复、旧密码错误）保持 **HTTP 200 + 业务码**；仅认证/授权/保护类错误使用真实 4xx/409。

### 3.4 参数校验错误

FastAPI 默认返回 HTTP 422，格式与统一封装不同：

```json
{
  "detail": [
    {
      "loc": ["body", "name"],
      "msg": "Field required",
      "type": "missing",
      "input": null
    }
  ]
}
```

---

## 4. 接口详情

> 每个接口标注：摘要、权限、数据范围、参数、请求体、响应 Schema。
> Schema 字段定义见第 6 章。

### 4.1 健康检查

#### `GET /health`

- **摘要**：健康检查
- **认证**：公开
- **响应**：`{"status": "ok"}`

```json
{"status": "ok"}
```

---

### 4.2 认证与验证码

#### `GET /api/v1/captcha`

- **摘要**：获取验证码
- **认证**：公开
- **响应**：`CaptchaRead`

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "key": "550e8400-e29b-41d4-a716-446655440000",
    "image": "data:image/png;base64,iVBORw0KGgo..."
  }
}
```

#### `POST /api/v1/captcha`

- **摘要**：验证验证码
- **认证**：`AUTH_ONLY`（需要登录，不需要权限码）
- **请求体**：`CaptchaVerifyRequest`
- **响应**：`boolean`

```json
{"key": "550e8400-...", "code": "A3BX"}
```

#### `POST /api/v1/auth/login`

- **摘要**：用户登录
- **认证**：公开
- **请求体**：`LoginRequest`
- **响应**：`TokenResponse`

```json
{
  "username": "admin",
  "password": "123456",
  "captcha_key": "550e8400-e29b-41d4-a716-446655440000",
  "captcha_code": "A3BX"
}
```

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIs...",
    "token_type": "bearer"
  }
}
```

> 登录失败（用户不存在、密码错误、验证码错误、账号禁用）保持 HTTP 200 + 业务码（如 `10003`），不会触发前端 401 跳转。

---

### 4.3 用户

#### `GET /api/v1/users/me`

- **摘要**：获取当前登录用户信息
- **认证**：`AUTH_ONLY`
- **响应**：`CurrentUserRead`

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "username": "admin",
    "email": "admin@example.com",
    "is_active": true,
    "is_superuser": true,
    "roles": [{"id": 1, "code": "admin", "name": "管理员"}],
    "permissions": ["*"],
    "data_scope": "all",
    "menus": null
  }
}
```

#### `PUT /api/v1/users/me/password`

- **摘要**：修改本人密码
- **认证**：`AUTH_ONLY`
- **请求体**：`PasswordChangeRequest`
- **响应**：`boolean`
- **说明**：校验旧密码；成功后 `token_version` 递增，旧 token 失效。

```json
{"old_password": "123456", "new_password": "654321"}
```

#### `POST /api/v1/users`

- **摘要**：创建用户
- **权限**：`user:create`
- **请求体**：`UserCreate`
- **响应**：`UserRead`
- **说明**：默认 `is_active=true`、`is_superuser=false`；`role_ids` 可选，缺省不分配角色；超管身份不能通过接口授予。

#### `GET /api/v1/users`

- **摘要**：用户列表
- **权限**：`user:list`
- **查询参数**：`offset`（默认 0）、`limit`（默认 100）
- **响应**：`UserRead[]`

#### `GET /api/v1/users/search`

- **摘要**：分页搜索用户
- **权限**：`user:list`
- **查询参数**：`page`、`page_size`、`keyword`（匹配 `username` / `email`）
- **响应**：`PageResult<UserRead>`

#### `GET /api/v1/users/{user_id}`

- **摘要**：用户详情
- **权限**：`user:list`
- **路径参数**：`user_id` integer
- **响应**：`UserWithRolesRead`

#### `PUT /api/v1/users/{user_id}`

- **摘要**：修改用户基础信息
- **权限**：`user:update`
- **请求体**：`UserUpdate`（仅 `email` 可改；`username` 不可修改）
- **响应**：`UserWithRolesRead`

#### `DELETE /api/v1/users/{user_id}`

- **摘要**：删除用户
- **权限**：`user:delete`
- **响应**：`UserDeleteResult`
- **说明**：只清理 `user_roles`，个人资源保留为孤儿资源；返回四类资源数量。

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "deleted": true,
    "resources": {"agents": 1, "prompts": 0, "knowledge_bases": 0, "tools": 2}
  }
}
```

#### `PUT /api/v1/users/{user_id}/status`

- **摘要**：启用/禁用用户
- **权限**：`user:update`
- **请求体**：`UserStatusUpdate`
- **响应**：`UserWithRolesRead`
- **保护**：不能禁用自己（40901）；不能禁用最后一个超管（40902）；非超管操作超管返回 40907。

#### `PUT /api/v1/users/{user_id}/password`

- **摘要**：管理员重置密码
- **权限**：`user:reset-password`
- **请求体**：`UserResetPassword`
- **响应**：`boolean`
- **说明**：重置后目标用户 `token_version` 递增，旧 token 立即失效。

#### `PUT /api/v1/users/{user_id}/roles`

- **摘要**：给用户分配角色（整体替换）
- **权限**：`user:assign-role`
- **请求体**：`UserAssignRoles`
- **响应**：`UserWithRolesRead`
- **防提权**：非超管不能分配系统角色/超出自身权限的角色（40906）；不能修改自己的角色（40300）。

#### `GET /api/v1/users/{user_id}/roles`

- **摘要**：查看用户角色
- **权限**：`user:list`
- **响应**：`RoleRead[]`

---

### 4.4 角色

#### `GET /api/v1/roles/search`

- **摘要**：分页搜索角色
- **权限**：`role:list`
- **查询参数**：`page`、`page_size`、`keyword`（匹配 `name` / `code`）
- **响应**：`PageResult<RoleRead>`

#### `POST /api/v1/roles`

- **摘要**：创建角色
- **权限**：`role:create`
- **请求体**：`RoleCreate`
- **响应**：`RoleRead`
- **说明**：`data_scope` 默认 `own`；非超管不能创建 `all` 范围角色（40906）。

#### `GET /api/v1/roles/{role_id}`

- **摘要**：角色详情（含权限列表）
- **权限**：`role:list`
- **响应**：`RoleRead`

#### `PUT /api/v1/roles/{role_id}`

- **摘要**：更新角色
- **权限**：`role:update`
- **请求体**：`RoleUpdate`（名称、描述、数据范围；`code` 不可修改）
- **响应**：`RoleRead`
- **保护**：系统角色不可改数据范围（40903）。

#### `DELETE /api/v1/roles/{role_id}`

- **摘要**：删除角色
- **权限**：`role:delete`
- **响应**：`null`
- **保护**：系统角色 40903；被用户引用 40904；非超管不能删除自己所属角色。

#### `GET /api/v1/roles/`

- **摘要**：角色列表
- **权限**：`role:list`
- **响应**：`RoleRead[]`（含 `user_count`）

#### `PUT /api/v1/roles/{role_id}/permissions`

- **摘要**：给角色分配权限（整体替换）
- **权限**：`role:assign-permission`
- **请求体**：`RoleAssignPermissions`
- **响应**：`RoleRead`
- **保护**：`admin` 角色权限锁定为 `*`（40903）；非超管不能授予超出自身权限或 `*`（40906）；不能修改自己所属角色（40300）。

```json
{"permission_ids": [1, 2, 3]}
```

---

### 4.5 权限

#### `GET /api/v1/permissions/`

- **摘要**：获取所有权限列表（只读目录）
- **权限**：`permission:list`
- **响应**：`PermissionRead[]`
- **说明**：隐藏系统保留码 `*` 与资源通配码（如 `agent:*`），默认返回 64 条业务权限。

#### `GET /api/v1/permissions/search`

- **摘要**：分页搜索权限
- **权限**：`permission:list`
- **查询参数**：`page`、`page_size`、`keyword`（匹配 `code` / `name`）
- **响应**：`PageResult<PermissionRead>`

#### `GET /api/v1/permissions/{permission_id}`

- **摘要**：获取权限详情
- **权限**：`permission:list`
- **响应**：`PermissionRead`

#### `POST /api/v1/permissions`

- **摘要**：创建权限（P2）
- **权限**：`permission:create` **且** `is_superuser=true`
- **请求体**：`PermissionCreate`
- **响应**：`PermissionRead`
- **说明**：仅超管；权限码必须为 `<resource>:<action>`，资源属于固定清单；保留/通配码不可手工创建。

#### `PUT /api/v1/permissions/{permission_id}`

- **摘要**：更新权限（P2）
- **权限**：`permission:update` **且** `is_superuser=true`
- **请求体**：`PermissionUpdate`（名称/描述）
- **响应**：`PermissionRead`

#### `DELETE /api/v1/permissions/{permission_id}`

- **摘要**：删除权限（P2）
- **权限**：`permission:delete` **且** `is_superuser=true`
- **响应**：`null`
- **保护**：被角色引用返回 40905；系统保留/通配码不可删除。

---

### 4.6 Agent

#### `POST /api/v1/agents`

- **摘要**：创建 Agent
- **权限**：`agent:create`
- **请求体**：`AgentCreate`
- **响应**：`AgentRead`
- **说明**：`created_by` 由服务端写入当前用户 ID，客户端传入值被忽略。

```json
{
  "name": "客服助手",
  "description": "处理售前咨询",
  "type": "conversation",
  "model_id": 1,
  "config": {
    "model": {"temperature": 0.7, "maxTokens": 2048},
    "prompt": {"systemPrompt": "你是客服助手"},
    "rag": {"enabled": false},
    "tools": {"enabled": true, "toolIds": [1, 2]},
    "advanced": {"welcomeMessage": "你好"}
  }
}
```

#### `GET /api/v1/agents`

- **摘要**：Agent 列表
- **权限**：`agent:list`
- **数据范围**：`own` 仅本人创建
- **查询参数**：`page`、`page_size`、`keyword`
- **响应**：`PageResult<AgentRead>`

#### `GET /api/v1/agents/{agent_id}`

- **摘要**：Agent 详情
- **权限**：`agent:list`
- **数据范围**：归属校验；他人资源 40401
- **响应**：`AgentRead`

#### `PUT /api/v1/agents/{agent_id}`

- **摘要**：更新 Agent
- **权限**：`agent:update`
- **请求体**：`AgentUpdate`
- **响应**：`AgentRead`

#### `DELETE /api/v1/agents/{agent_id}`

- **摘要**：删除 Agent
- **权限**：`agent:delete`
- **响应**：`null`

#### `POST /api/v1/agents/{agent_id}/start`

- **摘要**：启动 Agent
- **权限**：`agent:publish`
- **响应**：`AgentRead`

#### `POST /api/v1/agents/{agent_id}/stop`

- **摘要**：停止 Agent
- **权限**：`agent:publish`
- **响应**：`AgentRead`

#### `POST /api/v1/agents/{agent_id}/publish`

- **摘要**：发布新版本
- **权限**：`agent:publish`
- **请求体**：`PublishRequest`（`changelog`）
- **响应**：`AgentRead`
- **说明**：创建版本快照，版本号递增，发布后状态默认为 `inactive`。

#### `GET /api/v1/agents/{agent_id}/versions`

- **摘要**：版本列表
- **权限**：`agent:list`
- **响应**：`AgentVersionRead[]`

#### `POST /api/v1/agents/{agent_id}/rollback`

- **摘要**：回滚版本
- **权限**：`agent:rollback`
- **请求体**：`RollbackRequest`（`version_id`）
- **响应**：`AgentRead`

---

### 4.7 Prompt

#### `POST /api/v1/prompts`

- **摘要**：创建 Prompt
- **权限**：`prompt:create`
- **请求体**：`PromptCreate`
- **响应**：`PromptRead`

#### `GET /api/v1/prompts`

- **摘要**：Prompt 列表
- **权限**：`prompt:list`
- **查询参数**：`page`、`page_size`、`keyword`
- **响应**：`PageResult<PromptRead>`

#### `GET /api/v1/prompts/{prompt_id}`

- **摘要**：Prompt 详情
- **权限**：`prompt:list`
- **响应**：`PromptRead`

#### `PUT /api/v1/prompts/{prompt_id}`

- **摘要**：更新 Prompt
- **权限**：`prompt:update`
- **请求体**：`PromptUpdate`
- **响应**：`PromptRead`

#### `DELETE /api/v1/prompts/{prompt_id}`

- **摘要**：删除 Prompt
- **权限**：`prompt:delete`
- **响应**：`null`

#### `POST /api/v1/prompts/{prompt_id}/publish`

- **摘要**：发布新版本
- **权限**：`prompt:publish`
- **请求体**：`PublishRequest`（`changelog`）
- **响应**：`PromptRead`

#### `GET /api/v1/prompts/{prompt_id}/versions`

- **摘要**：版本列表
- **权限**：`prompt:list`
- **响应**：`PromptVersionRead[]`

#### `POST /api/v1/prompts/{prompt_id}/rollback`

- **摘要**：回滚版本
- **权限**：`prompt:rollback`
- **请求体**：`RollbackRequest`（`version_id`）
- **响应**：`PromptRead`

---

### 4.8 知识库

#### `POST /api/v1/knowledge-bases`

- **摘要**：创建知识库
- **权限**：`knowledge:create`
- **请求体**：`KnowledgeBaseCreate`
- **响应**：`KnowledgeBaseRead`
- **说明**：`created_by` 自动写入当前用户。

#### `GET /api/v1/knowledge-bases`

- **摘要**：知识库列表
- **权限**：`knowledge:list`
- **数据范围**：`own` 仅本人
- **查询参数**：`page`、`page_size`、`keyword`
- **响应**：`PageResult<KnowledgeBaseRead>`

#### `GET /api/v1/knowledge-bases/{kb_id}`

- **摘要**：知识库详情
- **权限**：`knowledge:list`
- **响应**：`KnowledgeBaseRead`

#### `PUT /api/v1/knowledge-bases/{kb_id}`

- **摘要**：更新知识库
- **权限**：`knowledge:update`
- **请求体**：`KnowledgeBaseUpdate`
- **响应**：`KnowledgeBaseRead`

#### `DELETE /api/v1/knowledge-bases/{kb_id}`

- **摘要**：删除知识库
- **权限**：`knowledge:delete`
- **响应**：`null`

#### `PUT /api/v1/knowledge-bases/{kb_id}/config`

- **摘要**：更新分段/检索配置
- **权限**：`knowledge:update`
- **请求体**：`KnowledgeBaseConfigUpdate`
- **响应**：`KnowledgeBaseRead`

#### `POST /api/v1/knowledge-bases/{kb_id}/documents`

- **摘要**：上传文档
- **权限**：`knowledge:upload`
- **数据范围**：继承知识库归属
- **请求体**：`multipart/form-data`，字段 `file`
- **响应**：`DocumentRead`
- **说明**：文件写入 MinIO；支持 PDF、Word、TXT、Markdown、HTML、CSV、Excel。

```bash
curl -X POST "http://localhost:8080/api/v1/knowledge-bases/1/documents" \
  -H "Authorization: Bearer <token>" \
  -F "file=@manual.pdf"
```

#### `GET /api/v1/knowledge-bases/{kb_id}/documents`

- **摘要**：文档列表
- **权限**：`knowledge:list`
- **查询参数**：`page`、`page_size`、`keyword`
- **响应**：`PageResult<DocumentRead>`

#### `DELETE /api/v1/knowledge-bases/{kb_id}/documents/{doc_id}`

- **摘要**：删除文档
- **权限**：`knowledge:delete`
- **响应**：`null`

#### `POST /api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/retry`

- **摘要**：重试失败文档
- **权限**：`knowledge:update`
- **响应**：`DocumentRead`
- **说明**：仅 `status=failed` 的文档可重试。

#### `GET /api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/segments`

- **摘要**：文档分段列表
- **权限**：`knowledge:list`
- **查询参数**：`page`、`page_size`
- **响应**：`PageResult<SegmentRead>`

#### `GET /api/v1/knowledge-bases/{kb_id}/segments`

- **摘要**：分段列表
- **权限**：`knowledge:list`
- **查询参数**：`page`、`page_size`、`keyword`
- **响应**：`PageResult<SegmentRead>`

#### `PUT /api/v1/knowledge-bases/{kb_id}/segments/{seg_id}`

- **摘要**：编辑分段
- **权限**：`knowledge:update`
- **请求体**：`SegmentUpdate`
- **响应**：`SegmentRead`

#### `DELETE /api/v1/knowledge-bases/{kb_id}/segments/{seg_id}`

- **摘要**：删除分段
- **权限**：`knowledge:delete`
- **响应**：`null`

#### `POST /api/v1/knowledge-bases/{kb_id}/retrieval-test`

- **摘要**：检索测试
- **权限**：`knowledge:retrieval-test`
- **请求体**：`RetrievalTestRequest`
- **响应**：`RetrievalTestResult[]`
- **说明**：当前返回空列表，向量检索为后续实现。

---

### 4.9 工具

#### `POST /api/v1/tools`

- **摘要**：注册工具
- **权限**：`tool:create`
- **请求体**：`ToolCreate`
- **响应**：`ToolRead`
- **说明**：普通用户只能创建 `http_api` / `custom_function`；`builtin` 仅管理员。

#### `GET /api/v1/tools`

- **摘要**：工具列表
- **权限**：`tool:list`
- **数据范围**：`own` 用户可见全部 `builtin` + 本人创建的工具
- **查询参数**：`page`、`page_size`、`keyword`
- **响应**：`PageResult<ToolRead>`

#### `GET /api/v1/tools/{tool_id}`

- **摘要**：工具详情
- **权限**：`tool:list`
- **数据范围**：内置工具免归属校验，其余按 `created_by`
- **响应**：`ToolRead`

#### `PUT /api/v1/tools/{tool_id}`

- **摘要**：更新工具
- **权限**：`tool:update`
- **请求体**：`ToolUpdate`
- **响应**：`ToolRead`
- **说明**：内置工具仅管理员可修改。

#### `DELETE /api/v1/tools/{tool_id}`

- **摘要**：删除工具
- **权限**：`tool:delete`
- **响应**：`null`

#### `POST /api/v1/tools/{tool_id}/enable`

- **摘要**：启用工具
- **权限**：`tool:update`
- **响应**：`ToolRead`

#### `POST /api/v1/tools/{tool_id}/disable`

- **摘要**：禁用工具
- **权限**：`tool:update`
- **响应**：`ToolRead`

#### `POST /api/v1/tools/{tool_id}/test`

- **摘要**：测试工具
- **权限**：`tool:test`
- **请求体**：`ToolTestRequest`
- **响应**：`ToolTestResponse`

```json
{"input": {"city": "杭州"}}
```

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "success": true,
    "output": {"message": "测试成功", "input": {"city": "杭州"}},
    "error": null,
    "latency_ms": 12
  }
}
```

---

### 4.10 模型

#### `POST /api/v1/models`

- **摘要**：添加模型
- **权限**：`model:create`
- **请求体**：`ModelCreate`
- **响应**：`ModelRead`

#### `GET /api/v1/models`

- **摘要**：模型列表
- **权限**：`model:list`
- **查询参数**：`provider_id`（可选）、`page`、`page_size`、`keyword`
- **响应**：`PageResult<ModelRead>`

#### `GET /api/v1/models/{model_id}`

- **摘要**：模型详情
- **权限**：`model:list`
- **响应**：`ModelRead`

#### `PUT /api/v1/models/{model_id}`

- **摘要**：更新模型
- **权限**：`model:update`
- **请求体**：`ModelUpdate`
- **响应**：`ModelRead`

#### `DELETE /api/v1/models/{model_id}`

- **摘要**：删除模型
- **权限**：`model:delete`
- **响应**：`null`

> `model:test` 为预留权限，模型连接测试接口尚未实现。

---

### 4.11 供应商

#### `POST /api/v1/providers`

- **摘要**：创建供应商
- **权限**：`provider:create`
- **请求体**：`ProviderCreate`
- **响应**：`ProviderRead`

#### `GET /api/v1/providers`

- **摘要**：供应商列表
- **权限**：`provider:list`
- **查询参数**：`page`、`page_size`、`keyword`
- **响应**：`PageResult<ProviderRead>`

#### `GET /api/v1/providers/{provider_id}`

- **摘要**：供应商详情
- **权限**：`provider:list`
- **响应**：`ProviderRead`

#### `PUT /api/v1/providers/{provider_id}`

- **摘要**：更新供应商
- **权限**：`provider:update`
- **请求体**：`ProviderUpdate`
- **响应**：`ProviderRead`

#### `DELETE /api/v1/providers/{provider_id}`

- **摘要**：删除供应商
- **权限**：`provider:delete`
- **响应**：`null`

#### `POST /api/v1/providers/{provider_id}/test`

- **摘要**：测试连接
- **权限**：`provider:test`
- **响应**：`object`

```json
{
  "code": 200,
  "message": "success",
  "data": {"success": true, "latency_ms": 35, "message": "连接成功"}
}
```

---

## 5. 数据模型（Schemas）

### 5.1 通用

#### `ResponseSchema<T>`

| 字段 | 类型 | 必填 | 默认 | 说明 |
|---|---|---:|---|---|
| `code` | integer | 否 | `200` | 业务码 |
| `message` | string | 否 | `success` | 提示信息 |
| `data` | T \| null | 否 | `null` | 业务数据 |

#### `PageResult<T>`

| 字段 | 类型 | 必填 | 默认 | 说明 |
|---|---|---:|---|---|
| `items` | array<T> | 否 | `[]` | 当前页数据 |
| `total` | integer | 否 | `0` | 过滤后总数 |
| `page` | integer | 否 | `1` | 当前页 |
| `page_size` | integer | 否 | `20` | 每页条数 |

> `PageResult` 的通用 Schema 默认 `page_size=20`；实际列表接口由 `PageParams` 控制，默认 `page_size=10`。

#### `HTTPValidationError` / `ValidationError`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `detail[].loc` | array<string \| integer> | 是 | 错误位置 |
| `detail[].msg` | string | 是 | 错误消息 |
| `detail[].type` | string | 是 | 错误类型 |
| `detail[].input` | any | 否 | 输入值 |
| `detail[].ctx` | object | 否 | 上下文 |

### 5.2 认证

#### `LoginRequest`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `username` | string | 是 | 用户名 |
| `password` | string | 是 | 密码 |
| `captcha_key` | string | 是 | 验证码 key |
| `captcha_code` | string | 是 | 验证码 |

#### `TokenResponse`

| 字段 | 类型 | 必填 | 默认 |
|---|---|---:|---|
| `access_token` | string | 是 | — |
| `token_type` | string | 否 | `bearer` |

#### `CaptchaRead`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `key` | string | 是 | 验证码 key |
| `image` | string | 是 | base64 图片 |

#### `CaptchaVerifyRequest`

| 字段 | 类型 | 必填 |
|---|---|---:|
| `key` | string | 是 |
| `code` | string | 是 |

### 5.3 用户与权限上下文

#### `UserCreate`

| 字段 | 类型 | 必填 | 默认 | 说明 |
|---|---|---:|---|---|
| `username` | string | 是 | — | 用户名 |
| `email` | string(email) | 是 | — | 邮箱 |
| `password` | string | 是 | — | 密码 |
| `role_ids` | array<integer> \| null | 否 | `null` | 可选角色 ID |

#### `UserUpdate`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `email` | string(email) \| null | 否 | 新邮箱 |
| `username` | string \| null | 否 | 传入不同值会被拒绝 |

#### `UserStatusUpdate`

| 字段 | 类型 | 必填 |
|---|---|---:|
| `is_active` | boolean | 是 |

#### `UserResetPassword`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `new_password` | string | 是 | 最少 6 位 |

#### `PasswordChangeRequest`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `old_password` | string | 是 | 旧密码 |
| `new_password` | string | 是 | 新密码，最少 6 位 |

#### `UserRead`

| 字段 | 类型 | 必填 | 默认 |
|---|---|---:|---|
| `id` | integer | 是 | — |
| `username` | string | 是 | — |
| `email` | string | 是 | — |
| `is_active` | boolean | 是 | — |
| `is_superuser` | boolean | 否 | `false` |
| `roles` | array<RoleRead> | 否 | `[]` |

#### `UserWithRolesRead`

字段同 `UserRead`。

#### `CurrentUserRead`

| 字段 | 类型 | 必填 | 默认 | 说明 |
|---|---|---:|---|---|
| `id` | integer | 是 | — | 用户 ID |
| `username` | string | 是 | — | 用户名 |
| `email` | string | 是 | — | 邮箱 |
| `is_active` | boolean | 是 | — | 是否启用 |
| `is_superuser` | boolean | 是 | — | 是否超管 |
| `roles` | array<RoleBrief> | 否 | `[]` | 角色摘要 |
| `permissions` | array<string> | 否 | `[]` | 有效权限并集，通配符原样 |
| `data_scope` | string | 否 | `none` | `all` / `own` / `none` |
| `menus` | array<string> \| null | 否 | `null` | 菜单键（P1 可选） |

#### `RoleBrief`

| 字段 | 类型 | 必填 |
|---|---|---:|
| `id` | integer | 是 |
| `code` | string | 是 |
| `name` | string | 是 |

#### `UserAssignRoles`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `role_ids` | array<integer> | 是 | 整体替换角色集合 |

#### `UserDeleteResult`

| 字段 | 类型 | 必填 | 默认 |
|---|---|---:|---|
| `deleted` | boolean | 否 | `true` |
| `resources` | object<string,int> | 否 | `{}` |

### 5.4 角色与权限

#### `RoleCreate`

| 字段 | 类型 | 必填 | 默认 | 说明 |
|---|---|---:|---|---|
| `code` | string | 是 | — | 角色编码，创建后不可改 |
| `name` | string | 是 | — | 角色名称 |
| `description` | string \| null | 否 | `null` | 描述 |
| `data_scope` | string | 否 | `own` | `all` / `own` |

#### `RoleUpdate`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `name` | string \| null | 否 | 新名称 |
| `description` | string \| null | 否 | 新描述 |
| `data_scope` | string \| null | 否 | `all` / `own` |

#### `RoleRead`

| 字段 | 类型 | 必填 | 默认 |
|---|---|---:|---|
| `id` | integer | 是 | — |
| `code` | string | 是 | — |
| `name` | string | 是 | — |
| `description` | string \| null | 是 | — |
| `data_scope` | string | 否 | `own` |
| `is_system` | boolean | 否 | `false` |
| `user_count` | integer | 否 | `0` |
| `permissions` | array<PermissionRead> | 否 | `[]` |

#### `RoleAssignPermissions`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `permission_ids` | array<integer> | 是 | 整体替换权限集合 |

#### `PermissionCreate`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `code` | string | 是 | `<resource>:<action>` |
| `name` | string | 是 | 权限名称 |
| `description` | string \| null | 否 | 描述 |

#### `PermissionUpdate`

| 字段 | 类型 | 必填 |
|---|---|---:|
| `name` | string \| null | 否 |
| `description` | string \| null | 否 |

#### `PermissionRead`

| 字段 | 类型 | 必填 |
|---|---|---:|
| `id` | integer | 是 |
| `code` | string | 是 |
| `name` | string | 是 |
| `description` | string \| null | 是 |

### 5.5 Agent

#### `AgentCreate`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `name` | string | 是 | Agent 名称 |
| `description` | string \| null | 否 | 描述 |
| `type` | string | 是 | `conversation` / `tool` / `analysis` / `creative` / `workflow` |
| `model_id` | integer \| null | 否 | 关联模型 ID |
| `config` | AgentConfigSchema \| null | 否 | Agent 配置 |

#### `AgentConfigSchema`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `model` | object \| null | 否 | 模型参数 |
| `prompt` | object \| null | 否 | 系统提示词/模板 |
| `rag` | object \| null | 否 | 知识库配置 |
| `tools` | object \| null | 否 | 工具配置 |
| `advanced` | object \| null | 否 | 欢迎语等 |

#### `AgentUpdate`

字段同 `AgentCreate`，全部可选。

#### `AgentRead`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | integer | Agent ID |
| `name` | string | 名称 |
| `description` | string \| null | 描述 |
| `type` | string | 类型 |
| `status` | string | `draft` / `active` / `inactive` / `error` |
| `model_id` | integer \| null | 模型 ID |
| `config` | object \| null | 配置 |
| `success_rate` | number | 成功率 |
| `call_count_7d` | integer | 近 7 天调用量 |
| `version` | string | 当前版本 |
| `created_by` | string \| null | 创建者用户 ID 字符串 |
| `created_at` | string | 创建时间 |
| `updated_at` | string | 更新时间 |

#### `AgentVersionRead`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | integer | 版本 ID |
| `agent_id` | integer | Agent ID |
| `version` | string | 版本号 |
| `config` | object \| null | 配置快照 |
| `changelog` | string \| null | 变更说明 |
| `is_current` | boolean | 是否当前版本 |
| `published_by` | string \| null | 发布人用户 ID |
| `published_at` | string \| null | 发布时间 |

#### `PublishRequest`

| 字段 | 类型 | 必填 | 默认 |
|---|---|---:|---|
| `changelog` | string | 否 | `""` |

#### `RollbackRequest`

| 字段 | 类型 | 必填 |
|---|---|---:|
| `version_id` | integer | 是 |

### 5.6 Prompt

#### `PromptCreate`

| 字段 | 类型 | 必填 | 默认 |
|---|---|---:|---|
| `name` | string | 是 | — |
| `description` | string \| null | 否 | `null` |
| `category` | string | 否 | `general` |
| `tags` | array<string> | 否 | `[]` |
| `content` | string | 是 | — |
| `variables` | array<PromptVariableSchema> | 否 | `[]` |

#### `PromptVariableSchema`

| 字段 | 类型 | 必填 | 默认 |
|---|---|---:|---|
| `name` | string | 是 | — |
| `type` | string | 否 | `string` |
| `description` | string | 否 | `""` |
| `default_value` | string \| null | 否 | `null` |
| `required` | boolean | 否 | `true` |

#### `PromptRead`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | integer | Prompt ID |
| `name` | string | 名称 |
| `description` | string \| null | 描述 |
| `category` | string | 分类 |
| `tags` | array<string> | 标签 |
| `content` | string | 内容 |
| `variables` | array<PromptVariableSchema> | 变量 |
| `version` | string | 版本 |
| `status` | string | `draft` / `published` |
| `created_by` | string \| null | 创建者用户 ID |

#### `PromptVersionRead`

| 字段 | 类型 |
|---|---|
| `id` | integer |
| `prompt_id` | integer |
| `version` | string |
| `content` | string |
| `changelog` | string \| null |
| `is_current` | boolean |
| `published_by` | string \| null |
| `published_at` | string \| null |

### 5.7 知识库

#### `KnowledgeBaseCreate`

| 字段 | 类型 | 必填 | 默认 |
|---|---|---:|---|
| `name` | string | 是 | — |
| `description` | string \| null | 否 | `null` |
| `embedding_model` | string | 否 | `text-embedding-ada-002` |
| `chunk_method` | string | 否 | `fixed` |
| `chunk_size` | integer | 否 | `500`（100–2000） |
| `chunk_overlap` | integer | 否 | `50`（0–500） |
| `retrieval_strategy` | string | 否 | `hybrid` |
| `top_k` | integer | 否 | `5`（1–20） |
| `similarity_threshold` | number | 否 | `0.7`（0–1） |

#### `KnowledgeBaseUpdate`

| 字段 | 类型 | 必填 |
|---|---|---:|
| `name` | string \| null | 否 |
| `description` | string \| null | 否 |
| `embedding_model` | string \| null | 否 |

#### `KnowledgeBaseConfigUpdate`

全部字段可选：`embedding_model`、`chunk_method`、`chunk_size`、`chunk_overlap`、`retrieval_strategy`、`top_k`、`similarity_threshold`。

#### `KnowledgeBaseRead`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | integer | 知识库 ID |
| `name` | string | 名称 |
| `description` | string \| null | 描述 |
| `status` | string | 状态 |
| `document_count` | integer | 文档数 |
| `segment_count` | integer | 分段数 |
| `embedding_model` | string | Embedding 模型 |
| `chunk_method` | string | 分段方式 |
| `chunk_size` | integer | 分段大小 |
| `chunk_overlap` | integer | 重叠长度 |
| `retrieval_strategy` | string | 检索策略 |
| `top_k` | integer | 召回数量 |
| `similarity_threshold` | number | 相似度阈值 |
| `created_by` | string \| null | 创建者用户 ID |
| `created_at` | string | 创建时间 |
| `updated_at` | string | 更新时间 |

#### `DocumentRead`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | integer | 文档 ID |
| `knowledge_base_id` | integer | 知识库 ID |
| `file_name` | string | 文件名 |
| `file_type` | string | 文件类型/扩展名 |
| `file_size` | string \| null | 可读大小 |
| `minio_path` | string \| null | MinIO 对象路径 |
| `status` | string | `pending` / `processing` / `completed` / `failed` |
| `segment_count` | integer | 分段数 |
| `word_count` | integer | 字数 |
| `error_message` | string \| null | 失败原因 |
| `uploaded_by` | string \| null | 上传人用户 ID |
| `uploaded_at` | string \| null | 上传时间 |
| `processed_at` | string \| null | 处理完成时间 |

#### `SegmentRead`

| 字段 | 类型 |
|---|---|
| `id` | integer |
| `knowledge_base_id` | integer |
| `document_id` | integer |
| `position` | integer |
| `content` | string |
| `word_count` | integer |
| `token_count` | integer |
| `hit_count` | integer |
| `created_at` | string |
| `updated_at` | string |

#### `SegmentUpdate`

| 字段 | 类型 | 必填 |
|---|---|---:|
| `content` | string \| null | 否 |

#### `RetrievalTestRequest`

| 字段 | 类型 | 必填 | 默认 |
|---|---|---:|---|
| `query` | string | 是 | — |
| `strategy` | string | 否 | `hybrid` |
| `top_k` | integer | 否 | `5` |
| `similarity_threshold` | number | 否 | `0.7` |

#### `RetrievalTestResult`

| 字段 | 类型 |
|---|---|
| `segment_id` | integer |
| `document_id` | integer |
| `document_name` | string |
| `content` | string |
| `score` | number |
| `position` | integer |

### 5.8 工具

#### `ToolCreate`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `name` | string | 是 | 工具名称 |
| `description` | string \| null | 否 | 描述 |
| `type` | string | 是 | `builtin` / `http_api` / `custom_function` |
| `config` | object \| null | 否 | 工具配置 |
| `function_definition` | FunctionDefinitionSchema \| null | 否 | Function Calling 定义 |

#### `FunctionDefinitionSchema`

| 字段 | 类型 | 必填 |
|---|---|---:|
| `name` | string | 是 |
| `description` | string | 是 |
| `parameters` | object | 是 |

#### `ToolUpdate`

字段 `name`、`description`、`config`、`function_definition`，全部可选。

#### `ToolRead`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | integer | 工具 ID |
| `name` | string | 名称 |
| `description` | string \| null | 描述 |
| `type` | string | `builtin` / `http_api` / `custom_function` |
| `status` | string | `enabled` / `disabled` / `error` |
| `config` | object \| null | 配置 |
| `function_definition` | object \| null | Function Calling 定义 |
| `call_count_7d` | integer | 近 7 天调用量 |
| `success_rate` | number | 成功率 |
| `avg_latency` | integer | 平均延迟 ms |
| `created_by` | string \| null | 创建者用户 ID |

#### `ToolTestRequest`

| 字段 | 类型 | 必填 |
|---|---|---:|
| `input` | object | 是 |

#### `ToolTestResponse`

| 字段 | 类型 | 必填 | 默认 |
|---|---|---:|---|
| `success` | boolean | 是 | — |
| `output` | object \| null | 否 | `null` |
| `error` | string \| null | 否 | `null` |
| `latency_ms` | integer | 否 | `0` |

### 5.9 模型与供应商

#### `ModelCreate`

| 字段 | 类型 | 必填 | 默认 |
|---|---|---:|---|
| `name` | string | 是 | — |
| `model_id` | string | 是 | — |
| `provider_id` | integer | 是 | — |
| `capabilities` | array<string> | 否 | `[]` |
| `context_length` | integer | 否 | `4096` |
| `input_price` | number | 否 | `0` |
| `output_price` | number | 否 | `0` |
| `currency` | string | 否 | `USD` |
| `is_default` | boolean | 否 | `false` |
| `description` | string \| null | 否 | `null` |

#### `ModelUpdate`

全部字段可选：`name`、`capabilities`、`context_length`、`status`、`input_price`、`output_price`、`currency`、`is_default`、`description`。

#### `ModelRead`

| 字段 | 类型 |
|---|---|
| `id` | integer |
| `name` | string |
| `model_id` | string |
| `provider_id` | integer |
| `provider_name` | string |
| `capabilities` | array<string> |
| `context_length` | integer |
| `status` | string |
| `input_price` | number |
| `output_price` | number |
| `currency` | string |
| `is_default` | boolean |
| `description` | string \| null |

#### `ProviderCreate`

| 字段 | 类型 | 必填 |
|---|---|---:|
| `name` | string | 是 |
| `type` | string | 是 |
| `endpoint` | string | 是 |
| `api_key` | string \| null | 否 |
| `description` | string \| null | 否 |

#### `ProviderUpdate`

全部字段可选：`name`、`type`、`endpoint`、`api_key`、`description`。

#### `ProviderRead`

| 字段 | 类型 |
|---|---|
| `id` | integer |
| `name` | string |
| `type` | string |
| `status` | string |
| `endpoint` | string |
| `description` | string \| null |
| `model_count` | integer |

---

## 6. 权限目录

### 6.1 权限码（64 条）

| 资源 | 权限码 |
|---|---|
| dashboard | `dashboard:view` |
| user | `user:list`、`user:create`、`user:update`、`user:delete`、`user:reset-password`、`user:assign-role` |
| role | `role:list`、`role:create`、`role:update`、`role:delete`、`role:assign-permission` |
| permission | `permission:list`；P2：`permission:create`、`permission:update`、`permission:delete` |
| agent | `agent:list`、`agent:create`、`agent:update`、`agent:delete`、`agent:publish`、`agent:rollback`；P1：`agent:test`、`agent:monitor` |
| prompt | `prompt:list`、`prompt:create`、`prompt:update`、`prompt:delete`、`prompt:publish`、`prompt:rollback`；P1：`prompt:test` |
| knowledge | `knowledge:list`、`knowledge:create`、`knowledge:update`、`knowledge:delete`、`knowledge:upload`、`knowledge:retrieval-test`；P1：`knowledge:reindex` |
| tool | `tool:list`、`tool:create`、`tool:update`、`tool:delete`、`tool:test` |
| model | `model:list`、`model:create`、`model:update`、`model:delete`；P1：`model:test` |
| provider | `provider:list`、`provider:create`、`provider:update`、`provider:delete`、`provider:test` |
| conversation | P1：`conversation:list`、`conversation:read`、`conversation:export`、`conversation:annotate` |
| analytics | P1：`analytics:usage`、`analytics:cost`、`analytics:evaluation` |
| system | P1：`system:settings`、`system:api-key`、`system:audit`、`system:alert` |

> P1/P2 权限码已登记，但对应接口未实现或无 P0 维护入口；`agent:test`、`agent:monitor`、`prompt:test`、`knowledge:reindex`、`model:test` 暂不参与后端判定。

### 6.2 内置角色基线

| 角色 | `is_system` | `data_scope` | 权限 |
|---|---|---|---|
| `admin` | 是 | `all` | `*`（锁定，不可增减） |
| `operator` | 否 | `own` | `dashboard:view`、`agent:*`、`prompt:*`、`knowledge:*`、`tool:*`、`model:list`、`provider:list`、`conversation:list`、`conversation:read`、`analytics:usage` |
| 无角色用户 | — | 无 | 仅个人中心/设置 |

---

## 7. 典型调用示例

### 7.1 登录并调用受保护接口

```bash
# 1. 获取验证码
curl http://localhost:8080/api/v1/captcha

# 2. 登录
curl -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"123456","captcha_key":"<key>","captcha_code":"<code>"}'

# 3. 携带 token 获取权限上下文
curl http://localhost:8080/api/v1/users/me \
  -H "Authorization: Bearer <access_token>"
```

### 7.2 分页查询 Agent

```bash
curl "http://localhost:8080/api/v1/agents?page=1&page_size=10&keyword=客服" \
  -H "Authorization: Bearer <access_token>"
```

### 7.3 创建个人资源

```bash
curl -X POST http://localhost:8080/api/v1/knowledge-bases \
  -H "Authorization: Bearer <access_token>" \
  -H "Content-Type: application/json" \
  -d '{"name":"产品手册","description":"产品使用说明"}'
```

---

## 8. 当前实现边界

1. **对话日志、数据统计、审计日志、API Key、告警规则、系统配置**：P1，接口尚未实现，权限码仅登记。
2. **Agent 测试/监控、Prompt 测试、知识库重建索引、模型连接测试**：预留权限，接口未实现。
3. **知识库检索测试**：当前返回空列表，向量检索待实现。
4. **登录验证码**：本地使用 fakeredis；生产切换真实 Redis。
5. **对象存储**：知识库上传依赖 MinIO；未启动时上传不可用，但应用可启动。
6. **前端权限体系**：菜单/路由/按钮控制与 403 页面属于前端 P0，不在本文档范围。

---

## 9. OpenAPI 与客户端生成

- 在线规范：`GET /openapi.json`
- Swagger UI：`GET /docs`
- 可用 OpenAPI Generator / `openapi-typescript` 生成前端客户端；鉴权 scheme 为 `OAuth2PasswordBearer`，实际登录接口为 JSON + 验证码。

---

**文档结束**
