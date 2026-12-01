# RBAC 权限内核 模块实施计划

> **执行说明：** 本文件是实施计划，不包含任何实现代码。执行者按任务先写测试、再写实现；每个任务完成后提交一次。
>
> **需求基线：** `docs/prd/PROJECT_PRD_V3.md`（下称 PRD）第 5、7、8、10、11.7、15、16 章与附录 A、B。
>
> **所属阶段：** P0（全部后续模块的前置依赖）

**目标：** 在服务端建立“默认拒绝 + 权限码匹配 + 数据范围 + 统一鉴权错误契约”的内核，为所有业务模块提供唯一可复用的鉴权入口。

**架构：** 以纯函数权限注册表与匹配器为核心，向上提供 `AuthContext` 与 `require_permission` 依赖；以集中式路由访问登记表 + 全局认证中间件保证任何 `/api/v1` 路由都不会默认放行；以 `BizException` 的 HTTP 状态扩展统一 401/403/404/409 响应。

**技术栈：** Python 3.13、FastAPI、SQLAlchemy 2.0 async、PyJWT、pytest + pytest-asyncio。

**前置模块：** 无。
**后续依赖：** 认证与会话安全、用户管理、角色与权限管理、数据范围与资源归属、全部业务模块、前端权限体系、端到端验收。

---

## 1. 全局约束（所有任务默认遵守）

1. **默认拒绝**：除公开白名单外，所有 `/api/v1/**` 接口必须认证；新增接口必须显式登记为 `PUBLIC`、`AUTH_ONLY` 或 `PERMISSION(code)`，缺失登记时应用启动失败。
2. **公开白名单仅限**：`GET /health`、`GET /api/v1/captcha`、`POST /api/v1/auth/login`、开发环境下的 `/docs`、`/redoc`、`/openapi.json`。`POST /api/v1/captcha` 若保留，必须登记为 `AUTH_ONLY`。
3. **权限码格式**：`<resource>:<action>`，全小写、英文冒号。资源清单固定为 `dashboard`、`user`、`role`、`permission`、`agent`、`model`、`provider`、`prompt`、`knowledge`、`tool`、`conversation`、`analytics`、`system`。
4. **通配规则**：授予项与要求项精确相等、授予项为 `<同资源>:*`、或授予项为 `*` 时命中；只支持整段通配，不支持 `agent:up*` 之类的字符串前缀匹配。
5. **权限集合**：当前用户全部角色权限的并集；超管有效权限恒为 `*`；权限之间无继承（`update` 不隐含 `list`）。
6. **数据范围**：超管恒为 `all`；任一角色 `all` 则为 `all`；否则有角色为 `own`；无角色为 `none`。数据范围只能收紧，不能替代权限码。
7. **错误契约**：
   - 401 + `40100`：缺少 token、格式/签名错误、过期、旧 token 无 `ver`；
   - 401 + `40101`：token 有效但用户不存在或已禁用；
   - 403 + `40300`：缺少接口所需权限；
   - 404 + `40401`：个人资源不存在或无权访问（同构）；
   - 409 + `409xx`：保护规则或管理边界拒绝；
   - 其余业务错误维持 HTTP 200 + 业务码。
8. **响应封装**：所有响应保持 `{code, message, data}`；认证/授权类错误不得返回 FastAPI 默认的 `{"detail": ...}`。
9. **无缓存**：本期每次请求实时查询角色与权限，不引入 Redis 权限缓存。
10. **可观测**：鉴权失败记录结构化日志（用户 ID、方法、路径、权限码、IP、结果）。
11. **唯一事实来源**：权限码只在 `src/core/permissions.py` 注册表定义；禁止在路由或业务代码散落字面量以外的重复清单。

---

## 2. 模块边界

**负责：**

- 权限码注册表与通配匹配；
- 有效权限集合、有效数据范围、权限支配（子集）判定；
- `AuthContext` 与 `require_permission` 依赖；
- 全局认证闸门与路由访问登记/启动校验；
- 鉴权错误码、HTTP 状态映射与统一响应体；
- 鉴权失败结构化日志。

**不负责：**

- JWT 签发、验证码、登录（认证与会话安全）；
- `token_version` 字段与旧 token 失效（认证与会话安全）；
- 业务资源的归属过滤 SQL（数据范围与资源归属）；
- 前端权限渲染（前端权限体系）。

---

## 3. 现状与差距

| 现状 | 目标 | 证据 |
|---|---|---|
| 全仓库无权限判定函数 | 提供注册表、匹配器、依赖 | `src/core/deps.py` 仅有身份解析 |
| `BizException` 固定返回 HTTP 200 | 认证/授权类映射真实 401/403/404/409 | `src/core/exceptions.py:29-32` |
| `get_current_user` 用 `BizException(code=401)`，实际 HTTP 200 | 统一 401 + 40100/40101 | `src/core/deps.py:16-35` |
| `is_superuser` 未被读取 | 超管绕过权限与数据范围 | `src/modules/user/model.py:18` |
| 种子含 `agent:*` 等通配权限但无解释代码 | 通配匹配器 | `init_data.py:31-44` |
| 所有业务路由无认证依赖 | 全局认证闸门 + 路由登记校验 | 各 `modules/*/api.py` |
| 无路由访问分类机制 | 未登记路由启动失败 | 无对应文件 |
| 无鉴权失败日志 | 结构化安全日志 | `src/middlewares/logging.py` 仅请求日志 |

---

## 4. 文件结构规划

| 类型 | 路径 | 职责 |
|---|---|---|
| 新增 | `src/core/permissions.py` | 权限注册表、通配匹配、有效权限、子集判定 |
| 新增 | `src/core/scope.py` | 数据范围解析与范围排序（归属过滤实现放数据范围模块） |
| 新增 | `src/core/security_context.py` | `AuthContext` 构造与判定封装 |
| 新增 | `src/core/access_rules.py` | 公开白名单、`AUTH_ONLY` 清单、`ACCESS_RULES` 登记表、`RouteAccess` 类型 |
| 新增 | `src/core/route_registry.py` | 扫描已注册路由并校验分类；提供 CI 入口 |
| 新增 | `src/middlewares/auth.py` | 全局认证中间件 |
| 修改 | `src/core/exceptions.py` | 错误码常量、`BizException` 增加 HTTP 状态、统一处理器 |
| 修改 | `src/core/deps.py` | `get_auth_context`、`require_permission`；`get_current_user` 契约收紧 |
| 修改 | `src/main.py` | 注册认证中间件；启动时校验路由分类 |
| 新增 | `test/core/test_permissions.py` | 匹配与注册表测试 |
| 新增 | `test/core/test_scope.py` | 数据范围与子集测试 |
| 新增 | `test/core/test_access_rules.py` | 路由分类与启动校验测试 |
| 新增 | `test/core/test_auth_deps.py` | 401/403 契约测试 |
| 修改 | `test/conftest.py`（新建） | 测试用户、角色、权限、应用客户端夹具 |

---

## 5. 接口契约

### 5.1 本模块产出（后续模块依赖）

| 名称 | 位置 | 签名/语义 |
|---|---|---|
| `PermissionDef` | `src/core/permissions.py` | 记录：`code`、`name`、`resource`、`action`、`priority`（P0/P1/P2）、`description` |
| `PERMISSION_REGISTRY` | 同上 | 64 条业务权限码的元组，顺序与附录 A 一致 |
| `RESERVED_ALL_CODE` | 同上 | 常量 `"*"`，系统保留，不入目录统计 |
| `get_permission` | 同上 | `(code: str) -> PermissionDef \| None` |
| `match_permission` | 同上 | `(granted: Collection[str], required: str) -> bool` |
| `effective_permissions` | 同上 | `(user: User) -> frozenset[str]`；超管返回 `frozenset({"*"})` |
| `is_permission_subset` | 同上 | `(operator: Collection[str], target: Collection[str]) -> bool` |
| `DataScope` | `src/core/scope.py` | 字面量类型 `"all" \| "own" \| "none"` |
| `resolve_data_scope` | 同上 | `(user: User) -> DataScope` |
| `scope_rank` | 同上 | `(scope: DataScope) -> int`，`all=2`、`own=1`、`none=0` |
| `AuthContext` | `src/core/security_context.py` | 数据类：`user`、`permissions`、`data_scope`、`is_superuser` |
| `build_auth_context` | 同上 | `(user: User) -> AuthContext` |
| `can` | 同上 | `(ctx: AuthContext, code: str) -> bool` |
| `get_auth_context` | `src/core/deps.py` | FastAPI 依赖，返回 `AuthContext`；仅认证，用于 `AUTH_ONLY` |
| `require_permission` | 同上 | `(code: str) -> Callable[..., AuthContext]`，权限不足抛 40300 |
| `RouteAccessKind` | `src/core/access_rules.py` | 枚举：`PUBLIC`、`AUTH_ONLY`、`PERMISSION` |
| `RouteAccess` | 同上 | 数据类：`kind`、`permission_code` |
| `PUBLIC_PATHS` | 同上 | 公开白名单集合 |
| `ACCESS_RULES` | 同上 | 键为 `(HTTP 方法, 路由模板)` 的登记表 |
| `get_route_access` | 同上 | `(method: str, path: str) -> RouteAccess \| None` |
| `validate_route_access` | `src/core/route_registry.py` | `(app: FastAPI) -> None`；存在未分类路由时抛 `RuntimeError`，消息列出方法+路径 |
| 错误码常量 | `src/core/exceptions.py` | `ERR_UNAUTHORIZED=40100`、`ERR_ACCOUNT_UNAVAILABLE=40101`、`ERR_FORBIDDEN=40300`、`ERR_NOT_FOUND=40401`、`ERR_SELF_OPERATION=40901`、`ERR_LAST_SUPERUSER=40902`、`ERR_SYSTEM_ROLE=40903`、`ERR_ROLE_IN_USE=40904`、`ERR_PERMISSION_IN_USE=40905`、`ERR_ESCALATION=40906`、`ERR_SUPERUSER_PROTECTED=40907` |

> 说明：`dashboard:view` 是唯一没有后端接口的 P0 权限码，仅用于前端工作台菜单与路由判定；`agent:test`/`agent:monitor`/`prompt:test`/`knowledge:reindex`/`model:test` 以及 `conversation:*`、`analytics:*`、`system:*` 属于预留码，在对应接口实现前不参与后端判定。路由登记校验只要求“每条后端路由有分类”，不要求“每个权限码都有后端路由”，但新增后端接口必须使用已存在的权限码。

### 5.2 本模块消费

| 名称 | 来源 | 说明 |
|---|---|---|
| `User`、`Role`、`Permission` ORM | 现有模型 | `user.roles[].permissions[].code` 与 `user.is_superuser` |
| `Role.data_scope` | 角色与权限管理模块新增 | 本模块在读取时需容忍字段尚未迁移的过渡期（默认按 `own` 处理） |
| `get_db` | `src/infra/database.py` | 中间件与依赖共用会话工厂 |
| `oauth2_scheme`、`verify_jwt` | `src/utils/jwt_utils.py` | 中间件解析 token |
| `BizException` | `src/core/exceptions.py` | 本模块扩展其 HTTP 状态能力 |

---

## 6. 任务分解

### 任务 1：错误码与统一鉴权异常

**涉及文件：**
- 修改：`src/core/exceptions.py`
- 测试：`test/core/test_auth_deps.py`

**接口：**
- 产出：11 个 `ERR_*` 常量；`BizException(code, message, http_status=200)`；异常处理器按 `http_status` 输出 HTTP 状态，响应体仍为 `{code, message, data}`。
- 消费：无。

- [ ] **步骤 1：写失败测试**

在 `test/core/test_auth_deps.py` 增加用例：
- `test_biz_exception_defaults_to_http_200`：普通业务码 400 返回 HTTP 200。
- `test_biz_exception_maps_http_status`：`code=40300, http_status=403` 返回 HTTP 403 且响应体键为 `code`/`message`/`data`。
- `test_auth_exception_body_has_no_detail_key`：401 响应不包含 `detail` 键。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/core/test_auth_deps.py -k "biz_exception or detail_key" -v`
预期：导入或断言失败（当前处理器固定 200）。

- [ ] **步骤 3：实现错误码常量与 `BizException` 的 `http_status` 参数**

要求：`http_status` 默认 200，保持既有调用不变；处理器使用 `exc.http_status`。为 `Exception` 兜底处理器保持 500 与统一响应体。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/core/test_auth_deps.py -k "biz_exception or detail_key" -v`
预期：全部 PASS。

- [ ] **步骤 5：提交**

提交信息示例：`RBAC内核：统一鉴权错误码与HTTP状态映射`。

---

### 任务 2：权限注册表与通配匹配

**涉及文件：**
- 新增：`src/core/permissions.py`
- 测试：`test/core/test_permissions.py`

**接口：**
- 产出：`PermissionDef`、`PERMISSION_REGISTRY`、`RESERVED_ALL_CODE`、`get_permission`、`match_permission`、`effective_permissions`、`is_permission_subset`。
- 消费：`User` 模型。

- [ ] **步骤 1：写失败测试**

覆盖：
- `test_registry_has_64_codes`：业务权限 64 条，`*` 不计入。
- `test_registry_priority_counts`：P0=45、P1=16、P2=3。
- `test_registry_codes_unique_and_format`：每条形如 `resource:action`，资源属于固定清单，无重复。
- `test_exact_match`：`agent:list` 命中 `agent:list`。
- `test_resource_wildcard_match`：`agent:*` 命中 `agent:update`，不命中 `prompt:update`。
- `test_global_wildcard_match`：`*` 命中任意权限码。
- `test_prefix_wildcard_not_supported`：`agent:up*` 不命中 `agent:update`。
- `test_empty_granted_denies`：空集合不命中任何权限码。
- `test_superuser_effective_permissions`：超管返回仅含 `*` 的集合。
- `test_permission_subset_with_wildcards`：`agent:*` 支配 `agent:update`；`*` 支配一切；空集合不支配非空集合；`agent:update` 不支配 `agent:list`。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/core/test_permissions.py -v`
预期：模块不存在或断言失败。

- [ ] **步骤 3：实现注册表与匹配器**

按附录 A 逐条录入 64 条权限码，字段包含名称、说明、优先级。匹配函数只实现三种命中形式；子集判定对目标逐条调用 `match_permission`。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/core/test_permissions.py -v`
预期：全部 PASS。

- [ ] **步骤 5：提交**

提交信息示例：`RBAC内核：权限注册表与通配匹配`。

---

### 任务 3：有效权限、数据范围与支配判定

**涉及文件：**
- 新增：`src/core/scope.py`
- 新增：`src/core/security_context.py`
- 测试：`test/core/test_scope.py`

**接口：**
- 产出：`DataScope`、`resolve_data_scope`、`scope_rank`、`AuthContext`、`build_auth_context`、`can`。
- 消费：任务 2 的 `effective_permissions`、`match_permission`。

- [ ] **步骤 1：写失败测试**

覆盖：
- `test_superuser_scope_is_all`：超管无论角色如何均为 `all`。
- `test_any_all_role_wins`：同时有 `own` 与 `all` 角色时为 `all`。
- `test_own_when_only_own_roles`：仅 `own` 角色时为 `own`。
- `test_none_when_no_roles`：无角色时为 `none`。
- `test_scope_rank_order`：`all > own > none`。
- `test_auth_context_contains_union`：多角色权限取并集，超管为 `*`。
- `test_can_returns_false_for_missing_code`。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/core/test_scope.py -v`
预期：模块不存在。

- [ ] **步骤 3：实现范围解析与上下文构造**

`resolve_data_scope` 读取 `user.roles` 与 `role.data_scope`；若字段尚未存在，按 `own` 处理并在日志中告警一次。`AuthContext` 为不可变数据类。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/core/test_scope.py -v`
预期：全部 PASS。

- [ ] **步骤 5：提交**

提交信息示例：`RBAC内核：有效权限与数据范围解析`。

---

### 任务 4：认证依赖与权限依赖

**涉及文件：**
- 修改：`src/core/deps.py`
- 测试：`test/core/test_auth_deps.py`

**接口：**
- 产出：`get_auth_context`、`require_permission(code)`；`get_current_user` 在 token 无效/过期时抛 `40100`，用户不存在/禁用抛 `40101`。
- 消费：任务 1 的错误码、任务 3 的 `build_auth_context`。

- [ ] **步骤 1：写失败测试**

使用 FastAPI 测试客户端或直接调用依赖：
- `test_missing_token_returns_40100`：无 `Authorization` 头，响应 HTTP 401、`code=40100`、无 `detail`。
- `test_invalid_token_returns_40100`。
- `test_deleted_user_returns_40101`。
- `test_disabled_user_returns_40101`。
- `test_require_permission_allows_exact`：调用带 `agent:list` 的测试路由，拥有该权限时 200。
- `test_require_permission_allows_wildcard`：持有 `agent:*` 时通过。
- `test_require_permission_denies_40300`：无权限时 HTTP 403、`code=40300`。
- `test_superuser_bypasses_permission`：超管访问任意受保护测试路由通过。
- `test_auth_only_route_allows_any_logged_in_user`：无任何权限的登录用户可访问 `AUTH_ONLY` 测试路由。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/core/test_auth_deps.py -v`
预期：401 仍为 HTTP 200，或依赖不存在。

- [ ] **步骤 3：实现依赖**

`get_auth_context` 基于 `get_current_user`；`require_permission` 为工厂函数，返回依赖函数，内部调用 `can`，失败抛 `BizException(code=40300, http_status=403)`。覆盖 `OAuth2PasswordBearer` 的 `auto_error` 行为，确保缺少 token 走统一响应体。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/core/test_auth_deps.py -v`
预期：全部 PASS。

- [ ] **步骤 5：提交**

提交信息示例：`RBAC内核：认证依赖与权限依赖`。

---

### 任务 5：路由访问登记表与启动校验

**涉及文件：**
- 新增：`src/core/access_rules.py`
- 新增：`src/core/route_registry.py`
- 修改：`src/main.py`
- 测试：`test/core/test_access_rules.py`

**接口：**
- 产出：`RouteAccessKind`、`RouteAccess`、`PUBLIC_PATHS`、`ACCESS_RULES`、`get_route_access`、`validate_route_access`；模块可直接执行时退出码非 0 表示存在未分类路由。
- 消费：全部已注册路由（任务 6 完成后补齐业务路由登记）。

- [ ] **步骤 1：写失败测试**

覆盖：
- `test_public_paths_exact`：白名单仅包含 PRD 规定路径（开发文档路径按环境判断）。
- `test_api_route_without_access_raises`：构造一个未登记 `/api/v1/unknown` 的 FastAPI 应用，`validate_route_access` 抛 `RuntimeError`，消息含方法与路径。
- `test_classified_route_passes`：登记为 `PUBLIC`/`AUTH_ONLY`/`PERMISSION` 的路由通过校验。
- `test_path_parameter_template_key`：`GET /users/{user_id}` 以模板形式登记，实际路径参数不影响匹配。
- `test_post_captcha_is_auth_only`：`POST /api/v1/captcha` 分类为 `AUTH_ONLY`。
- `test_docs_whitelist_only_in_dev`：`APP_ENV=dev` 时 `/docs` 公开；非 dev 时不公开。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/core/test_access_rules.py -v`
预期：模块不存在。

- [ ] **步骤 3：实现登记表与校验器**

登记表键为 `(method.upper(), route.path)`；`validate_route_access` 遍历 `app.routes`，跳过 `/health` 与静态/内置路由，非白名单且无登记即收集并抛错。`create_app()` 在路由注册完成后调用校验；另提供 `python -m src.core.route_registry` 的 CI 入口。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/core/test_access_rules.py -v`
预期：全部 PASS。

- [ ] **步骤 5：提交**

提交信息示例：`RBAC内核：路由访问登记与启动校验`。

---

### 任务 6：全局认证中间件

**涉及文件：**
- 新增：`src/middlewares/auth.py`
- 修改：`src/main.py`
- 测试：`test/core/test_auth_middleware.py`

**接口：**
- 产出：`AuthGateMiddleware`；对 `/api/v1/**` 非白名单路径校验 token，并把 `AuthContext` 写入 `request.state.auth_context`。
- 消费：`get_route_access`、`build_auth_context`、`verify_jwt`、`AsyncSessionLocal`、任务 1 的错误码。

- [ ] **步骤 1：写失败测试**

覆盖：
- `test_unauthenticated_api_returns_401`：不经过路由依赖直接请求未登记业务路径，返回 401 + 40100。
- `test_whitelisted_login_skips_auth`：`POST /api/v1/auth/login` 不被中间件拦截。
- `test_whitelisted_captcha_get_skips_auth`。
- `test_health_not_intercepted`：`GET /health` 不经过中间件。
- `test_middleware_attaches_context`：带有效 token 的请求可在 `request.state.auth_context` 读取用户与权限。
- `test_expired_token_returns_40100`。
- `test_disabled_user_returns_40101`。
- `test_non_api_path_not_intercepted`：`/docs` 在开发环境放行。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/core/test_auth_middleware.py -v`
预期：中间件不存在或返回默认 `detail`。

- [ ] **步骤 3：实现中间件**

仅处理路径以 `/api/v1` 开头的请求；使用独立的 `AsyncSessionLocal` 查询用户；白名单通过 `PUBLIC_PATHS` 与 `get_route_access` 判定；异常统一转换为 JSON 响应体。中间件不执行权限码判定，权限仍由路由依赖负责。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/core/test_auth_middleware.py -v`
预期：全部 PASS。

- [ ] **步骤 5：提交**

提交信息示例：`RBAC内核：全局认证中间件`。

---

### 任务 7：鉴权失败结构化日志

**涉及文件：**
- 修改：`src/middlewares/auth.py`
- 修改：`src/core/deps.py`
- 测试：`test/core/test_auth_logging.py`

**接口：**
- 产出：统一日志事件 `auth_denied`，字段：`user_id`、`method`、`path`、`required_permission`、`result`（`unauthorized`/`forbidden`/`not_found`/`conflict`）、`client_ip`。
- 消费：loguru。

- [ ] **步骤 1：写失败测试**

使用 loguru 的测试 sink 捕获日志：
- `test_missing_token_logs_unauthorized`。
- `test_permission_denied_logs_required_code`。
- `test_log_does_not_contain_token`：日志中不出现原始 token 字符串。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/core/test_auth_logging.py -v`
预期：无日志或字段缺失。

- [ ] **步骤 3：实现日志记录**

在中间件与 `require_permission` 的拒绝分支写入上述字段；不记录 token、密码、验证码。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/core/test_auth_logging.py -v`
预期：全部 PASS。

- [ ] **步骤 5：提交**

提交信息示例：`RBAC内核：鉴权失败结构化日志`。

---

### 任务 8：内核集成与回归

**涉及文件：**
- 修改：`src/main.py`
- 修改：`test/conftest.py`
- 测试：`test/core/test_integration.py`

**接口：**
- 产出：应用启动即完成路由校验；测试夹具 `client`、`auth_headers(permissions, data_scope)`、`seed_permissions`。
- 消费：前 7 个任务全部产出。

- [ ] **步骤 1：写失败测试**

覆盖：
- `test_app_startup_validates_routes`：临时移除一条登记后启动失败。
- `test_health_public`。
- `test_login_public`。
- `test_protected_api_requires_token`：以当前任一业务路由为例，未登录 401。
- `test_superuser_can_call_any_registered_route`。
- `test_permission_denied_403`。
- `test_response_envelope_for_401_403`：键集合为 `code`/`message`/`data`。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/core/test_integration.py -v`
预期：业务路由未登记导致启动失败或返回 200。

- [ ] **步骤 3：接入应用并补齐业务路由登记**

在 `create_app()` 中注册中间件、调用 `validate_route_access`；把现有 11 个路由模块的每条路由按附录 B 登记到 `ACCESS_RULES`（权限码先按 PRD 登记，业务模块再逐条挂依赖）。

- [ ] **步骤 4：运行内核全部测试**

运行：`pytest test/core -v`
预期：全部 PASS。

- [ ] **步骤 5：提交**

提交信息示例：`RBAC内核：应用集成与回归测试`。

---

## 7. 验收标准映射

| 验收项 | 本模块覆盖方式 |
|---|---|
| AC-01 未登录访问受保护接口 | 任务 4、6、8 的 401 用例 |
| AC-02 无权限 403 | 任务 4、8 |
| AC-03 有权限正常 | 任务 4、8 |
| AC-04 超管全放行 | 任务 4、8 |
| AC-05/06 禁用/过期 | 任务 4、6 |
| AC-35 白名单 | 任务 5、6、8 |
| AC-36 用户已删除 | 任务 4 |
| AC-40 未登记路由启动失败 | 任务 5、8 |

---

## 8. Review Focus（最容易被忽略、必须由测试钉住的行为）

1. **FastAPI 默认错误体**：`OAuth2PasswordBearer` 缺少 token 时返回 `{"detail": "Not authenticated"}` 且 HTTP 401；必须被统一响应体覆盖，测试断言不存在 `detail` 键。
2. **路由模板匹配**：`/users/{user_id}` 与 `/users/me` 的顺序问题会改变命中的路由；登记表必须使用模板路径，且测试覆盖 `me` 不被 `{user_id}` 吞掉。
3. **通配符边界**：`agent:*` 不得命中 `prompt:update`，`agent:up*` 不得命中 `agent:update`，空权限集合不得命中任何码。
4. **超管与账号状态**：`is_superuser=true` 不能绕过“用户已禁用/已删除”的认证检查，否则 AC-05 失效。
5. **旧 token**：无 `ver` 声明的旧 token 必须 40100；这一点由认证模块实现，但内核的 401 前置测试要覆盖。
6. **业务错误不能被误改为 4xx**：除认证/授权类外，响应仍为 HTTP 200；测试覆盖 400/404 业务码仍返回 200。
7. **中间件顺序**：认证中间件抛出的 401/403 响应必须带 CORS 头，否则前端跨域时读不到错误体；`CORSMiddleware` 应在认证中间件外层（后添加）。
8. **查询预算**：中间件解析一次用户/角色/权限后应把 `AuthContext` 放入 `request.state`，路由依赖复用，避免同一次请求重复查询突破 NFR-PERF-01 的 3 次查询上限。
9. **尾斜杠差异**：`/api/v1/roles/` 与 `/api/v1/roles` 可能是不同路由模板；登记键必须与 FastAPI 生成的 `route.path` 完全一致，测试覆盖现有带尾斜杠的路由。

---

## 9. 风险与对策

| 风险 | 对策 |
|---|---|
| 登记表与真实路由漂移 | 启动强制校验 + CI 入口；新增接口未登记即失败 |
| 中间件与路由依赖重复认证 | 中间件写 `request.state.auth_context`，依赖优先复用；无上下文时回退解析 |
| 权限注册表手抄错误 | 单元测试断言 64 条、优先级分布、格式与唯一性 |
| 过渡期 `Role.data_scope` 不存在 | 解析器容忍缺字段并按 `own` 处理，迁移完成后移除兜底 |
| 401 改造破坏前端 | 前端模块同步改造；业务错误维持 200 |

---

## 10. 完成定义（DoD）

- `pytest test/core -v` 全绿；
- 任意新增 `/api/v1` 路由未登记时应用启动失败（AC-40）；
- 无 token/无效 token/禁用用户/无权限/超管五类行为与 PRD 10.3、10.4 完全一致；
- 所有响应体为 `{code, message, data}`，认证类无 `detail`；
- 鉴权拒绝日志包含用户、接口、权限码、IP，且不含敏感信息；
- 代码中不存在重复的权限清单，权限码唯一来源为 `src/core/permissions.py`。
