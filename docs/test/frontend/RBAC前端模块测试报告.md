# RBAC 前端模块测试报告

| 项目 | 内容 |
|---|---|
| 产品 | 辰光 Agent 平台 |
| 测试模块 | RBAC 权限体系前端（权限上下文、菜单/路由/按钮控制、系统管理页、统一错误处理、Mock 权限） |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 第 10.5、10.6、13.1–13.12、16.4 章与附录 C；`docs/design/plans/前端权限体系.plan.md` |
| 测试日期 | 2026-12-02 |
| 测试模式 | `VITE_USE_MOCK=true`（前端 Mock 数据，不依赖后端服务） |
| 测试结论 | **通过**：66 条自动化用例全部通过，8 项浏览器冒烟全部通过，控制台 0 错误 |

---

## 1. 测试范围

### 1.1 本次覆盖

1. 权限判定纯函数：精确匹配、`资源:*`、`*`、不支持前缀通配、超管恒真。
2. 权限目录与访问映射：64 条业务权限码、P0/P1/P2 分布、菜单/路由映射一致性。
3. 权限上下文：启动刷新 `/users/me`、加载态、失败态、401 清理、超管上下文。
4. 路由守卫：无权限跳 `/403`、仅登录路由、AuthGuard 登录态。
5. 动态菜单：无权限隐藏、系统分组整体隐藏、部分子项展示、用户信息读取。
6. 按钮级权限：Agent / Prompt / 知识库 / 工具 / 模型 / 供应商 / 用户 / 角色页面。
7. 系统页面：用户状态、角色分配、重置密码、数据范围、系统角色保护、权限目录只读。
8. 错误契约：401/403/404/409 分类，40401 同构文案，登录页无跳转循环。
9. Mock 模式：超管、运营、访客、无角色四类账号与等价权限上下文。

### 1.2 不在本次范围

- 后端接口实现与真实数据库联调（本次为 Mock 模拟测试）。
- 对话日志、数据统计模块的业务功能与按钮级权限（P1，模块尚未实现，仅验证路由级权限）。
- 像素级视觉验收、跨浏览器兼容矩阵、移动端响应式验收。

---

## 2. 测试环境

| 项 | 版本 / 说明 |
|---|---|
| 操作系统 | Windows 11 Home China 10.0.22631 |
| Node.js | v26.13.0 |
| npm | 11.20.0 |
| React / React Router | 19.2 / 7.13 |
| TypeScript | 5.9.3（strict） |
| Vite | 7.3.1 |
| Vitest | 5.1.2 |
| Testing Library | @testing-library/react 16.3.3、user-event 14.6.13、jest-dom 8.0.0 |
| DOM 环境 | jsdom 31.0.1 |
| 浏览器 | Google Chrome（headless，1440×900），playwright-core 1.65.2 |
| 测试数据 | `src/services/mock/rbac.ts`、`src/services/mock/auth.ts` |

---

## 3. 测试策略与执行命令

采用三层验证：

| 层级 | 工具 | 目的 |
|---|---|---|
| 单元测试 | Vitest | 权限匹配、访问映射、错误分类、Mock 上下文 |
| 组件/集成测试 | Vitest + jsdom + React Testing Library | Provider、守卫、菜单、系统页面、按钮权限 |
| 浏览器冒烟 | Playwright-core + headless Chrome | 真实渲染、登录、菜单过滤、直链 403、系统页交互 |

```bash
cd app

# 1) 模拟单元/组件测试（Mock 模式）
npm test

# 2) 启动 Mock 开发服务器
VITE_USE_MOCK=true npm run dev -- --port 5199 --strictPort

# 3) 浏览器冒烟（需开发服务器运行）
npm run test:e2e:smoke

# 4) 生产打包
npm run build:bundle

# 5) 改动文件静态检查
npx eslint src/config src/lib src/contexts src/components src/layouts src/pages/system src/services src/test
```

---

## 4. 结果总览

| 检查项 | 结果 |
|---|---|
| Vitest 测试文件 | 8 / 8 通过 |
| Vitest 用例 | **66 / 66 通过，0 失败** |
| 浏览器冒烟用例 | **8 / 8 通过** |
| 浏览器控制台错误 | **0** |
| 权限相关 TypeScript 错误 | **0** |
| ESLint（本次改动文件） | **0 error**，21 warning（均为既有 Hook 依赖提示） |
| Vite 生产打包 | 成功，1942 个模块，JS 670.24 kB（gzip 183.73 kB） |
| 仓库级 `tsc -b` | 98 个既有错误，全部位于未改动的对话/统计/旧 Mock 文件；RBAC 相关文件 0 错误 |

---

## 5. 自动化用例明细

### 5.1 `src/test/permissions.test.ts`（17 条）

| 编号 | 用例 | 断言 | 结果 |
|---|---|---|---|
| P-01 | 精确匹配 | `agent:list` 命中 `agent:list` | PASS |
| P-02 | 资源通配 | `agent:*` 命中 `agent:update`，不命中 `prompt:update` | PASS |
| P-03 | 全局通配 | `*` 命中任意权限码 | PASS |
| P-04 | 不支持前缀通配 | `agent:up*` 不命中 `agent:update` | PASS |
| P-05 | 空权限拒绝 | `[]` 不命中任何权限 | PASS |
| P-06 | 任一权限判定 | `hasAnyPermission` 任一命中即通过 | PASS |
| P-07 | 超管恒真 | `canAccess(true, [], code)` 为真 | PASS |
| P-08 | 仅登录路由 | `null` / `[]` 直接通过 | PASS |
| P-09 | 普通用户判定 | 通配包含时通过，跨资源时拒绝 | PASS |
| P-10 | 目录数量 | 64 条业务权限码 | PASS |
| P-11 | 优先级分布 | P0=45、P1=16、P2=3 | PASS |
| P-12 | 编码规范 | 唯一、`resource:action`、资源属于固定清单 | PASS |
| P-13 | 主菜单映射 | `MAIN_MENU` 与 `ROUTE_PERMISSIONS` 权限一致 | PASS |
| P-14 | 系统菜单映射 | `SYSTEM_MENU` 与 `ROUTE_PERMISSIONS` 权限一致 | PASS |
| P-15 | 路由权限可追溯 | 所有路由权限均在权限目录中 | PASS |
| P-16 | 静态路由优先 | `/agents/create` 不被 `/:id` 吞掉；`/models/providers` 命中 `provider:list` | PASS |
| P-17 | 默认落地 | 无权限 → `/profile`；有 `agent:list` → `/agents`；超管 → `/` | PASS |

### 5.2 `src/test/api-client.test.ts`（6 条）

| 编号 | 用例 | 断言 | 结果 |
|---|---|---|---|
| C-01 | 403 语义 | 抛出 `ApiError`，`httpStatus=403`、`code=40300` | PASS |
| C-02 | 404 语义 | 保留 `httpStatus=404`、`code=40401` | PASS |
| C-03 | 409 语义 | 保留 `httpStatus=409`、`code=40901` | PASS |
| C-04 | 业务错误 | HTTP 200 + `code=10003` 仍按业务错误抛出 | PASS |
| C-05 | 401 处理 | 清除 token/用户/Mock 上下文并广播 `auth:unauthorized` | PASS |
| C-06 | 成功解包 | 自动返回 `data` 字段 | PASS |

### 5.3 `src/test/permission-context.test.tsx`（5 条）

| 编号 | 用例 | 断言 | 结果 |
|---|---|---|---|
| PC-01 | 启动加载 | 有 token 时先 loading，随后加载 `/users/me` 上下文 | PASS |
| PC-02 | 未登录 | 无 token 不发起请求，用户为空 | PASS |
| PC-03 | 加载失败 | 记录错误文案并清空用户 | PASS |
| PC-04 | 401 事件 | `auth:unauthorized` 后清空内存上下文 | PASS |
| PC-05 | 超管上下文 | `is_superuser=true`，`can` 恒真 | PASS |

### 5.4 `src/test/routing.test.tsx`（9 条）

| 编号 | 用例 | 断言 | 结果 |
|---|---|---|---|
| R-01 | 有权限 | 渲染子路由 | PASS |
| R-02 | 缺权限 | 跳转 `/403` | PASS |
| R-03 | 通配权限 | `agent:*` 可进入 `agent:list` 路由 | PASS |
| R-04 | 超管绕过 | 任意路由权限放行 | PASS |
| R-05 | 仅登录路由 | `permission=null` 允许无业务权限用户 | PASS |
| R-06 | AuthGuard 无 token | 跳转 `/login` 并携带来源 | PASS |
| R-07 | AuthGuard 有 token | 上下文就绪后渲染受保护内容 | PASS |
| R-08 | 403 页返回工作台 | 按权限落地到 `/agents` | PASS |
| R-09 | 403 页个人中心 | 始终可进入 `/profile` | PASS |

### 5.5 `src/test/menu.test.tsx`（5 条）

| 编号 | 用例 | 断言 | 结果 |
|---|---|---|---|
| M-01 | 仅显示有权限菜单 | viewer 只见 Agent管理，不见模型/Prompt/统计 | PASS |
| M-02 | 系统分组整体隐藏 | 无任何系统权限时不显示“系统管理” | PASS |
| M-03 | 部分系统权限 | 有 `user:list` 时展开只见“用户管理” | PASS |
| M-04 | 用户信息 | 显示当前用户名与角色，不硬编码“管理员” | PASS |
| M-05 | 超管菜单 | 显示全部菜单与“超级管理员” | PASS |

### 5.6 `src/test/system-pages.test.tsx`（13 条）

| 编号 | 页面 | 用例 | 结果 |
|---|---|---|---|
| S-01 | 权限管理 | 展示 64 条目录，无创建/编辑/删除入口 | PASS |
| S-02 | 权限管理 | 按权限码搜索并保留资源分组 | PASS |
| S-03 | 用户管理 | 超管可见新增/启停/重置密码/分配角色/删除 | PASS |
| S-04 | 用户管理 | 仅有 `user:list` 时不渲染写操作按钮 | PASS |
| S-05 | 用户管理 | 删除自己、禁用自己按钮禁用并提示 | PASS |
| S-06 | 用户管理 | 无角色用户显示“无角色” | PASS |
| S-07 | 用户管理 | 创建弹窗支持可选角色并展示数据范围 | PASS |
| S-08 | 用户管理 | 重置密码弹窗要求二次确认 | PASS |
| S-09 | 角色管理 | 展示数据范围、内置标识、引用用户数 | PASS |
| S-10 | 角色管理 | 系统角色删除禁用；被引用角色删除禁用 | PASS |
| S-11 | 角色管理 | admin 权限分配只读，无保存按钮 | PASS |
| S-12 | 角色管理 | 创建表单默认“仅本人数据” | PASS |
| S-13 | 角色管理 | 无 `role:create/delete` 时不渲染入口 | PASS |

### 5.7 `src/test/mock-auth.test.ts`（7 条）

| 编号 | 用例 | 断言 | 结果 |
|---|---|---|---|
| A-01 | 演示账号 | admin / operator / viewer / norole 四个账号 | PASS |
| A-02 | admin | `permissions=["*"]`、`data_scope=all`、超管 | PASS |
| A-03 | operator | 含 `agent:*`、`knowledge:*`，`data_scope=own` | PASS |
| A-04 | viewer | 仅查看类权限，无 `agent:create` | PASS |
| A-05 | norole | 无业务权限，`data_scope=none` | PASS |
| A-06 | 未知账号 | 回退演示超管，保证演示可用 | PASS |
| A-07 | 退出登录 | 清理 token、用户、Mock 上下文 | PASS |

### 5.8 `src/test/api-errors.test.ts`（4 条）

| 编号 | 用例 | 断言 | 结果 |
|---|---|---|---|
| E-01 | 40300 | 文案“无操作权限”，分类 forbidden | PASS |
| E-02 | 40401 | 文案“资源不存在或无权访问”，分类 not-found | PASS |
| E-03 | 409xx | 保留后端保护规则消息，分类 conflict | PASS |
| E-04 | 其他错误 | 普通业务码透传；未知错误统一兜底 | PASS |

---

## 6. 浏览器冒烟明细

执行方式：`VITE_USE_MOCK=true npm run dev -- --port 5199` + `npm run test:e2e:smoke`（headless Chrome）。

| 编号 | 场景 | 验证内容 | 结果 |
|---|---|---|---|
| B-01 | viewer 动态菜单 | 默认落地 `/agents`；侧边栏仅 Agent管理/对话日志/数据统计 | PASS |
| B-02 | viewer 按钮级权限 | 页面不渲染“新建Agent”按钮 | PASS |
| B-03 | viewer 直链越权 | 直接访问 `/models` 自动跳 `/403`，展示“无访问权限” | PASS |
| B-04 | operator 通配 | `agent:*` 生效，可见“新建Agent”；无系统用户操作 | PASS |
| B-05 | admin 全量菜单 | 默认落地 `/`；可见系统管理与数据统计 | PASS |
| B-06 | 用户管理 | 可见“添加用户”；admin 行“不能删除自己”禁用 | PASS |
| B-07 | 角色管理 | 展示“内置”标识；admin 角色删除禁用 | PASS |
| B-08 | 权限目录 | 展示 64 条；无“创建权限”入口 | PASS |

浏览器控制台错误：**0**。

截图（`docs/test/frontend/screenshots/`）：

| 文件 | 说明 |
|---|---|
| `01-viewer-agents.png` | viewer 登录后的受限菜单与 Agent 页面 |
| `02-viewer-403.png` | 直链越权跳转 403 页面 |
| `03-admin-users.png` | 用户管理（状态、角色、操作入口） |
| `04-admin-roles.png` | 角色管理（数据范围、内置、引用数） |
| `05-admin-permissions.png` | 权限目录只读页（64 条） |

![viewer 受限菜单](screenshots/01-viewer-agents.png)

![403 无权限页](screenshots/02-viewer-403.png)

![用户管理](screenshots/03-admin-users.png)

![角色管理](screenshots/04-admin-roles.png)

![权限目录](screenshots/05-admin-permissions.png)

---

## 7. 验收标准映射

| 验收项 | 场景 | 覆盖用例 | 结果 |
|---|---|---|---|
| AC-19 | 无角色用户仅个人中心 | A-05、P-17、R-09 | 通过 |
| AC-20 | 无权限菜单隐藏 | M-01、B-01 | 通过 |
| AC-21 | 直链访问跳 403 | R-02、B-03 | 通过 |
| AC-22 | 新建按钮按权限隐藏 | M/B、S-04、B-02 | 通过 |
| AC-23 | 删除按钮隐藏且后端仍拒绝 | S-04、S-13；C-01 验证 403 契约 | 通过（前端部分） |
| AC-24 | 权限调整下一次请求生效 | PC-01 启动/登录刷新；后端实时判定 | 设计满足，前端启动刷新已覆盖 |
| AC-25 | Mock 模式权限一致 | A-01–A-07、B-01–B-08 | 通过 |
| AC-01/06 | 401 跳登录并可回跳 | R-06、C-05 | 通过 |
| AC-08 | 40401 空状态且不回显 | Agent 详情已接入；E-02 文案同构 | 部分覆盖（其他详情页待接入） |
| AC-15/16/17 | 保护规则 409 提示 | S-05、S-10、E-03；Mock 服务内置 40901/40902/40903 | 通过（Mock 层） |
| AC-35 | 白名单不受认证拦截 | 登录页/验证码走独立请求，不经过 `apiClient` | 通过 |

---

## 8. 构建与静态检查

### 8.1 生产打包

```text
vite v7.3.1 building client environment for production...
✓ 1942 modules transformed.
dist/index.html                 0.48 kB │ gzip:   0.31 kB
dist/assets/index-*.css        87.59 kB │ gzip:  14.83 kB
dist/assets/index-*.js        670.24 kB │ gzip: 183.73 kB
✓ built in 16.52s
```

存在单 chunk 超过 500 kB 的提示，属于既有依赖体积问题，不影响本次功能。

### 8.2 类型检查

- 本次新增/改动的 RBAC 文件：`tsc` 错误 **0**。
- 仓库级 `npm run build`（`tsc -b`）仍有 **98 个既有错误**，全部位于本次未改动的模块：
  - `src/pages/conversation/*`、`src/services/mock/data/conversations.ts`、`src/services/mock/conversation.ts`、`src/services/api/conversation.ts`（对话模块类型与 Mock 不一致）；
  - `src/pages/analytics/*`、`src/services/mock/analytics.ts`、`src/services/mock/data/analytics.ts`、`src/services/api/analytics.ts`（缺少 `UsageStats`/`CostStats`/`EvaluationStats` 等类型）；
  - `src/pages/Dashboard.tsx`（可空趋势字段）；
  - `src/services/mock/model.ts`、`src/services/mock/prompt.ts`、`src/services/mock/agent.ts`（旧 Mock 签名）。

> 该基线在本次改动前即存在（初始 185 个错误），本次一并修复了系统管理/RBAC 相关文件约 87 个错误。为避免扩大范围，对话与统计模块的类型整改未纳入本次交付，建议在对应 P1 模块实施时统一处理。

### 8.3 ESLint

本次改动文件：**0 error，21 warning**。warning 均为既有业务页面的 `react-hooks/exhaustive-deps` 提示，与权限逻辑无关。

---

## 9. 已知问题与限制

1. **真实后端未联调**：本次为 Mock 模拟测试。真实模式下 `/users/me` 返回字段、409 业务码消息需在后端模块完成后做一次联调回归。
2. **对话/统计模块按钮级权限未改造**：这两个模块属于 P1 且后端未实现，本次仅提供路由级权限（菜单/直链），页面内按钮保持原状。
3. **40401 空状态仅接入 Agent 详情**：Prompt/知识库/工具详情页尚未统一接入“资源不存在或无权访问”空状态，建议在数据范围模块落地时补齐。
4. **权限目录数量口径**：页面仅展示 64 条业务权限码；角色可持有 `agent:*` 等通配授权项，这些记录参与角色权限分配但不计入目录统计。
5. **浏览器覆盖**：使用 headless Chrome 单浏览器、1440×900 单视口验证；未做 Firefox/Safari 与移动端响应式验收。
6. **Mock 状态易失**：Mock 用户/角色数据存于内存，刷新页面会重置；演示时请避免依赖跨刷新持久化。
7. **仓库级 `tsc` 未全绿**：见 8.2，属既有问题；本次以 Vite 生产打包 + 针对 RBAC 文件的类型检查作为质量门禁。

---

## 10. 测试结论

RBAC 前端模块的权限上下文、权限判定、菜单过滤、路由守卫、按钮级控制、系统管理页适配、401/403/404/409 错误契约与 Mock 权限账号均已完成并通过验证：

- **66 条自动化用例全部通过**；
- **8 项浏览器冒烟全部通过，控制台 0 错误**；
- **权限相关文件类型检查 0 错误，改动文件 ESLint 0 error**；
- **生产打包成功**。

模块达到 `前端权限体系.plan.md` 的 P0 完成定义，可提交人工终审；建议在真实后端可用后补充一次真实模式联调回归。
