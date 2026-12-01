# Prompt 模块 实施计划

> **执行说明：** 本文件是实施计划，不包含任何实现代码。执行者按任务先写测试、再写实现。
>
> **需求基线：** PRD 第 9.1–9.4、11.5、13.5、16.2 章与附录 A.4、B.5、B.9。
>
> **所属阶段：** P0（`prompt:test` 为 P1 预留，接口不实现）
> **前置模块：** RBAC 权限内核、数据范围与资源归属、认证与会话安全。
> **后续依赖：** 前端权限体系、端到端验收。

**目标：** 为 Prompt 管理接口补齐认证、权限码与归属校验，保证 `own` 用户只能管理自己的 Prompt 及其版本。

**架构：** 路由层声明权限依赖并注入 `AuthContext`；`PromptService` 在创建时写入归属、列表时过滤、详情/写操作前校验归属；版本与回滚继承父 Prompt 归属；`prompt:test` 仅登记不实现。

**技术栈：** FastAPI、SQLAlchemy 2.0 async、Pydantic v2、pytest-asyncio。

---

## 1. 全局约束

1. 权限映射：
   - 列表、详情、版本列表 → `prompt:list`；
   - 创建 → `prompt:create`；
   - 更新 → `prompt:update`；
   - 删除 → `prompt:delete`；
   - 发布 → `prompt:publish`；
   - 回滚 → `prompt:rollback`；
   - 测试 → `prompt:test`（P1 预留，无接口）。
2. Prompt 是个人资源，归属字段 `created_by`；`own` 用户仅能读写本人 Prompt。
3. 创建时由服务端写入 `created_by`，忽略客户端值；更新/删除不得修改归属。
4. 详情、版本、发布、回滚、删除先校验归属；无权与不存在统一 HTTP 404 + `40401`。
5. 列表在 SQL 层过滤并保证 total 一致。
6. Prompt 版本不单独存归属，继承父 Prompt。
7. 发布时 `published_by` 记录操作者展示名，不用于授权。
8. `prompt:test` 为预留权限，P0 不新增接口；前端相关入口保持占位。
9. 所有路由必须登记到访问登记表。

---

## 2. 模块边界

**负责：**

- Prompt CRUD、发布、版本列表、回滚；
- 权限码绑定、归属写入/过滤/校验；
- 预留权限的边界说明。

**不负责：**

- Prompt 变量渲染与调试接口（P1 未实现）；
- 前端页面交互（前端权限体系）；
- 模型/知识库关联校验（保持现有行为）。

---

## 3. 现状与差距

| 现状 | 目标 | 证据 |
|---|---|---|
| 全部 Prompt 路由无认证 | 逐条绑定权限 | `src/modules/prompt/api.py` |
| 创建未写 `created_by` | 写当前用户 ID | `src/modules/prompt/service.py` |
| 列表无归属过滤 | SQL 过滤 | 同上 |
| 详情/更新/删除/发布/回滚无归属校验 | 40401 | 同上 |
| 版本列表无父归属校验 | 先校验 Prompt | 同上 |
| 无测试接口 | 预留权限不启用 | 附录 B.9 |

---

## 4. 文件结构规划

| 类型 | 路径 | 职责 |
|---|---|---|
| 修改 | `src/modules/prompt/api.py` | 权限依赖、上下文注入 |
| 修改 | `src/modules/prompt/service.py` | 创建写归属、列表过滤、归属校验、发布者 |
| 修改 | `src/modules/prompt/repository.py` | `search_page` 接受 `owner_id` |
| 修改 | `src/modules/prompt/schema.py` | 确认无客户端可写 `created_by` |
| 修改 | `src/core/access_rules.py` | Prompt 路由登记 |
| 新增 | `test/prompt/test_prompt_permissions.py` | 401/403/正常 |
| 新增 | `test/prompt/test_prompt_ownership.py` | 归属与 40401 |
| 新增 | `test/prompt/test_prompt_versions.py` | 发布/回滚/版本 |

---

## 5. 接口契约

### 5.1 接口与权限

| 接口 | 方法 | 权限 | 数据范围 |
|---|---|---|---|
| `/prompts` | POST | `prompt:create` | 写归属 |
| `/prompts` | GET | `prompt:list` | `own` 过滤 |
| `/prompts/{id}` | GET | `prompt:list` | 归属校验 |
| `/prompts/{id}` | PUT | `prompt:update` | 归属校验 |
| `/prompts/{id}` | DELETE | `prompt:delete` | 归属校验 |
| `/prompts/{id}/publish` | POST | `prompt:publish` | 归属校验 |
| `/prompts/{id}/versions` | GET | `prompt:list` | 父归属校验 |
| `/prompts/{id}/rollback` | POST | `prompt:rollback` | 归属校验 |

### 5.2 消费

| 名称 | 来源 |
|---|---|
| `require_permission`、`AuthContext` | RBAC 内核 |
| `owner_id_of`、`ensure_owner`、`apply_owner_filter` | 数据范围与资源归属 |
| `ERR_NOT_FOUND` | RBAC 内核 |

### 5.3 产出

| 名称 | 位置 | 签名/语义 |
|---|---|---|
| `PromptService.create_prompt` | `src/modules/prompt/service.py` | `(data, ctx) -> PromptRead`；写归属 |
| `PromptService.list_prompts` | 同上 | `(params, ctx) -> PageResult[PromptRead]` |
| `PromptService.get_prompt` | 同上 | `(prompt_id, ctx) -> PromptRead` |
| `PromptService.update_prompt` | 同上 | `(prompt_id, data, ctx) -> PromptRead` |
| `PromptService.delete_prompt` | 同上 | `(prompt_id, ctx) -> None` |
| `PromptService.publish` | 同上 | `(prompt_id, data, ctx) -> PromptRead` |
| `PromptService.get_versions` | 同上 | `(prompt_id, ctx) -> list[PromptVersionRead]` |
| `PromptService.rollback` | 同上 | `(prompt_id, data, ctx) -> PromptRead` |

---

## 6. 任务分解

### 任务 1：路由权限绑定与登记

- 涉及文件：`src/modules/prompt/api.py`、`src/core/access_rules.py`、`test/prompt/test_prompt_permissions.py`
- [ ] 写失败测试：8 条路由未登录 401；逐条权限 403；超管全通过；登记表包含全部路由。
- [ ] 运行 `pytest test/prompt/test_prompt_permissions.py -v`，确认失败。
- [ ] 为每条路由注入对应 `require_permission`，登记模板路径。
- [ ] 运行测试确认通过。
- [ ] 提交：`Prompt：路由权限绑定`。

### 任务 2：创建写归属与列表过滤

- 涉及文件：`src/modules/prompt/service.py`、`repository.py`、`api.py`、`test/prompt/test_prompt_ownership.py`
- [ ] 写失败测试：创建写当前用户 ID；客户端伪造被忽略；`own` 列表仅本人且 total 一致；`all`/超管返回全部。
- [ ] 运行测试确认失败。
- [ ] Service 接收 `ctx`；列表按范围传 `owner_id`；Schema 不暴露 `created_by`。
- [ ] 运行测试确认通过。
- [ ] 提交：`Prompt：创建归属与列表范围`。

### 任务 3：详情、更新、删除归属校验

- 涉及文件：`src/modules/prompt/service.py`、`api.py`、`test/prompt/test_prompt_ownership.py`
- [ ] 写失败测试：他人详情/更新/删除均 40401 且数据未变更；不存在同构；`all`/超管可操作。
- [ ] 运行测试确认失败。
- [ ] 在所有入口先查资源再 `ensure_owner`。
- [ ] 运行测试确认通过。
- [ ] 提交：`Prompt：写操作归属校验`。

### 任务 4：发布、版本与回滚

- 涉及文件：`src/modules/prompt/service.py`、`api.py`、`test/prompt/test_prompt_versions.py`
- [ ] 写失败测试：他人发布/版本/回滚 40401；本人发布创建当前版本并记录 `published_by`；版本不属于该 Prompt 时保持现有业务错误；回滚权限为 `prompt:rollback`。
- [ ] 运行测试确认失败。
- [ ] 补归属校验与发布者写入；版本列表先校验父 Prompt。
- [ ] 运行测试确认通过。
- [ ] 提交：`Prompt：发布回滚与版本归属`。

### 任务 5：预留权限边界

- 涉及文件：`test/prompt/test_prompt_reserved.py`
- [ ] 写失败测试：不存在 `/prompts/{id}/test` 后端路由；`prompt:test` 在目录中存在；登记表无该路由；前端入口不调用后端。
- [ ] 运行测试确认失败。
- [ ] 确认后端不新增测试接口，前端保持占位。
- [ ] 运行测试确认通过。
- [ ] 提交：`Prompt：预留测试权限边界`。

---

## 7. 验收标准映射

| 验收项 | 覆盖任务 |
|---|---|
| AC-01/02/03 Prompt 路由 | 任务 1 |
| AC-07 own 列表 | 任务 2 |
| AC-08/09 他人资源 40401 | 任务 3 |
| AC-10 创建写归属 | 任务 2 |
| AC-12 all 返回全部 | 任务 2 |

---

## 8. Review Focus

1. **版本归属**：先校验 Prompt 归属，再校验版本属于该 Prompt，两层缺一不可。
2. **发布者字段**：`published_by` 仅展示，不参与授权。
3. **创建忽略客户端归属**：请求体不得控制 `created_by`。
4. **回滚权限**：回滚使用 `prompt:rollback`，不是 `prompt:publish`。
5. **预留权限**：`prompt:test` 不得被任何路由使用。

---

## 9. 风险与对策

| 风险 | 对策 |
|---|---|
| 版本越权 | 父归属 + 版本归属双校验 |
| 发布者缺失 | API 传 `ctx` |
| 列表总数失真 | 复用 `get_page` 的归属过滤 |
| 前端测试页误发请求 | 保持占位并在前端计划注明 |

---

## 10. 完成定义（DoD）

- 8 条 Prompt 路由全部认证 + 权限 + 登记；
- `own` 用户只能读写本人 Prompt，越权 40401；
- 创建写归属、列表 total 一致；
- 发布、回滚、版本均校验父归属；
- `prompt:test` 仅目录存在、无接口；
- `pytest test/prompt -v` 全绿。
