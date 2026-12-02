/* 辰光 Agent 平台 · 原型外壳与交互
   静态原型：无框架、无构建，file:// 直接打开即可运行。 */
(function () {
  'use strict';

  const CG = window.CG || {};
  const VIEW_KEY = 'cg.view';
  const PEOPLE = CG.people || {};
  /* 截图模式：?static=1 关闭入场动画并直接落到终态 */
  const STATIC = new URLSearchParams(location.search).has('static');

  /* ============================== 图标 ============================== */
  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    layers: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
    chart: '<path d="M5 20v-6M12 20V5M19 20v-9"/><path d="M3 20h18"/>',
    shield: '<path d="M12 3 5 6v6c0 4.2 3 7.4 7 9 4-1.6 7-4.8 7-9V6l-7-3Z"/>',
    user: '<circle cx="12" cy="8" r="3.4"/><path d="M5 20c0-3.5 3.1-6 7-6s7 2.5 7 6"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/><path d="M16 5.5a3 3 0 0 1 0 5.8M17 14c2.4.5 4 2.3 4 5"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
    model: '<path d="m12 3 2.2 5.4L20 10l-4.4 3.7L16.7 20 12 16.8 7.3 20l1.1-6.3L4 10l5.8-1.6L12 3Z"/>',
    plug: '<path d="M9 3v6M15 3v6"/><path d="M6 9h12v3a6 6 0 0 1-12 0V9Z"/><path d="M12 18v3"/>',
    terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M13 15h4"/>',
    book: '<path d="M4 19V5a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v15H6a2 2 0 0 0-2 2Z"/><path d="M8 7h6"/>',
    tool: '<path d="M4 20l7-7"/><path d="M14.7 7.3a4.5 4.5 0 1 0-5.4 5.4L4 18l2 2 5.3-5.3a4.5 4.5 0 0 0 5.4-5.4L14 12l-2-2 2.7-2.7Z"/>',
    message: '<path d="M20 12a7.6 7.6 0 0 1-11.2 6.7L4 20l1.3-4.3A7.6 7.6 0 1 1 20 12Z"/>',
    key: '<circle cx="8" cy="16" r="3.2"/><path d="m10.4 13.6 8.2-8.2M16.2 5.8l2 2M14 8l2 2"/>',
    audit: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    bell: '<path d="M18 15V10a6 6 0 1 0-12 0v5l-2 3h16l-2-3Z"/><path d="M10 21h4"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronRight: '<path d="m9 6 6 6-6 6"/>',
    chevronLeft: '<path d="m15 6-6 6 6 6"/>',
    arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    arrowUpRight: '<path d="M7 17 17 7M8 7h9v9"/>',
    check: '<path d="m4 12.5 5 5L20 6.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    alert: '<path d="M12 4 2.5 20h19L12 4Z"/><path d="M12 10v4M12 17.2v.2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v4h-4"/>',
    play: '<path d="M7 4.5 19 12 7 19.5v-15Z"/>',
    pause: '<path d="M8 4v16M16 4v16"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    edit: '<path d="M4 20h4L20 8l-4-4L4 16v4Z"/><path d="m14 6 4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
    external: '<path d="M14 4h6v6M20 4 10 14"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    database: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    branch: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="8" r="2.5"/><path d="M6 8.5v7M8.5 6H13a3 3 0 0 1 3 3v0"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    code: '<path d="m9 8-4 4 4 4M15 8l4 4-4 4"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>',
    sun: '<circle cx="12" cy="13" r="4"/><path d="M12 3v2M4.8 7.3l1.4 1.4M19.2 7.3l-1.4 1.4M2 13h2M20 13h2M5 19.5h14"/>',
    dot: '<circle cx="12" cy="12" r="3"/>',
    gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="m12 13 3.5-3.5"/><path d="M4 17h3M17 17h3"/>',
    inbox: '<path d="M4 13 6 5h12l2 8v6H4v-6Z"/><path d="M4 13h5l1 2h4l1-2h5"/>'
  };

  function icon(name, cls) {
    const body = ICONS[name] || '';
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="${cls || ''}" aria-hidden="true">${body}</svg>`;
  }

  /* ============================== 工具函数 ============================== */
  function fmtNum(n) {
    if (n === null || n === undefined) return '—';
    return Number(n).toLocaleString('zh-CN');
  }
  function fmtMoney(n, digits) {
    if (n === null || n === undefined) return '—';
    return Number(n).toLocaleString('zh-CN', { minimumFractionDigits: digits === undefined ? 2 : digits, maximumFractionDigits: digits === undefined ? 2 : digits });
  }
  function fmtPct(n, digits) {
    return Number(n).toFixed(digits === undefined ? 1 : digits) + '%';
  }
  function fmtCompact(n) {
    const trim = (v) => String(v).replace(/\.0$/, '');
    if (n >= 100000000) return trim((n / 100000000).toFixed(1)) + ' 亿';
    if (n >= 10000) return trim((n / 10000).toFixed(n >= 1000000 ? 0 : 1)) + ' 万';
    return fmtNum(n);
  }
  function param(name, fallback) {
    const v = new URLSearchParams(location.search).get(name);
    return v === null ? fallback : v;
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ============================== 视角与权限 ============================== */
  function roleKey() {
    const q = param('view');
    if (q && PEOPLE[q]) return q;
    let stored = null;
    try { stored = localStorage.getItem(VIEW_KEY); } catch (e) { /* file:// 下可能不可用 */ }
    if (stored && PEOPLE[stored]) return stored;
    return 'super';
  }
  function currentUser() { return PEOPLE[roleKey()] || PEOPLE.super; }

  function can(required) {
    if (!required) return true;
    const u = currentUser();
    if (u.isSuperuser || u.permissions.indexOf('*') > -1) return true;
    const list = required.split('|').map((s) => s.trim());
    return list.some((perm) => u.permissions.some((p) => p === perm || p === perm.split(':')[0] + ':*'));
  }

  function setRole(key) {
    try { localStorage.setItem(VIEW_KEY, key); } catch (e) { /* ignore */ }
    const url = new URL(location.href);
    if (key === 'super') url.searchParams.delete('view');
    else url.searchParams.set('view', key);
    location.href = url.href;
  }

  function withView(href) {
    const k = roleKey();
    if (k === 'super') return href;
    return href + (href.indexOf('?') > -1 ? '&' : '?') + 'view=' + k;
  }

  /* ============================== 导航配置 ============================== */
  const NAV = [
    {
      key: 'workbench', label: '工作台', icon: 'dashboard',
      items: [{ key: 'dashboard', label: '运行大盘', href: 'dashboard.html', perm: 'dashboard:view', icon: 'dashboard' }]
    },
    {
      key: 'assets', label: '业务资产', icon: 'layers',
      items: [
        { key: 'agents', label: 'Agent 管理', href: 'agents.html', perm: 'agent:list', icon: 'cpu' },
        { key: 'models', label: '模型管理', href: 'models.html', perm: 'model:list', icon: 'model' },
        { key: 'providers', label: '供应商', href: 'providers.html', perm: 'provider:list', icon: 'plug' },
        { key: 'prompts', label: 'Prompt 管理', href: 'prompts.html', perm: 'prompt:list', icon: 'terminal' },
        { key: 'knowledge', label: '知识库', href: 'knowledge.html', perm: 'knowledge:list', icon: 'book' },
        { key: 'tools', label: '工具管理', href: 'tools.html', perm: 'tool:list', icon: 'tool' }
      ]
    },
    {
      key: 'insights', label: '运营分析', icon: 'chart',
      items: [
        { key: 'conversations', label: '对话日志', href: 'conversations.html', perm: 'conversation:list', icon: 'message' },
        { key: 'analytics', label: '数据统计', href: 'analytics-usage.html', perm: 'analytics:usage', icon: 'chart' }
      ]
    },
    {
      key: 'system', label: '系统管理', icon: 'shield',
      items: [
        { key: 'users', label: '用户管理', href: 'users.html', perm: 'user:list', icon: 'users' },
        { key: 'roles', label: '角色管理', href: 'roles.html', perm: 'role:list', icon: 'shield' },
        { key: 'permissions', label: '权限管理', href: 'permissions.html', perm: 'permission:list', icon: 'key' },
        { key: 'apikeys', label: 'API 密钥', href: 'api-keys.html', perm: 'system:api-key', icon: 'card' },
        { key: 'audit', label: '审计日志', href: 'audit.html', perm: 'system:audit', icon: 'audit' },
        { key: 'alerts', label: '告警规则', href: 'alerts.html', perm: 'system:alert', icon: 'bell', count: 2 },
        { key: 'system-settings', label: '系统配置', href: 'system-settings.html', perm: 'system:settings', icon: 'sliders' }
      ]
    },
    {
      key: 'account', label: '个人', icon: 'user',
      items: [
        { key: 'profile', label: '个人中心', href: 'profile.html', perm: null, icon: 'user' },
        { key: 'settings', label: '个人设置', href: 'settings.html', perm: null, icon: 'sliders' }
      ]
    }
  ];

  function findPage(key) {
    for (const g of NAV) {
      for (const it of g.items) if (it.key === key) return { group: g, item: it };
    }
    return null;
  }
  function groupOfPage(key) {
    const hit = findPage(key);
    return hit ? hit.group : NAV[0];
  }

  /* ============================== 外壳渲染 ============================== */
  function renderRail(activeGroup, user) {
    const host = document.getElementById('rail');
    if (!host) return;
    host.innerHTML = `
      <a class="rail-logo" href="${withView('dashboard.html')}" aria-label="辰光 Agent 平台首页">${icon('sun')}</a>
      ${NAV.map((g) => {
        const first = g.items.find((it) => can(it.perm)) || g.items[0];
        return `<button class="rail-btn ${g.key === activeGroup.key ? 'is-active' : ''}" data-go="${withView(first.href)}" aria-label="${g.label}">
          ${icon(g.icon)}<span class="rail-tip">${g.label}</span>
        </button>`;
      }).join('')}
      <div class="rail-spacer"></div>
      <button class="rail-btn" id="railMenuBtn" aria-label="展开菜单">${icon('menu')}</button>
      <a class="rail-btn" href="${withView('profile.html')}" aria-label="个人中心">
        <span class="avatar" style="background:#46596b;color:#f0d9b5">${esc(user.avatar)}</span>
      </a>`;
    host.querySelectorAll('[data-go]').forEach((el) => {
      el.addEventListener('click', () => { location.href = el.dataset.go; });
    });
    const menuBtn = host.querySelector('#railMenuBtn');
    if (menuBtn) menuBtn.addEventListener('click', () => document.querySelector('.app').classList.toggle('menu-open'));
  }

  function renderMenu(activeGroup, activeKey, user) {
    const host = document.getElementById('sidebar');
    if (!host) return;
    const groups = NAV.map((g) => ({ g: g, items: g.items.filter((it) => can(it.perm)) }))
      .filter((x) => x.items.length);
    host.innerHTML = `
      <div class="menu-head">
        <span class="brand-name">辰光</span>
        <span class="brand-tag">AGENT</span>
      </div>
      <div class="menu-body">
        ${groups.map((x) => `
          <div class="menu-group-label ${x.g.key === activeGroup.key ? 'is-here' : ''}">
            <span class="dawn-ticks"><i></i><i></i><i></i></span>${x.g.label}
          </div>
          ${x.items.map((it) => `
            <a class="menu-item ${it.key === activeKey ? 'is-active' : ''}" href="${withView(it.href)}">
              ${icon(it.icon)}<span>${it.label}</span>
              ${it.count ? `<span class="menu-count">${it.count}</span>` : ''}
            </a>`).join('')}
        `).join('')}
        ${!groups.length ? `
          <div class="empty" style="padding:24px 8px">
            <b>暂无可见页面</b>
            当前角色没有业务权限，仅可访问个人中心
          </div>` : ''}
      </div>
      <div class="menu-foot">
        <span>V3.0 原型</span>
        <span>${esc(user.dataScope === 'all' ? '数据范围 · 全部' : user.dataScope === 'own' ? '数据范围 · 仅本人' : '无业务数据')}</span>
      </div>`;
  }

  function renderTopbar(activeGroup, activeKey, user) {
    const host = document.getElementById('topbar');
    if (!host) return;
    const hit = findPage(activeKey);
    const pageTitle = document.body.dataset.title || (hit ? hit.item.label : '');
    const crumbs = [];
    if (activeGroup.key !== 'workbench') crumbs.push(`<a href="${withView(groupOfPage(activeKey).items[0].href)}">${activeGroup.label}</a>`);
    const roleOpts = [
      ['super', '超级管理员'], ['admin', '系统管理员'], ['operator', '运营人员'], ['member', '普通成员']
    ];
    host.innerHTML = `
      <button class="icon-btn" id="topMenuBtn" aria-label="打开菜单" style="display:none">${icon('menu')}</button>
      <nav class="crumb" aria-label="面包屑">
        ${crumbs.length ? crumbs.join('<span class="crumb-sep">/</span>') + '<span class="crumb-sep">/</span>' : ''}
        <span class="crumb-now">${pageTitle || '辰光'}</span>
      </nav>
      <div class="top-search">
        ${icon('search')}
        <input type="search" id="globalSearch" placeholder="搜索 Agent、知识库、用户…" aria-label="全局搜索">
        <kbd>/</kbd>
      </div>
      <div class="top-tools">
        <div class="role-switch" title="切换角色视角，验证菜单与按钮权限">
          <select id="roleSelect" aria-label="角色视角">
            ${roleOpts.map(([k, label]) => `<option value="${k}" ${k === roleKey() ? 'selected' : ''}>视角 · ${label}</option>`).join('')}
          </select>
        </div>
        <div style="position:relative">
          <button class="icon-btn" id="bellBtn" aria-label="通知">${icon('bell')}<span class="dot"></span></button>
          <div class="avatar-menu" id="bellMenu" style="width:280px;right:0">
            <div class="who"><b>通知</b><span>${(CG.notifications || []).length} 条待查看</span></div>
            ${(CG.notifications || []).map((n) => `<a href="${withView(n.href)}"><span>${esc(n.text)}</span><span style="margin-left:auto;color:var(--ink-faint);font-size:11px">${esc(n.time)}</span></a>`).join('')}
          </div>
        </div>
        <div class="avatar-wrap">
          <button class="avatar" id="avatarBtn" aria-label="账户菜单" aria-haspopup="true">${esc(user.avatar)}</button>
          <div class="avatar-menu" id="avatarMenu">
            <div class="who"><b>${esc(user.name)}</b><span>${esc(user.roleLabel)} · ${esc(user.username)}@chenguang.ai</span></div>
            <a href="${withView('profile.html')}">${icon('user')}个人中心</a>
            <a href="${withView('settings.html')}">${icon('sliders')}个人设置</a>
            <a href="${withView('403.html')}">${icon('lock')}无权限页示例</a>
            <button class="danger" id="logoutBtn">${icon('logout')}退出登录</button>
          </div>
        </div>
      </div>`;

    const menuBtn = host.querySelector('#topMenuBtn');
    menuBtn.style.display = window.innerWidth <= 980 ? 'grid' : 'none';
    menuBtn.addEventListener('click', () => document.querySelector('.app').classList.toggle('menu-open'));

    host.querySelector('#roleSelect').addEventListener('change', (e) => setRole(e.target.value));

    const bellBtn = host.querySelector('#bellBtn');
    const bellMenu = host.querySelector('#bellMenu');
    bellBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      bellMenu.classList.toggle('is-open');
      const am = host.querySelector('#avatarMenu');
      if (am) am.classList.remove('is-open');
    });

    const avatarBtn = host.querySelector('#avatarBtn');
    const avatarMenu = host.querySelector('#avatarMenu');
    avatarBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      avatarMenu.classList.toggle('is-open');
      bellMenu.classList.remove('is-open');
    });
    host.querySelector('#logoutBtn').addEventListener('click', () => { location.href = 'login.html'; });

    const search = host.querySelector('#globalSearch');
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && search.value.trim()) {
        location.href = withView('agents.html?q=' + encodeURIComponent(search.value.trim()));
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        search.focus();
      }
    });
    document.addEventListener('click', () => {
      bellMenu.classList.remove('is-open');
      avatarMenu.classList.remove('is-open');
    });
    bellMenu.addEventListener('click', (e) => e.stopPropagation());
    avatarMenu.addEventListener('click', (e) => e.stopPropagation());
  }

  /* ============================== 页面权限门禁 ============================== */
  function renderForbidden(pageEl, user) {
    const perm = document.body.dataset.perm || '';
    pageEl.innerHTML = `
      <div class="forbidden-view">
        <div class="code-403">403</div>
        <h2>没有访问该页面的权限</h2>
        <p>当前视角为「${esc(user.roleLabel)}」，缺少权限码 <span class="code">${esc(perm)}</span>。<br>请联系管理员分配角色，或切换视角查看其他角色的体验。</p>
        <div class="actions">
          <a class="btn btn-primary" href="${withView(can('dashboard:view') ? 'dashboard.html' : 'profile.html')}">${can('dashboard:view') ? '返回工作台' : '返回个人中心'}</a>
          <a class="btn" href="${withView('profile.html')}">个人中心</a>
          <a class="btn btn-ghost" href="${withView('403.html')}">查看 403 说明</a>
        </div>
      </div>`;
  }

  /* ============================== 组件行为 ============================== */
  function applyButtonPermissions(root) {
    (root || document).querySelectorAll('[data-perm]').forEach((el) => {
      if (el === document.body || el === document.documentElement) return;
      if (el.closest('.forbidden-view')) return;
      if (!can(el.dataset.perm)) {
        if (el.tagName === 'BUTTON' || el.tagName === 'A') {
          el.style.display = 'none';
        } else {
          el.style.display = 'none';
        }
      }
    });
  }

  function applyOwnHint() {
    if (document.body.dataset.scope !== 'own') return;
    const u = currentUser();
    if (u.dataScope !== 'own') return;
    const head = document.querySelector('.page-head .page-actions');
    if (!head) return;
    const chip = document.createElement('span');
    chip.className = 'tag tag-amber no-dot';
    chip.textContent = '仅显示您创建的数据';
    head.insertBefore(chip, head.firstChild);
  }

  function bindRowLinks() {
    document.querySelectorAll('tr[data-href]').forEach((tr) => {
      tr.addEventListener('click', (e) => {
        if (e.target.closest('button, a, input, label')) return;
        location.href = withView(tr.dataset.href);
      });
    });
  }

  function bindTableFilter() {
    document.querySelectorAll('[data-filter-table]').forEach((input) => {
      const table = document.querySelector(input.dataset.filterTable);
      if (!table) return;
      input.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        table.querySelectorAll('tbody tr').forEach((tr) => {
          tr.style.display = tr.textContent.toLowerCase().indexOf(q) > -1 ? '' : 'none';
        });
      });
    });
    document.querySelectorAll('[data-chip-filter]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const group = chip.parentElement;
        group.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-on'));
        chip.classList.add('is-on');
        const table = document.querySelector(chip.dataset.chipFilter);
        if (!table) return;
        const value = chip.dataset.value || '';
        table.querySelectorAll('tbody tr').forEach((tr) => {
          tr.style.display = !value || (tr.dataset.status || '') === value ? '' : 'none';
        });
      });
    });
  }

  function bindTabs() {
    document.querySelectorAll('.tabs').forEach((tabs) => {
      tabs.querySelectorAll('a, button').forEach((t) => {
        t.addEventListener('click', (e) => {
          if (t.tagName === 'BUTTON') {
            e.preventDefault();
            tabs.querySelectorAll('a, button').forEach((x) => x.classList.remove('is-active'));
            t.classList.add('is-active');
            const panel = t.dataset.panel;
            if (panel) {
              document.querySelectorAll('[data-tab-panel]').forEach((p) => {
                p.style.display = p.dataset.tabPanel === panel ? '' : 'none';
              });
            }
          }
        });
      });
    });
  }

  function bindModals(root) {
    (root || document).querySelectorAll('[data-modal]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const m = document.querySelector(btn.dataset.modal);
        if (m) m.classList.add('is-open');
      });
    });
    document.querySelectorAll('.modal-mask').forEach((mask) => {
      mask.addEventListener('click', (e) => { if (e.target === mask) mask.classList.remove('is-open'); });
      mask.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => mask.classList.remove('is-open')));
    });
  }

  let toastHost = null;
  function toast(message, type) {
    if (!toastHost) {
      toastHost = document.createElement('div');
      toastHost.className = 'toast-host';
      document.body.appendChild(toastHost);
    }
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'ok');
    el.innerHTML = `${icon(type === 'warn' ? 'alert' : 'check')}<span>${esc(message)}</span>`;
    toastHost.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 200); }, 2600);
  }

  function confirm(opts, onOk) {
    const existing = document.getElementById('_confirmMask');
    if (existing) existing.remove();
    const mask = document.createElement('div');
    mask.className = 'modal-mask is-open';
    mask.id = '_confirmMask';
    mask.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(opts.title)}">
        <div class="modal-head">
          <h3>${esc(opts.title)}</h3>
          <button class="icon-btn" data-cancel aria-label="关闭">${icon('x')}</button>
        </div>
        <div class="modal-body">${opts.body || ''}</div>
        <div class="modal-foot">
          <button class="btn" data-cancel>取消</button>
          <button class="btn ${opts.danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(opts.okText || '确认')}</button>
        </div>
      </div>`;
    document.body.appendChild(mask);
    const close = () => mask.remove();
    mask.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', close));
    mask.addEventListener('click', (e) => { if (e.target === mask) close(); });
    mask.querySelector('[data-ok]').addEventListener('click', () => { close(); if (onOk) onOk(); });
  }

  function bindToastButtons() {
    document.querySelectorAll('[data-toast]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toast(el.dataset.toast, el.dataset.toastType);
      });
    });
    document.querySelectorAll('[data-demo-action]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        confirm({
          title: el.dataset.title || '确认操作',
          body: el.dataset.body || '这是静态原型，操作不会真正提交。',
          okText: el.dataset.okText || '确认',
          danger: el.dataset.danger === 'true'
        }, () => toast(el.dataset.done || '操作已提交（演示）'));
      });
    });
  }

  /* ============================== 动效 ============================== */
  function countUp(el) {
    const target = parseFloat(el.dataset.count);
    if (isNaN(target)) return;
    const decimals = (el.dataset.count.split('.')[1] || '').length;
    if (STATIC) {
      el.textContent = (el.dataset.prefix || '') + target.toLocaleString('zh-CN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + (el.dataset.suffix || '');
      return;
    }
    const dur = 900;
    const start = performance.now();
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    function frame(now) {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = target * eased;
      el.textContent = prefix + val.toLocaleString('zh-CN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function animateBars() {
    document.querySelectorAll('.bar-fill[data-w]').forEach((b) => {
      const w = b.dataset.w;
      if (STATIC) { b.style.width = w + '%'; return; }
      requestAnimationFrame(() => { b.style.width = w + '%'; });
    });
  }

  function renderDawnScale() {
    document.querySelectorAll('.dawn-scale[data-hours]').forEach((host) => {
      const hours = JSON.parse(host.dataset.hours);
      const nowIndex = parseInt(host.dataset.now || '-1', 10);
      const max = Math.max.apply(null, hours);
      host.innerHTML = hours.map((v, i) => {
        const h = Math.max(3, Math.round((v / max) * 30));
        const cls = i === nowIndex ? 'is-now' : v > max * 0.78 ? 'is-peak' : '';
        return `<i class="${cls}" style="height:${h}px;animation-delay:${i * 14}ms" title="${String(i).padStart(2, '0')}:00 · ${v} 次调用"></i>`;
      }).join('');
    });
  }

  /* ============================== 图表 ============================== */
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function lineChart(host, opts) {
    if (!host) return;
    const data = opts.data || [];
    if (!data.length) return;
    const animate = opts.animate !== false && !STATIC;
    const W = Math.max(300, host.clientWidth || 720), H = opts.height || 220;
    const padL = 42, padR = 14, padT = 14, padB = 26;
    const yMin = opts.yMin || 0;
    const max = Math.max.apply(null, data.map((d) => d.y));
    const span = Math.max(1, max - yMin);
    const stepRaw = span / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(stepRaw)));
    const step = Math.ceil(stepRaw / mag) * mag;
    const niceMax = yMin + step * 4;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const x = (i) => padL + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
    const y = (v) => padT + innerH - ((v - yMin) / (niceMax - yMin)) * innerH;

    let line = '';
    data.forEach((d, i) => { line += (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(d.y).toFixed(1) + ' '; });
    const area = line + `L${x(data.length - 1).toFixed(1)} ${padT + innerH} L${padL} ${padT + innerH} Z`;

    const ticks = 4;
    let grid = '';
    for (let i = 0; i <= ticks; i++) {
      const v = yMin + ((niceMax - yMin) / ticks) * i;
      const yy = y(v);
      grid += `<line class="grid-line" x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}"/>`;
      grid += `<text x="${padL - 8}" y="${yy + 3.5}" text-anchor="end">${opts.compact !== false ? fmtCompact(v) : fmtNum(v)}</text>`;
    }
    const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(W / 92))));
    let xLabels = '';
    data.forEach((d, i) => {
      if (i % labelEvery === 0 || i === data.length - 1) {
        xLabels += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(d.x)}</text>`;
      }
    });

    host.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || '趋势图')}">
        ${grid}
        <path d="${area}" fill="${opts.areaFill || 'rgba(15,154,134,.09)'}"/>
        <path class="series-line ${animate ? 'draw' : ''}" d="${line}" stroke="${opts.color || 'var(--series-3)'}"/>
        <g class="axis">${xLabels}</g>
        <g class="hover" style="display:none">
          <line x1="0" y1="${padT}" x2="0" y2="${padT + innerH}" stroke="${opts.color || 'var(--series-3)'}" stroke-width="1" stroke-dasharray="3 3"/>
          <circle class="dot" r="4.5" fill="${opts.color || 'var(--series-3)'}" cx="0" cy="0"/>
        </g>
        <rect x="${padL}" y="${padT}" width="${innerW}" height="${innerH}" fill="transparent" class="hit"/>
      </svg>
      <div class="chart-tip" role="status"></div>`;

    const svg = host.querySelector('svg');
    const hover = host.querySelector('.hover');
    const tip = host.querySelector('.chart-tip');
    const hit = host.querySelector('.hit');
    hit.addEventListener('mousemove', (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      let idx = Math.round(((px - padL) / innerW) * (data.length - 1));
      idx = Math.max(0, Math.min(data.length - 1, idx));
      const d = data[idx];
      hover.style.display = '';
      hover.querySelector('line').setAttribute('x1', x(idx));
      hover.querySelector('line').setAttribute('x2', x(idx));
      hover.querySelector('circle').setAttribute('cx', x(idx));
      hover.querySelector('circle').setAttribute('cy', y(d.y));
      tip.classList.add('is-on');
      tip.innerHTML = `<div class="t-head">${esc(d.x)}</div>
        <div class="t-row"><span class="t-key"><i style="background:${opts.color || 'var(--series-3)'}"></i>${esc(opts.seriesName || '调用量')}</span><b>${fmtNum(d.y)}</b></div>`;
      const tx = (x(idx) / W) * r.width;
      tip.style.left = Math.min(r.width - 130, Math.max(0, tx - 60)) + 'px';
      tip.style.top = '6px';
    });
    hit.addEventListener('mouseleave', () => {
      hover.style.display = 'none';
      tip.classList.remove('is-on');
    });
  }

  function donutChart(host, opts) {
    if (!host) return;
    const items = opts.items || [];
    const total = items.reduce((s, i) => s + i.value, 0);
    const R = 54, C = 2 * Math.PI * R;
    let offset = 0;
    const arcs = items.map((item, i) => {
      const frac = item.value / total;
      const seg = `<circle r="${R}" cx="66" cy="66" fill="none" stroke="${item.color}" stroke-width="14"
        stroke-dasharray="${(frac * C - 3).toFixed(2)} ${(C - frac * C + 3).toFixed(2)}"
        stroke-dashoffset="${(-offset * C).toFixed(2)}" transform="rotate(-90 66 66)" stroke-linecap="butt"/>`;
      offset += frac;
      return seg;
    }).join('');
    host.innerHTML = `
      <div class="donut-wrap">
        <div class="donut">
          <svg viewBox="0 0 132 132" role="img" aria-label="${esc(opts.label || '占比图')}">
            <circle r="${R}" cx="66" cy="66" fill="none" stroke="var(--surface-3)" stroke-width="14"/>
            ${arcs}
          </svg>
          <div class="donut-center"><b>${esc(opts.centerValue || '')}</b><span>${esc(opts.centerLabel || '')}</span></div>
        </div>
        <div class="donut-legend">
          ${items.map((i) => `<div class="k"><i style="background:${i.color}"></i>${esc(i.name)}<b>${esc(i.display || fmtPct((i.value / total) * 100))}</b></div>`).join('')}
        </div>
      </div>`;
  }

  function sparkline(values, color) {
    const W = 84, H = 24, pad = 2;
    const max = Math.max.apply(null, values), min = Math.min.apply(null, values);
    const pts = values.map((v, i) => {
      const x = pad + (i / (values.length - 1)) * (W - pad * 2);
      const y = H - pad - ((v - min) / (max - min || 1)) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M${pts.join(' L')}" stroke="${color || 'var(--series-3)'}" fill="none" stroke-width="1.5"/></svg>`;
  }

  /* ============================== 初始化 ============================== */
  function init() {
    const pageKey = document.body.dataset.page || 'dashboard';
    const group = groupOfPage(pageKey);
    const user = currentUser();

    if (STATIC) document.documentElement.classList.add('is-static');

    renderRail(group, user);
    renderMenu(group, pageKey, user);
    renderTopbar(group, pageKey, user);

    const pageEl = document.querySelector('.page');
    if (document.body.dataset.perm && !can(document.body.dataset.perm)) {
      if (pageEl) renderForbidden(pageEl, user);
    }

    applyOwnHint();
    applyButtonPermissions();
    renderDawnScale();
    bindRowLinks();
    bindTableFilter();
    bindTabs();
    bindModals();
    bindToastButtons();
    document.querySelectorAll('[data-count]').forEach(countUp);
    animateBars();

    const app = document.querySelector('.app');
    if (app) app.addEventListener('click', (e) => {
      if (e.target === app) app.classList.remove('menu-open');
    });
  }

  window.CGx = {
    icon, can, currentUser, roleKey, withView, toast, confirm,
    fmtNum, fmtMoney, fmtPct, fmtCompact, esc, param, lineChart, donutChart, sparkline,
    init: () => { /* init runs on DOMContentLoaded */ }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
