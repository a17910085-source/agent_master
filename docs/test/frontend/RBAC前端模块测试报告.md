# RBAC 前端模块测试报告（前后端真实联调）

| 项目 | 内容 |
|---|---|
| 产品 | 辰光 Agent 平台 |
| 测试模块 | RBAC 前端（权限上下文、菜单/路由/按钮控制、系统管理页、401/403/404/409、真实业务页面） |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 第 10.5、10.6、13.1–13.12、16.4 章；`docs/api/chenguang-agent-platform-api.md` |
| 测试日期 | 2026-12-03 |
| 测试模式 | **真实后端联调**：`VITE_USE_MOCK=false`，FastAPI `http://127.0.0.1:8080` + SQLite `chenguang.db` |
| 测试结论 | **通过**：47 条前端单元/组件测试全部通过；8 项真实浏览器联调全部通过；控制台 0 错误；生产打包成功 |

---

## 1. 本次联调变更

### 1.1 移除 Mock 测试与 Mock 运行时

| 项 | 处理 |
|---|---|
| `app/src/services/mock/**` | 已删除，前端服务层不再保留 Mock 实现 |
| `app/src/services/*.ts` 入口 | 统一导出真实 API 服务，不再做 `USE_MOCK` 切换 |
| `app/src/pages/Login.tsx` | 移除 Mock 账号、前端自生成验证码与本地验证码校验，只使用真实后端验证码 |
| `app/src/services/config.ts` | 移除 `USE_MOCK`，仅保留 `API_BASE` |
| `app/.env.local` | 仅保留 `VITE_API_BASE=http://localhost:8080/api/v1` |
| `src/test/mock-auth.test.ts` | 已删除（7 条 Mock 认证用例） |
| `src/test/system-pages.test.tsx` | 已删除（13 条依赖 Mock RBAC 数据的页面用例），由真实浏览器联调覆盖 |
| 旧 Mock 截图 `01/02` | 已删除，替换为真实联调截图 |

### 1.2 联调中发现并修复的问题

| 编号 | 问题 | 修复 |
|---|---|---|
| I-01 | Agent / Prompt 回滚前端发送 `{version}` 字符串，后端要求 `{version_id}` 整数 | 服务层改为 `version_id`，版本页传 `v.id` |
| I-02 | 权限目录接口不返回 `priority/resource`，页面按 `priority` 过滤后显示 0 条 | 前端按本地权限注册表补齐元数据，固定展示 64 条 |
| I-03 | 后端 CORS 未允许 `127.0.0.1:5173` | `src/main.py` 增加本地回环来源 |
| I-04 | 对话日志、数据统计、API 密钥、审计、告警、系统配置后端未实现，真实模式会请求 404 | 菜单隐藏 + 路由占位页，避免无效请求 |
| I-05 | 工作台依赖不存在的 `/dashboard/*` 接口 | 改为聚合现有 Agent/模型/知识库/工具接口；对话/费用等 P1 指标返回 0 或空 |
| I-06 | 登录页仍展示 Mock 账号与模拟验证码 | 已移除，验证码完全来自真实后端 |

---

## 2. 测试环境

| 项 | 版本 / 说明 |
|---|---|
| 操作系统 | Windows 11 Home China 10.0.22631 |
| 后端 | Python 3.13.17、FastAPI 0.135.1、SQLAlchemy 2.0.48、SQLite |
| 后端地址 | `http://127.0.0.1:8080` |
| 前端 | React 19.2、TypeScript 5.9.3、Vite 7.3.1 |
| 前端地址 | `http://127.0.0.1:5173` |
| 单元测试 | Vitest 5.1.2、jsdom 31.0.1、Testing Library 16.3.3 |
| 浏览器 | Google Chrome（headless，1440×900），playwright-core 1.65.2 |
| 测试数据 | 真实 `chenguang.db`；E2E 临时用户与 Agent 在用例结束后删除 |

---

## 3. 测试策略与执行命令

| 层级 | 工具 | 目的 |
|---|---|---|
| 前端单元/组件测试 | Vitest + jsdom | 权限匹配、访问映射、错误分类、Provider/守卫/菜单 |
| 后端单元/接口测试 | pytest | RBAC 内核、401/403/404/409、数据范围（见后端报告） |
| 真实浏览器联调 | Playwright-core + headless Chrome | 真实 `/users/me`、菜单、系统页、业务数据、403 |

```bash
# 1) 启动后端
APP_DEBUG=false .venv/Scripts/python.exe -m uvicorn src.main:app --host 127.0.0.1 --port 8080

# 2) 启动前端（.env.local 已指向真实后端）
cd app
npm run dev -- --host 127.0.0.1 --port 5173

# 3) 前端单元/组件测试
npm test

# 4) 真实浏览器联调
npm run test:e2e:smoke

# 5) 生产打包
npm run build:bundle
```

> E2E 通过后端签发的 JWT 注入 `localStorage` 来覆盖已登录场景；登录页本身验证真实验证码图片。验证码图片未做 OCR，因此自动化不执行“输入验证码点击登录”，该链路由后端登录用例与手工验证覆盖。

---

## 4. 结果总览

| 检查项 | 结果 |
|---|---|
| Vitest 测试文件 | **6 / 6 通过** |
| Vitest 用例 | **47 / 47 通过，0 失败** |
| 真实浏览器联调 | **8 / 8 通过** |
| 浏览器控制台错误 | **0** |
| 生产打包 | 成功，1916 个模块；JS 621.42 kB（gzip 175.05 kB）、CSS 86.94 kB（gzip 14.73 kB） |
| 本次改动文件 TypeScript 错误 | **0** |
| 仓库级 `tsc --noEmit` | 53 个既有错误，全部位于未改造的 P1 对话/统计/审计/API Key 页面与旧类型 |
| ESLint（services 范围） | 新增逻辑 0 error；既有 JSON 配置 `any` 13 处未在本期整改 |

---

## 5. 前端单元/组件测试明细

### 5.1 `src/test/permissions.test.ts`（17 条）

| 编号 | 用例 | 结果 |
|---|---|---|
| P-01 | 精确匹配 | PASS |
| P-02 | `agent:*` 命中同资源，不命中 `prompt:update` | PASS |
| P-03 | `*` 命中任意权限 | PASS |
| P-04 | 不支持 `agent:up*` 前缀通配 | PASS |
| P-05 | 空权限拒绝 | PASS |
| P-06 | 任一权限判定 | PASS |
| P-07 | 超管恒真 | PASS |
| P-08 | 仅登录路由 | PASS |
| P-09 | 普通用户通配判定 | PASS |
| P-10 | 64 条业务权限目录 | PASS |
| P-11 | P0=45 / P1=16 / P2=3 | PASS |
| P-12 | 权限编码唯一、资源合法 | PASS |
| P-13 | 主菜单与路由权限一致 | PASS |
| P-14 | 系统菜单与路由权限一致 | PASS |
| P-15 | 路由权限均可追溯 | PASS |
| P-16 | 静态路由优先于动态路由 | PASS |
| P-17 | 默认落地：无权限 → `/profile`、有 agent → `/agents`、超管 → `/` | PASS |

### 5.2 `src/test/api-client.test.ts`（6 条）

| 编号 | 用例 | 结果 |
|---|---|---|
| C-01 | 403 + 40300 抛出 `ApiError` | PASS |
| C-02 | 404 + 40401 保留状态与业务码 | PASS |
| C-03 | 409 + 409xx 保留保护消息 | PASS |
| C-04 | HTTP 200 + 业务码仍按业务错误抛出 | PASS |
| C-05 | 401 清除 token/user 并广播 unauthorized | PASS |
| C-06 | 成功响应自动解包 `data` | PASS |

### 5.3 `src/test/api-errors.test.ts`（4 条）

| 编号 | 用例 | 结果 |
|---|---|---|
| E-01 | 40300 → “无操作权限” / forbidden | PASS |
| E-02 | 40401 → “资源不存在或无权访问” / not-found | PASS |
| E-03 | 409xx → 保留后端消息 / conflict | PASS |
| E-04 | 其他业务码与未知错误兜底 | PASS |

### 5.4 `src/test/permission-context.test.tsx`（5 条）

| 编号 | 用例 | 结果 |
|---|---|---|
| PC-01 | 有 token 时先 loading，随后加载 `/users/me` | PASS |
| PC-02 | 无 token 不发起请求 | PASS |
| PC-03 | 加载失败记录错误并清空用户 | PASS |
| PC-04 | 收到 401 事件清空内存上下文 | PASS |
| PC-05 | 超管上下文 `can` 恒真 | PASS |

### 5.5 `src/test/routing.test.tsx`（9 条）

| 编号 | 用例 | 结果 |
|---|---|---|
| R-01 | 有权限渲染子路由 | PASS |
| R-02 | 缺权限跳 `/403` | PASS |
| R-03 | 通配权限可进入路由 | PASS |
| R-04 | 超管绕过 | PASS |
| R-05 | 仅登录路由允许无业务权限用户 | PASS |
| R-06 | 无 token 跳登录并携带来源 | PASS |
| R-07 | 有 token 且上下文就绪后渲染 | PASS |
| R-08 | 403 页返回工作台 | PASS |
| R-09 | 403 页可进入个人中心 | PASS |

### 5.6 `src/test/menu.test.tsx`（6 条）

| 编号 | 用例 | 结果 |
|---|---|---|
| M-01 | 仅显示有权限主菜单 | PASS |
| M-02 | 无系统权限时整组隐藏 | PASS |
| M-03 | 部分系统权限只显示对应子项 | PASS |
| M-04 | 展示真实用户名与角色 | PASS |
| M-05 | 超管显示全部已实现菜单 | PASS |
| M-06 | P1 未实现模块即使有权限也不展示 | PASS |

---

## 6. 真实浏览器联调明细

执行方式：真实后端 8080 + 真实前端 5173，headless Chrome。

| 编号 | 场景 | 验证内容 | 结果 |
|---|---|---|---|
| B-01 | 登录页真实验证码 | 验证码 `src` 为后端 `data:image/...`；页面无 Mock 账号 | PASS |
| B-02 | 管理员真实上下文与菜单 | `/users/me` 返回 `permissions=["*"]`、`data_scope=all`；显示系统管理；P1 菜单隐藏 | PASS |
| B-03 | 用户管理真实数据 | 真实 `admin` 用户渲染；添加用户可用；删除自己禁用 | PASS |
| B-04 | 角色数据范围与保护 | 真实角色列表展示“内置”、引用用户数；admin 角色删除禁用 | PASS |
| B-05 | 权限目录只读 | 真实接口返回 64 条；无创建/编辑/删除入口 | PASS |
| B-06 | 真实业务数据 | 通过 API 创建 Agent 后，前端 `/agents` 立即可见 | PASS |
| B-07 | 运营人员权限 | 可见 Agent管理/新建；无系统管理；访问 `/system/users` 跳 403 | PASS |
| B-08 | 无角色用户 | 登录后默认 `/profile`；无业务菜单；直链 `/agents` 跳 403 | PASS |

控制台错误：**0**。

### 6.1 截图

目录：`docs/test/frontend/screenshots/`

| 文件 | 说明 |
|---|---|
| `00-login-real-captcha.png` | 真实后端验证码登录页（无 Mock 账号） |
| `06-admin-dashboard.png` | 管理员工作台（真实聚合数据） |
| `03-admin-users.png` | 用户管理真实数据与自我保护 |
| `04-admin-roles.png` | 角色管理真实数据、内置标识、引用数 |
| `05-admin-permissions.png` | 权限目录真实 64 条 |
| `07-admin-agents-real-data.png` | 真实创建 Agent 后列表可见 |
| `08-operator-403.png` | 运营人员直链越权 403 |

![真实登录页](screenshots/00-login-real-captcha.png)

![管理员工作台](screenshots/06-admin-dashboard.png)

![用户管理](screenshots/03-admin-users.png)

![角色管理](screenshots/04-admin-roles.png)

![权限目录](screenshots/05-admin-permissions.png)

![真实 Agent 数据](screenshots/07-admin-agents-real-data.png)

![运营人员 403](screenshots/08-operator-403.png)

---

## 7. 验收标准映射

| 验收项 | 场景 | 覆盖方式 | 结果 |
|---|---|---|---|
| AC-19 | 无角色用户仅个人中心 | B-08、P-17、R-09 | 通过 |
| AC-20 | 无权限菜单隐藏 | M-01、B-07 | 通过 |
| AC-21 | 直链访问跳 403 | R-02、B-07、B-08 | 通过 |
| AC-22 | 新建按钮按权限隐藏 | M-06、B-07 | 通过 |
| AC-23 | 删除按钮隐藏且后端仍拒绝 | 前端按钮控制 + 后端 pytest | 通过 |
| AC-24 | 权限调整下一次请求生效 | 真实 `/users/me` 每次请求加载；B-02/B-07 | 通过 |
| AC-25 | Mock 模式权限一致 | Mock 已移除，改为真实模式 | 不适用（已下线） |
| AC-01/06 | 401 跳登录并可回跳 | R-06、C-05 | 通过 |
| AC-08 | 40401 空状态且不回显 | E-02 文案同构；Agent 详情已接入 | 部分覆盖 |
| AC-15/16/17 | 保护规则 409 提示 | 后端 pytest 40901/40902/40903；B-03/B-04 禁用入口 | 通过（前后端组合） |
| AC-35 | 白名单不受认证拦截 | B-01 真实验证码；登录接口公开 | 通过 |

---

## 8. 构建与静态检查

### 8.1 生产打包

```text
vite v7.3.1 building client environment for production...
✓ 1916 modules transformed.
dist/index.html                 0.48 kB │ gzip:   0.31 kB
dist/assets/index-*.css        86.94 kB │ gzip:  14.73 kB
dist/assets/index-*.js        621.42 kB │ gzip: 175.05 kB
✓ built in 4.83s
```

存在单 chunk > 500 kB 的既有提示，不影响本次联调。

### 8.2 类型检查

- 本次新增/修改文件：**0 个 TypeScript 错误**。
- 仓库级 `tsc --noEmit`：**53 个既有错误**，均位于未改造的 P1 模块与旧类型：
  - `src/pages/conversation/*`、`src/services/api/conversation.ts`；
  - `src/pages/analytics/*`、`src/services/api/analytics.ts`；
  - `src/pages/system/ApiKeys.tsx`、`Audit.tsx`；
  - 旧对话/统计类型定义。
- 这些页面当前已由 `ComingSoon` 占位替代，不再进入 P0 运行路径。

### 8.3 ESLint

- 本次新增/修改的逻辑文件：无新增 error。
- `services` 范围仍有 13 处既有 `@typescript-eslint/no-explicit-any`（Agent/Prompt/Tool/Model 的 JSON 配置类型），未在本期扩大整改范围。

---

## 9. 已知问题与限制

1. **P1 模块未实现**：对话日志、数据统计、API 密钥、审计日志、告警规则、系统配置后端接口尚未实现，前端已隐藏菜单并显示占位页。
2. **工作台 P1 指标**：调用量、Token、费用暂无真实数据，显示 0；Agent/模型/知识库/工具数量来自真实接口聚合。
3. **登录自动化**：E2E 不执行验证码 OCR，已登录页面通过后端签发 JWT 注入覆盖；登录页验证真实验证码图片。登录成功/失败链路由后端测试与手工验证覆盖。
4. **40401 空状态**：仅 Agent 详情接入统一空状态，Prompt/知识库/工具详情建议后续统一。
5. **仓库级 `tsc` 未全绿**：见 8.2，属既有 P1 问题，本期未扩大范围。
6. **浏览器覆盖**：headless Chrome、1440×900 单视口，未覆盖 Firefox/Safari 与移动端。
7. **数据清理**：E2E 临时用户与 Agent 自动删除；不清理开发者手工创建的演示数据。

---

## 10. 测试结论

前端已完成从 Mock 到真实 FastAPI 后端的切换，Mock 运行时与 Mock 专项测试均已移除：

- 47 条前端单元/组件测试全部通过；
- 8 项真实浏览器联调全部通过，控制台 0 错误；
- 登录、`/users/me`、用户/角色/权限、Agent 列表与创建、403 跳转均使用真实后端数据；
- 生产打包成功，本次改动文件类型检查 0 错误。

建议人工终审后进入 P1 模块开发：对话日志、数据统计、审计日志、API Key、告警与系统配置。
