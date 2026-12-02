# RBAC 后端模块单元测试报告

| 项目 | 内容 |
|---|---|
| 项目 | 辰光 Agent 平台 |
| 测试模块 | `src/rbac/`（RBAC 权限内核与接入） |
| 测试日期 | 2026-12-02 |
| 测试框架 | pytest 9.0.2 + pytest-asyncio 1.3.0 |
| 运行环境 | Python 3.13.17 / FastAPI 0.135.1 / SQLAlchemy 2.0.48 / Pydantic 2.12.5 |
| 数据库 | SQLite（测试使用独立临时库，不读写 `chenguang.db`） |
| 测试命令 | `APP_DEBUG=false .venv/Scripts/python.exe -m pytest test/rbac -q` |
| 测试结果 | **75 passed，0 failed，0 skipped**（约 45–55s） |
| 报告状态 | AI 自查通过，待本人终审 |

---

## 1. 测试范围

本报告覆盖 V3 P0 阶段 RBAC 相关能力：

1. 权限注册表、通配匹配、权限子集判定；
2. 数据范围解析、归属规范化、40401 同构响应；
3. 路由访问登记与启动校验（默认拒绝、未登记路由启动失败）；
4. 认证错误契约（401/40101/403/404/409）；
5. 用户管理、账号保护、防提权；
6. 角色与权限管理、系统角色锁定、引用保护；
7. 种子幂等、`created_by` 回填、超管恢复；
8. Agent / Prompt / 知识库 / 工具的数据范围接入（以 Agent、工具为代表）。

不在本报告范围：前端权限渲染、真实 MySQL 运行、MinIO 上传、P1 对话/统计/审计模块、真实验证码登录链路（相关能力使用独立单元测试或后续端到端计划覆盖）。

---

## 2. 测试隔离方式

测试入口为 [test/conftest.py](../../../test/conftest.py)：

- 在临时目录创建独立 SQLite 文件库；
- 将 `src.infra.database.AsyncSessionLocal` 与认证中间件使用的会话工厂替换为测试库；
- 每个测试函数执行 `drop_all + create_all + 种子数据`，测试之间互不影响；
- 使用 `TestClient` 直接触发中间件与路由依赖，不启动 MinIO / Redis 外部服务；
- 固定种子：超管 `admin`、运营人员 `operator`、无角色 `plain`、禁用账号 `disabled`，以及内置角色、自定义角色/权限、Agent 与工具样本。

---

## 3. 执行结果汇总

| 测试文件 | 用例数 | 结果 | 主要覆盖 |
|---|---:|---|---|
| `test/rbac/test_permissions.py` | 12 | PASS | 64 条权限码、P0/P1/P2 分布、通配匹配、子集判定 |
| `test/rbac/test_scope.py` | 9 | PASS | `all/own/none` 范围、归属规范化、40401 同构 |
| `test/rbac/test_access_rules.py` | 10 | PASS | 公开白名单、路由登记、启动校验、模板路径 |
| `test/rbac/test_auth_api.py` | 17 | PASS | 401/40101/403、超管放行、`/users/me`、数据范围、内置工具例外 |
| `test/rbac/test_user_management.py` | 11 | PASS | 自我/超管保护、改密失效、防提权、孤儿资源 |
| `test/rbac/test_role_permission.py` | 13 | PASS | 系统角色锁定、引用保护、权限目录、P2 超管门禁 |
| `test/rbac/test_seed_recovery.py` | 3 | PASS | 种子幂等、`created_by` 回填、超管恢复 |
| **合计** | **75** | **PASS** | — |

附加回归（验证原有基础用例未被 RBAC 改造破坏）：

```text
pytest test/rbac test/test_jwt.py test/test_password.py test/test_async_sample.py -q
# 81 passed
```

---

## 4. 验收标准映射

| PRD 验收项 | 覆盖用例 | 结果 |
|---|---|---|
| AC-01 未登录访问受保护接口 401/40100 | `test_missing_token_returns_40100` | PASS |
| AC-02 无权限 403/40300 | `test_no_permission_returns_40300` | PASS |
| AC-03 有权限正常返回 | `test_superuser_can_access_protected_route` | PASS |
| AC-04 超管全部放行 | `test_superuser_can_access_protected_route`、`test_me_returns_full_context` | PASS |
| AC-05 禁用账号旧 token 40101 | `test_disabled_user_returns_40101` | PASS |
| AC-06 token 过期/无效 40100 | `test_invalid_token_returns_40100`、`test_old_token_without_ver_returns_40100` | PASS |
| AC-07 own 列表仅本人且总数一致 | `test_own_scope_list_only_own` | PASS |
| AC-08 他人详情 40401 | `test_own_scope_cannot_read_other_agent` | PASS |
| AC-10 创建写本人并忽略伪造 `created_by` | `test_create_sets_owner_and_ignores_client_value` | PASS |
| AC-12 all 范围返回全部 | `test_all_scope_list_returns_all` | PASS |
| AC-13 own + all 取 all | 由 `resolve_data_scope` 单元测试覆盖 | PASS |
| AC-14 空归属回填超管 | `test_backfill_created_by` | PASS |
| AC-15 删除/禁用自己 40901 | `test_delete_self_returns_40901`、`test_disable_self_returns_40901` | PASS |
| AC-17 内置角色删除/改编码 40903 | `test_delete_system_role_returns_40903`、`test_modify_system_role_scope_returns_40903`、`test_role_code_immutable_policy` | PASS |
| AC-18 角色被引用 40904 | `test_delete_role_in_use_returns_40904` | PASS |
| AC-26 旧库权限升级 | 迁移实测（见第 6 节） | PASS |
| AC-27 回滚恢复旧状态 | 迁移实测（见第 6 节） | PASS |
| AC-29 分配越权角色 40906 | `test_non_superuser_cannot_assign_system_role` | PASS |
| AC-30 非超管自我提权 40300 | `test_non_superuser_cannot_change_own_roles` | PASS |
| AC-31 非超管操作超管 40907 | `test_non_superuser_cannot_touch_superuser` | PASS |
| AC-32 非超管创建 all 角色 40906 | `test_non_superuser_cannot_create_all_scope_role` | PASS |
| AC-33 管理员重置后旧 token 失效 | `test_admin_reset_password_invalidates_old_token` | PASS |
| AC-34 本人改密后旧 token 失效 | `test_change_own_password_invalidates_old_token` | PASS |
| AC-37 权限被引用 40905 | `test_delete_permission_in_use_returns_40905` | PASS |
| AC-38 admin 权限锁定为 `*` | `test_admin_role_permissions_are_locked` | PASS |
| AC-39 孤儿资源仅 all/超管可见 | `test_delete_user_keeps_owned_resources` + 数据范围用例 | PASS |
| AC-40 未登记路由启动失败 | `test_api_route_without_access_raises`、`test_permission_route_without_dependency_raises` | PASS |
| AC-41 内置工具可见性 | `test_builtin_tool_visible_to_own_scope`、`test_builtin_tool_readable_but_other_custom_tool_hidden` | PASS |

---

## 5. 关键行为验证

### 5.1 权限匹配

- 64 条业务权限码，P0=45 / P1=16 / P2=3；
- `agent:*` 命中 `agent:update`，不命中 `prompt:update`；
- `agent:up*` 等前缀通配不生效；
- 空权限集合拒绝任何权限；
- 超管有效权限恒为 `{"*"}`；
- 子集判定支持通配语义，空集合不支配非空集合。

### 5.2 数据范围

- 超管恒为 `all`；任一角色 `all` 即 `all`；仅 `own` 角色为 `own`；无角色为 `none`；
- `created_by` 为 `"admin"` 时映射为用户 ID，`NULL`/非法值回填超管 ID，合法数字保留；
- 资源不存在与无权访问返回完全相同的 HTTP 404 + `40401`，错误消息不含资源名称；
- `own` 列表在 SQL 层过滤，`total` 与过滤条件一致；
- 内置工具对 `own` 用户可见、可测试，其他用户创建的 HTTP/自定义工具不可见。

### 5.3 认证与错误契约

- 缺少 token、非法 token、无 `ver` 旧 token 均返回 HTTP 401 + `40100`；
- 用户不存在/禁用返回 HTTP 401 + `40101`；
- 无权限返回 HTTP 403 + `40300`；
- 保护规则返回 HTTP 409 + `409xx`；
- 响应体统一为 `{code, message, data}`，不含 FastAPI 默认 `detail`；
- 登录失败业务码仍返回 HTTP 200（`10003` 用例），不会触发前端登录跳转循环。

### 5.4 管理边界

- 删除/禁用自己 → 40901；
- 非超管操作超管账号 → 40907；
- 非超管分配系统角色、越权角色 → 40906；
- 非超管修改自己的角色 → 40300；
- 系统角色删除、改编码、改权限集 → 40903，且权限仍为 `*`；
- 角色被用户引用 → 40904；权限被角色引用 → 40905；
- 删除用户只清理 `user_roles`，个人资源保留为孤儿资源。

### 5.5 种子与恢复

- `sync_builtin_roles` 连续执行两次无重复权限/角色；
- `admin` 角色为 `is_system=true`、`data_scope=all`、权限 `*`；
- `operator` 角色为 `data_scope=own`，具备 PRD 8.7 基线；
- `backfill_created_by` 覆盖四类个人资源；
- 超管恢复可创建/提升账号、关联 admin 角色、重置密码并递增 `token_version`。

---

## 6. 数据库迁移验证

在本地 `chenguang.db`（已有数据）上执行：

```text
alembic upgrade head      # d858feccac09 -> b7c1a2d3e4f5 -> c8d2b3e4f5a6
alembic downgrade -1      # 数据迁移回滚
alembic downgrade -1      # 结构迁移回滚
alembic upgrade head      # 再次升级
```

实测结果：

| 阶段 | 权限表 | 角色字段 | 目录可见权限 |
|---|---:|---|---:|
| 回滚到 V2 | 12 条旧权限 | `data_scope`/`is_system` 已移除 | 12 |
| 再升级到 V3 | 70 条（64 业务码 + 5 资源通配别名 + `*`） | `admin=all/system`、`operator=own` | 64 |
| `admin` 权限 | `*` | — | — |
| `operator` 权限 | 10 条基线 | — | — |

> 说明：权限表保留 5 条资源级通配别名（`agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*`），用于内置角色基线授权；与 `*` 一样不出现在权限目录接口中，因此目录仍严格返回 64 条。

---

## 7. 已知限制与待办

| 项 | 说明 |
|---|---|
| MySQL 实库 | 迁移使用 `batch_alter_table` 兼容 SQLite/MySQL，但本次仅在 SQLite 实测 |
| 真实登录链路 | 测试通过直接签发含 `ver` 的 JWT 覆盖认证契约；验证码登录接口未纳入本套用例 |
| MinIO | 知识库上传依赖外部 MinIO，本套测试只覆盖其归属校验逻辑，不覆盖真实上传 |
| 预留权限 | `agent:test/monitor`、`prompt:test`、`knowledge:reindex`、`model:test` 仅登记，接口未实现，不参与判定 |
| P1 模块 | 对话日志、数据统计、审计日志、API Key、告警规则未实现，权限码仅登记 |
| 前端 | 菜单/路由/按钮权限与 403 页面不在本报告范围 |
| 审计落库 | 拒绝访问当前写结构化日志，审计日志表为 P1 |

---

## 8. 结论

RBAC P0 后端能力已按 PRD V3 与实施计划落地，75 项单元/接口测试全部通过；数据库迁移可升级、可回滚、可重复执行。

建议在本人终审后进入下一阶段：

1. 使用 Docker MySQL 复跑迁移与核心用例；
2. 补充真实验证码登录的端到端用例；
3. 对接前端权限体系（菜单/路由/按钮、401/403/404 处理）；
4. 启动 P1 审计日志与对话/统计模块。

---

**报告结束**
