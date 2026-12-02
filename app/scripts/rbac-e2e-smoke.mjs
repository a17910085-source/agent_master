import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.E2E_BASE_URL || 'http://localhost:5199'
const CHROME = process.env.E2E_CHROME_PATH
  || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const SHOT_DIR = path.resolve(process.cwd(), '../docs/test/frontend/screenshots')

fs.mkdirSync(SHOT_DIR, { recursive: true })

function assert(condition, message) {
  if (!condition) throw new Error(`断言失败：${message}`)
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOT_DIR, name), fullPage: true })
}

async function login(page, username) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  const captcha = await page.locator('span.line-through').first().textContent({ timeout: 10000 })
  await page.fill('#username', username)
  await page.fill('#password', '123456')
  await page.fill('#captcha', (captcha || '').trim())
  await page.getByRole('button', { name: '登录' }).click()
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15000 })
  await page.waitForLoadState('networkidle')
}

async function resetSession(page) {
  await page.goto(`${BASE}/login`)
  await page.evaluate(() => localStorage.clear())
}

const consoleErrors = []
const browser = await chromium.launch({ headless: true, executablePath: CHROME })
const results = []

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`))

  // 1. viewer：仅 agent:list / conversation:list / analytics:usage
  await login(page, 'viewer')
  assert(new URL(page.url()).pathname === '/agents', `viewer 默认落地应为 /agents，实际 ${page.url()}`)
  const navText = await page.locator('aside nav').innerText()
  assert(navText.includes('Agent管理'), 'viewer 应看到 Agent管理')
  assert(!navText.includes('模型管理'), 'viewer 不应看到 模型管理')
  assert(!navText.includes('系统管理'), 'viewer 不应看到 系统管理')
  assert(await page.getByRole('button', { name: /新建Agent/ }).count() === 0, 'viewer 不应看到 新建Agent')
  await page.waitForFunction(() => !document.body.innerText.includes('加载中...'), { timeout: 10000 }).catch(() => {})
  results.push({ case: 'viewer 动态菜单', result: 'PASS' })
  results.push({ case: 'viewer 按钮级权限', result: 'PASS' })
  await shot(page, '01-viewer-agents.png')

  // 2. viewer 直链越权 → 403
  await page.goto(`${BASE}/models`, { waitUntil: 'networkidle' })
  await page.waitForURL('**/403', { timeout: 10000 })
  assert(await page.getByText('无访问权限').count() > 0, '应展示 403 无访问权限')
  results.push({ case: 'viewer 直链越权跳 403', result: 'PASS' })
  await shot(page, '02-viewer-403.png')

  // 3. operator：通配符 agent:* 生效
  await resetSession(page)
  await login(page, 'operator')
  await page.goto(`${BASE}/agents`, { waitUntil: 'networkidle' })
  assert(await page.getByRole('button', { name: /新建Agent/ }).count() > 0, 'operator 应看到 新建Agent')
  assert(await page.getByTitle('分配角色').count() === 0, 'operator 不应看到系统用户操作')
  results.push({ case: 'operator agent:* 通配放行', result: 'PASS' })

  // 4. admin：全量菜单与系统页
  await resetSession(page)
  await login(page, 'admin')
  assert(new URL(page.url()).pathname === '/', `admin 默认落地应为 /，实际 ${page.url()}`)
  const adminNav = await page.locator('aside nav').innerText()
  assert(adminNav.includes('系统管理'), 'admin 应看到 系统管理')
  assert(adminNav.includes('数据统计'), 'admin 应看到 数据统计')
  results.push({ case: 'admin 全量菜单', result: 'PASS' })

  await page.goto(`${BASE}/system/users`, { waitUntil: 'networkidle' })
  await page.getByText('用户管理', { exact: true }).first().waitFor()
  assert(await page.getByRole('button', { name: /添加用户/ }).count() > 0, 'admin 应看到 添加用户')
  assert(await page.getByTitle('不能删除自己').count() > 0, 'admin 行的删除自己应禁用')
  results.push({ case: '用户管理权限与自我保护', result: 'PASS' })
  await shot(page, '03-admin-users.png')

  await page.goto(`${BASE}/system/roles`, { waitUntil: 'networkidle' })
  await page.getByText('角色管理', { exact: true }).first().waitFor()
  assert(await page.getByText('内置').count() > 0, '角色页应展示内置标识')
  assert(await page.getByTitle('系统角色不可删除').count() > 0, 'admin 角色删除应禁用')
  results.push({ case: '角色数据范围与保护规则', result: 'PASS' })
  await shot(page, '04-admin-roles.png')

  await page.goto(`${BASE}/system/permissions`, { waitUntil: 'networkidle' })
  await page.getByText('权限总数').waitFor()
  const permText = await page.locator('main').innerText()
  assert(permText.includes('64'), '权限目录应展示 64 条')
  assert(await page.getByRole('button', { name: /创建权限/ }).count() === 0, 'P0 权限页不应有创建入口')
  results.push({ case: '权限目录只读', result: 'PASS' })
  await shot(page, '05-admin-permissions.png')

  await context.close()
} finally {
  await browser.close()
}

console.log('\n=== RBAC 前端浏览器冒烟结果 ===')
results.forEach((item) => console.log(`${item.result}  ${item.case}`))
console.log(`\n控制台错误：${consoleErrors.length}`)
consoleErrors.slice(0, 10).forEach((message) => console.log(` - ${message}`))
console.log(`截图目录：${SHOT_DIR}`)
