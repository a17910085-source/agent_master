import { chromium } from 'playwright-core'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const ROOT = path.resolve(process.cwd(), '..')
const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173'
const API = process.env.E2E_API_BASE || 'http://127.0.0.1:8080/api/v1'
const CHROME = process.env.E2E_CHROME_PATH
  || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const SHOT_DIR = path.resolve(ROOT, 'docs/test/frontend/screenshots')
const PYTHON = process.env.E2E_PYTHON || path.join(ROOT, '.venv', 'Scripts', 'python.exe')

fs.mkdirSync(SHOT_DIR, { recursive: true })

function assert(condition, message) {
  if (!condition) throw new Error(`断言失败：${message}`)
}

function readAdminId() {
  const code = "import sqlite3;c=sqlite3.connect('chenguang.db');print(c.execute(\"select id from users where username='admin'\").fetchone()[0])"
  return Number(execFileSync(PYTHON, ['-c', code], { cwd: ROOT }).toString().trim())
}

const jwtSecret = fs
  .readFileSync(path.join(ROOT, 'src/utils/jwt_utils.py'), 'utf8')
  .match(/SECRET_KEY\s*=\s*"([^"]+)"/)[1]

function signToken(userId, tokenVersion = 0) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const payload = Buffer.from(JSON.stringify({
    sub: String(userId),
    ver: tokenVersion,
    iat: now,
    exp: now + 3600,
  })).toString('base64url')
  const signature = crypto
    .createHmac('sha256', jwtSecret)
    .update(`${header}.${payload}`)
    .digest('base64url')
  return `${header}.${payload}.${signature}`
}

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status} ${JSON.stringify(json)}`)
  if (json && json.code !== 200) throw new Error(`${method} ${path} -> code ${json.code} ${json.message}`)
  return json?.data ?? json
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOT_DIR, name), fullPage: true })
}

function contextWithToken(browser, token) {
  const contextPromise = browser.newContext({ viewport: { width: 1440, height: 900 } })
  return contextPromise.then(async (context) => {
    await context.addInitScript((value) => {
      localStorage.setItem('access_token', value)
    }, token)
    return context
  })
}

const adminId = readAdminId()
const adminToken = signToken(adminId)
const stamp = Date.now().toString().slice(-6)
const createdUsers = []
let createdAgentId = null

const consoleErrors = []
const results = []

const browser = await chromium.launch({ headless: true, executablePath: CHROME })

try {
  // ===== 准备真实测试账号 =====
  const roles = await api('/roles/', { token: adminToken })
  const operatorRole = roles.find((role) => role.code === 'operator')
  assert(operatorRole, '后端应存在 operator 角色')

  const plainUser = await api('/users', {
    method: 'POST',
    token: adminToken,
    body: {
      username: `e2e_plain_${stamp}`,
      email: `e2e_plain_${stamp}@example.com`,
      password: '123456',
    },
  })
  createdUsers.push(plainUser.id)
  const plainToken = signToken(plainUser.id)

  const operatorUser = await api('/users', {
    method: 'POST',
    token: adminToken,
    body: {
      username: `e2e_operator_${stamp}`,
      email: `e2e_operator_${stamp}@example.com`,
      password: '123456',
    },
  })
  createdUsers.push(operatorUser.id)
  await api(`/users/${operatorUser.id}/roles`, {
    method: 'PUT',
    token: adminToken,
    body: { role_ids: [operatorRole.id] },
  })
  const operatorToken = signToken(operatorUser.id)

  // ===== 1. 登录页：真实验证码 =====
  const loginContext = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const loginPage = await loginContext.newPage()
  loginPage.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()) })
  await loginPage.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await loginPage.locator('img[alt="验证码"]').waitFor({ timeout: 15000 })
  const captchaSrc = await loginPage.locator('img[alt="验证码"]').getAttribute('src')
  assert(captchaSrc?.startsWith('data:image'), '验证码应来自真实后端 base64 图片')
  assert((await loginPage.getByText('Mock 演示账号').count()) === 0, '登录页不应再出现 Mock 账号')
  await shot(loginPage, '00-login-real-captcha.png')
  results.push({ case: '真实验证码登录页', result: 'PASS' })
  await loginContext.close()

  // ===== 2. 管理员：真实 /users/me、菜单、系统页 =====
  const adminContext = await contextWithToken(browser, adminToken)
  const adminPage = await adminContext.newPage()
  adminPage.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()) })
  adminPage.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`))

  await adminPage.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await adminPage.getByText('工作台', { exact: true }).first().waitFor({ timeout: 15000 })
  const adminNav = await adminPage.locator('aside nav').innerText()
  assert(adminNav.includes('Agent管理'), '管理员应看到 Agent管理')
  assert(adminNav.includes('系统管理'), '管理员应看到 系统管理')
  assert(!adminNav.includes('数据统计'), 'P1 数据统计菜单应隐藏')
  assert(!adminNav.includes('对话日志'), 'P1 对话日志菜单应隐藏')
  results.push({ case: '管理员真实上下文与菜单', result: 'PASS' })
  await shot(adminPage, '06-admin-dashboard.png')

  await adminPage.goto(`${BASE}/system/users`, { waitUntil: 'networkidle' })
  await adminPage.getByText('用户管理', { exact: true }).first().waitFor({ timeout: 15000 })
  await adminPage.getByText('admin', { exact: false }).first().waitFor({ timeout: 10000 })
  assert(await adminPage.getByRole('button', { name: /添加用户/ }).count() > 0, '管理员应看到 添加用户')
  assert(await adminPage.getByTitle('不能删除自己').count() > 0, 'admin 行删除自己应禁用')
  results.push({ case: '用户管理真实数据与自我保护', result: 'PASS' })
  await shot(adminPage, '03-admin-users.png')

  await adminPage.goto(`${BASE}/system/roles`, { waitUntil: 'networkidle' })
  await adminPage.getByText('角色管理', { exact: true }).first().waitFor({ timeout: 15000 })
  assert(await adminPage.getByText('内置').count() > 0, '角色页应展示真实内置标识')
  assert(await adminPage.getByTitle('系统角色不可删除').count() > 0, 'admin 角色删除应禁用')
  results.push({ case: '角色数据范围与保护规则（真实 API）', result: 'PASS' })
  await shot(adminPage, '04-admin-roles.png')

  await adminPage.goto(`${BASE}/system/permissions`, { waitUntil: 'networkidle' })
  await adminPage.getByText('权限总数').waitFor({ timeout: 15000 })
  const permText = await adminPage.locator('main').innerText()
  assert(permText.includes('64'), '权限目录应展示真实 64 条')
  assert(await adminPage.getByRole('button', { name: /创建权限/ }).count() === 0, 'P0 权限页不应有创建入口')
  results.push({ case: '权限目录只读（真实 API）', result: 'PASS' })
  await shot(adminPage, '05-admin-permissions.png')

  // ===== 3. 真实创建 Agent 后前端可见 =====
  const agentName = `E2E联调Agent-${stamp}`
  const agent = await api('/agents', {
    method: 'POST',
    token: adminToken,
    body: { name: agentName, type: 'chat', description: '前后端联调临时数据' },
  })
  createdAgentId = agent.id
  await adminPage.goto(`${BASE}/agents`, { waitUntil: 'networkidle' })
  await adminPage.getByText(agentName).first().waitFor({ timeout: 15000 })
  results.push({ case: '真实创建 Agent 后列表可见', result: 'PASS' })
  await shot(adminPage, '07-admin-agents-real-data.png')
  await adminContext.close()

  // ===== 4. 运营人员：真实权限与 403 =====
  const operatorContext = await contextWithToken(browser, operatorToken)
  const operatorPage = await operatorContext.newPage()
  operatorPage.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()) })
  operatorPage.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`))
  await operatorPage.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await operatorPage.getByText('工作台', { exact: true }).first().waitFor({ timeout: 15000 })
  const operatorNav = await operatorPage.locator('aside nav').innerText()
  assert(operatorNav.includes('Agent管理'), '运营人员应看到 Agent管理')
  assert(!operatorNav.includes('系统管理'), '运营人员不应看到 系统管理')
  await operatorPage.goto(`${BASE}/agents`, { waitUntil: 'networkidle' })
  assert(await operatorPage.getByRole('button', { name: /新建Agent/ }).count() > 0, '运营人员应看到新建Agent')
  await operatorPage.goto(`${BASE}/system/users`, { waitUntil: 'networkidle' })
  await operatorPage.waitForURL('**/403', { timeout: 10000 })
  assert(await operatorPage.getByText('无访问权限').count() > 0, '应展示真实 403 页')
  results.push({ case: '运营人员菜单/按钮/直链 403（真实 API）', result: 'PASS' })
  await shot(operatorPage, '08-operator-403.png')
  await operatorContext.close()

  // ===== 5. 无角色用户：默认个人中心 =====
  const plainContext = await contextWithToken(browser, plainToken)
  const plainPage = await plainContext.newPage()
  plainPage.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()) })
  await plainPage.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await plainPage.waitForURL('**/profile', { timeout: 15000 })
  const plainNav = await plainPage.locator('aside nav').innerText().catch(() => '')
  assert(!plainNav.includes('Agent管理'), '无角色用户不应看到 Agent管理')
  await plainPage.goto(`${BASE}/agents`, { waitUntil: 'networkidle' })
  await plainPage.waitForURL('**/403', { timeout: 10000 })
  results.push({ case: '无角色用户默认个人中心与 403', result: 'PASS' })
  await plainContext.close()
} finally {
  // ===== 清理临时数据 =====
  try {
    if (createdAgentId) await api(`/agents/${createdAgentId}`, { method: 'DELETE', token: adminToken })
    for (const userId of createdUsers) {
      await api(`/users/${userId}`, { method: 'DELETE', token: adminToken }).catch(() => {})
    }
  } catch (cleanupError) {
    console.warn('清理临时数据失败：', cleanupError.message)
  }
  await browser.close()
}

console.log('\n=== 前后端真实联调浏览器冒烟结果 ===')
results.forEach((item) => console.log(`${item.result}  ${item.case}`))
console.log(`\n控制台错误：${consoleErrors.length}`)
consoleErrors.slice(0, 10).forEach((message) => console.log(` - ${message}`))
console.log(`截图目录：${SHOT_DIR}`)
if (consoleErrors.length > 0) process.exitCode = 1
