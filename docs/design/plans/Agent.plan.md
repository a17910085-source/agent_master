# Agent 模块 实施计划

> **执行说明：** 本文件是实施计划，不包含任何实现代码。执行者按任务先写测试、再写实现。
>
> **需求基线：** PRD 第 9.1–9.4、11.5、13.5、16.2 章与附录 A.3、B.4、B.9。
>
> **所属阶段：** P0（`agent:test`、`agent:monitor` 为 P1 预留，接口不实现）
> **前置模块：** RBAC 权限内核、数据范围与资源归属、认证与会话安全。
> **后续依赖：** 前端权限体系、对话日志与数据统计（按 Agent 归属派生）、端到端验收。

**目标：** 为 Agent 全生命周期接口补齐认证、权限码与归属校验，使 `own` 用户只能管理自己的 Agent，`all` 用户与超管不受限制。

**架构：** 路由层声明 `require_permission` 并注入 `AuthContext`；`AgentService` 接收上下文，在创建时写入归属、列表时过滤、详情/写操作前校验归属；版本与回滚沿用父 Agent 归属；`agent:test`/`agent:monitor` 仅登记不实现。

**技术栈：** FastAPI、SQLAlchemy 2.0 async、Pydantic v2、pytest-asyncio。

---

## 1. 全局约束

1. 权限映射：
   - 列表、详情、版本列表 → `agent:list`；
   - 创建 → `agent:create`；
   - 更新 → `agent:update`；
   - 删除 → `agent:delete`；
   - 启动、停止、发布 → `agent:publish`；
   - 回滚 → `agent:rollback`；
   - 测试、监控 → `agent:test`、`agent:monitor`（P1 预留，当前无接口）。
2. Agent 是个人资源，归属字段 `created_by`；`own` 用户仅能读写本人创建的 Agent。
3. 创建时 `created_by` 由服务端写入当前用户 ID 字符串，忽略客户端值。
4. 更新/删除不得修改 `created_by`。
5. 详情、版本、发布、回滚、启停、删除均先校验归属；无权与不存在统一 HTTP 404 + `40401`。
6. 列表在 SQL 层过滤并保证 total 一致。
7. Agent 版本不单独存归属，继承父 Agent。
8. 发布时 `published_by` 记录操作者展示名；不用于授权判定。
9. `agent:test`、`agent:monitor` 为预留权限，P0 不新增对应接口；前端测试/监控页面在接口未实现前保持占位或 Mock。
10. 所有路由必须登记到访问登记表，否则启动失败。

---

## 2. 模块边界

**负责：**

- Agent CRUD、启停、发布、版本列表、回滚；
- Agent 权限码绑定与归属校验；
- 创建写归属、列表过滤、版本继承；
- 预留权限的登记说明。

**不负责：**

- Agent 调试对话与运行监控接口（P1，未实现）；
- 对话日志与统计（P1 模块）；
- 前端页面权限渲染（前端权限体系）；
- Agent 配置的模型存在性校验策略（保持现有行为）。

---

## 3. 现状与差距

| 现状 | 目标 | 证据 |
|---|---|---|
| 全部 Agent 路由无认证 | 逐条绑定权限 | `src/modules/agent/api.py` |
| `create_agent` 支持 `current_user` 但 API 未传 | 传入 `AuthContext` 并写归属 | `src/modules/agent/service.py:38`、`api.py:19-25` |
| 列表无归属过滤 | SQL 过滤 | `service.py:58-70` |
| 详情/更新/删除/启停/发布/回滚无归属校验 | 40401 | `service.py:52-171` |
| 发布 `current_user` 未传 | 记录操作者 | `service.py:124`、`api.py:82-88` |
| 版本列表无归属校验 | 先校验父 Agent | `service.py:150-152` |
| 无测试/监控接口 | 预留权限不启用 | 附录 B.9 |

---

## 4. 文件结构规划

| 类型 | 路径 | 职责 |
|---|---|---|
| 修改 | `src/modules/agent/api.py` | 权限依赖、上下文注入、路由登记键 |
| 修改 | `src/modules/agent/service.py` | 创建写归属、列表过滤、归属校验、发布者 |
| 修改 | `src/modules/agent/repository.py` | `search_page` 接受 `owner_id` |
| 修改 | `src/modules/agent/schema.py` | 确认无客户端可写 `created_by`；如需增加权限上下文参数则调整 |
| 修改 | `src/core/access_rules.py` | Agent 路由登记 |
| 新增 | `test/agent/test_agent_permissions.py` | 401/403/正常 |
| 新增 | `test/agent/test_agent_ownership.py` | 归属与 40401 |
| 新增 | `test/agent/test_agent_lifecycle.py` | 发布/回滚/启停 |

---

## 5. 接口契约

### 5.1 本模块接口与权限

| 接口 | 方法 | 权限 | 数据范围 |
|---|---|---|---|
| `/agents` | POST | `agent:create` | 写归属 |
| `/agents` | GET | `agent:list` | `own` 过滤 |
| `/agents/{id}` | GET | `agent:list` | 归属校验 |
| `/agents/{id}` | PUT | `agent:update` | 归属校验 |
| `/agents/{id}` | DELETE | `agent:delete` | 归属校验 |
| `/agents/{id}/start` | POST | `agent:publish` | 归属校验 |
| `/agents/{id}/stop` | POST | `agent:publish` | 归属校验 |
| `/agents/{id}/publish` | POST | `agent:publish` | 归属校验 |
| `/agents/{id}/versions` | GET | `agent:list` | 父归属校验 |
| `/agents/{id}/rollback` | POST | `agent:rollback` | 归属校验 |

### 5.2 本模块消费

| 名称 | 来源 | 说明 |
|---|---|---|
| `require_permission`、`AuthContext` | RBAC 内核 | 权限与操作者 |
| `owner_id_of`、`ensure_owner` | 数据范围与资源归属 | 写归属与校验 |
| `apply_owner_filter` / `owner_id` 参数 | 数据范围与资源归属 | 列表过滤 |
| `ERR_NOT_FOUND` | RBAC 内核 | 40401 |

### 5.3 本模块产出

| 名称 | 位置 | 签名/语义 |
|---|---|---|
| `AgentService.create_agent` | `src/modules/agent/service.py` | `(data: AgentCreate, ctx: AuthContext) -> AgentRead`；写入 `created_by` |
| `AgentService.list_agents` | 同上 | `(params: PageParams, ctx: AuthContext) -> PageResult[AgentRead]`；`own` 时传 `owner_id` |
| `AgentService.get_agent` | 同上 | `(agent_id: int, ctx: AuthContext) -> AgentRead`；归属校验 |
| `AgentService.update_agent` | 同上 | `(agent_id, data, ctx) -> AgentRead` |
| `AgentService.delete_agent` | 同上 | `(agent_id, ctx) -> None` |
| `AgentService.start_agent` / `stop_agent` | 同上 | `(agent_id, ctx) -> AgentRead` |
| `AgentService.publish` | 同上 | `(agent_id, data, ctx) -> AgentRead` |
| `AgentService.get_versions` | 同上 | `(agent_id, ctx) -> list[AgentVersionRead]` |
| `AgentService.rollback` | 同上 | `(agent_id, data, ctx) -> AgentRead` |

---

## 6. 任务分解

### 任务 1：路由权限绑定与登记

**涉及文件：**
- 修改：`src/modules/agent/api.py`
- 修改：`src/core/access_rules.py`
- 测试：`test/agent/test_agent_permissions.py`

**接口：**
- 产出：10 条路由全部挂权限依赖并登记。
- 消费：RBAC 内核。

- [ ] **步骤 1：写失败测试**

- `test_each_agent_route_requires_auth`：10 条路由未登录均 401。
- `test_create_requires_agent_create`、`test_list_requires_agent_list`、`test_detail_requires_agent_list`、`test_update_requires_agent_update`、`test_delete_requires_agent_delete`、`test_start_stop_publish_require_agent_publish`、`test_versions_require_agent_list`、`test_rollback_requires_agent_rollback`。
- `test_superuser_passes_all_agent_routes`。
- `test_route_registry_contains_all_agent_routes`。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/agent/test_agent_permissions.py -v`
预期：未登录可访问或 403 缺失。

- [ ] **步骤 3：实现绑定**

路由参数注入 `ctx: AuthContext = Depends(require_permission("..."))`；登记表按模板路径登记。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/agent/test_agent_permissions.py -v`
预期：PASS。

- [ ] **步骤 5：提交**

提交信息示例：`Agent：路由权限绑定`。

---

### 任务 2：创建写归属与列表过滤

**涉及文件：**
- 修改：`src/modules/agent/service.py`
- 修改：`src/modules/agent/repository.py`
- 修改：`src/modules/agent/api.py`
- 测试：`test/agent/test_agent_ownership.py`

**接口：**
- 产出：`create_agent`、`list_agents` 接收 `ctx`；`search_page` 接受 `owner_id`。
- 消费：数据范围模块。

- [ ] **步骤 1：写失败测试**

- `test_create_sets_created_by_to_current_user`。
- `test_client_created_by_ignored`。
- `test_own_user_list_only_own`。
- `test_own_user_total_excludes_others`。
- `test_all_user_list_all`。
- `test_superuser_list_all`。
- `test_created_by_is_decimal_string`。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/agent/test_agent_ownership.py -k "create or list" -v`
预期：`created_by` 为空或列表返回全部。

- [ ] **步骤 3：实现**

API 传入上下文；Service 使用 `owner_id_of(ctx.user)`；列表按 `ctx.data_scope == "own"` 传 `owner_id`；Schema 不暴露 `created_by`。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/agent/test_agent_ownership.py -k "create or list" -v`
预期：PASS。

- [ ] **步骤 5：提交**

提交信息示例：`Agent：创建归属与列表范围过滤`。

---

### 任务 3：详情、更新、删除归属校验

**涉及文件：**
- 修改：`src/modules/agent/service.py`
- 修改：`src/modules/agent/api.py`
- 测试：`test/agent/test_agent_ownership.py`

**接口：**
- 产出：`get_agent`、`update_agent`、`delete_agent` 接收 `ctx` 并调用 `ensure_owner`。
- 消费：任务 2、数据范围模块。

- [ ] **步骤 1：写失败测试**

- `test_own_user_get_other_returns_40401`。
- `test_missing_agent_returns_same_40401`。
- `test_own_user_update_other_returns_40401`：数据未变更。
- `test_own_user_delete_other_returns_40401`：数据未删除。
- `test_all_user_can_get_update_delete_other`。
- `test_superuser_can_get_update_delete_other`。
- `test_error_message_does_not_include_name`。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/agent/test_agent_ownership.py -k "detail or update or delete" -v`
预期：可操作他人 Agent。

- [ ] **步骤 3：实现校验**

统一先查资源再 `ensure_owner`；不存在与无权使用同一异常；写操作在校验后才变更。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/agent/test_agent_ownership.py -k "detail or update or delete" -v`
预期：PASS。

- [ ] **步骤 5：提交**

提交信息示例：`Agent：详情与写操作归属校验`。

---

### 任务 4：启停、发布、版本与回滚

**涉及文件：**
- 修改：`src/modules/agent/service.py`
- 修改：`src/modules/agent/api.py`
- 测试：`test/agent/test_agent_lifecycle.py`

**接口：**
- 产出：启停/发布/版本/回滚接收 `ctx`；发布记录 `published_by`；版本与回滚校验父归属。
- 消费：任务 3。

- [ ] **步骤 1：写失败测试**

- `test_start_other_agent_returns_40401`。
- `test_stop_other_agent_returns_40401`。
- `test_publish_other_agent_returns_40401`。
- `test_publish_own_agent_creates_current_version`。
- `test_publish_records_published_by`：记录当前操作者展示名。
- `test_versions_other_agent_returns_40401`。
- `test_rollback_other_agent_returns_40401`。
- `test_rollback_version_not_belonging_to_agent_returns_business_error`：现有 45004 行为保留。
- `test_start_stop_publish_require_agent_publish`。
- `test_rollback_requires_agent_rollback`。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/agent/test_agent_lifecycle.py -v`
预期：可操作他人 Agent 或发布者缺失。

- [ ] **步骤 3：实现**

每个方法先 `ensure_owner`；发布时 `published_by=ctx.user.username`；版本列表先校验父 Agent；回滚沿用现有版本归属校验并补充 Agent 归属。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/agent/test_agent_lifecycle.py -v`
预期：PASS。

- [ ] **步骤 5：提交**

提交信息示例：`Agent：发布回滚与版本归属`。

---

### 任务 5：预留权限与前端契约说明

**涉及文件：**
- 修改：`docs/design/plans/Agent.plan.md`（本文件）
- 修改：`app/src/pages/agent/Test.tsx`、`Monitor.tsx`（仅占位说明，不实现接口）
- 测试：`test/agent/test_agent_reserved.py`

**接口：**
- 产出：`agent:test`、`agent:monitor` 不参与 P0 判定；前端入口保持占位。
- 消费：附录 B.9。

- [ ] **步骤 1：写失败测试**

- `test_no_agent_test_route_registered`：OpenAPI 中不存在 `/agents/{id}/test` 后端路由。
- `test_no_agent_monitor_route_registered`。
- `test_reserved_permissions_exist_in_catalog`：`agent:test`、`agent:monitor` 在权限目录中。
- `test_reserved_permissions_not_used_by_any_route`：访问登记表中无对应项。

- [ ] **步骤 2：运行测试确认失败**

运行：`pytest test/agent/test_agent_reserved.py -v`
预期：目录缺失或误注册路由。

- [ ] **步骤 3：确认与说明**

确保后端不新增测试/监控接口；前端页面保持 Mock/占位；在计划与前端计划中注明接口未实现。

- [ ] **步骤 4：运行测试确认通过**

运行：`pytest test/agent/test_agent_reserved.py -v`
预期：PASS。

- [ ] **步骤 5：提交**

提交信息示例：`Agent：预留权限与接口边界说明`。

---

## 7. 验收标准映射

| 验收项 | 覆盖任务 |
|---|---|
| AC-01/02/03 Agent 路由 | 任务 1 |
| AC-07 own 列表 | 任务 2 |
| AC-08 他人详情 40401 | 任务 3 |
| AC-09 他人删除 40401 | 任务 3 |
| AC-10 创建写归属 | 任务 2 |
| AC-12 all 返回全部 | 任务 2 |
| AC-22/23 前端按钮（后端配合） | 任务 1 |

---

## 8. Review Focus

1. **启停的权限归属**：PRD 将启动/停止归入 `agent:publish`，不要误用 `agent:update`。
2. **版本与回滚的父归属**：`agent_id` 的归属校验必须在版本查询之前；`version_id` 不属于该 Agent 时保持现有业务错误。
3. **发布者字段**：`published_by` 不参与授权；不要用它做归属判断。
4. **创建忽略客户端 `created_by`**：即使请求体带该字段也必须被忽略。
5. **预留权限**：`agent:test`/`agent:monitor` 已存在目录但不得被任何路由使用，避免“权限可见却永远无法命中”。

---

## 9. 风险与对策

| 风险 | 对策 |
|---|---|
| 启停权限映射错误 | 统一 `agent:publish`，测试覆盖 |
| 版本越权 | 先校验父 Agent 归属，再校验版本归属 |
| 发布者记录缺失 | API 传 `ctx`，Service 写 `published_by` |
| 前端测试/监控页误发请求 | 保持占位，后端无路由；前端计划同步 |

---

## 10. 完成定义（DoD）

- 10 条 Agent 路由全部认证 + 权限 + 登记；
- `own` 用户只能读写自己的 Agent，越权统一 40401；
- 创建写入十进制用户 ID，列表 total 一致；
- 发布、回滚、版本、启停均校验父归属；
- `agent:test`/`agent:monitor` 仅存在于目录，无接口；
- `pytest test/agent -v` 全绿。
