/* 辰光 Agent 平台 · 原型模拟数据
   仅用于静态原型演示，所有数据均为虚构。 */
(function () {
  'use strict';

  /* ---------------- 当前用户与角色视角 ---------------- */
  const people = {
    super: { id: 1, name: '陈曦', username: 'admin', roleLabel: '超级管理员', roleCode: 'super', isSuperuser: true, dataScope: 'all', permissions: ['*'], avatar: '陈' },
    admin: { id: 2, name: '张伟', username: 'zhangwei', roleLabel: '系统管理员', roleCode: 'admin', isSuperuser: false, dataScope: 'all', permissions: ['dashboard:view', 'user:*', 'role:*', 'permission:list', 'agent:*', 'prompt:*', 'knowledge:*', 'tool:*', 'model:*', 'provider:*', 'conversation:list', 'conversation:read', 'analytics:usage', 'analytics:cost'], avatar: '张' },
    operator: { id: 3, name: '李岩', username: 'liyan', roleLabel: '运营人员', roleCode: 'operator', isSuperuser: false, dataScope: 'own', permissions: ['dashboard:view', 'agent:*', 'prompt:*', 'knowledge:*', 'tool:*', 'model:list', 'provider:list', 'conversation:list', 'conversation:read', 'analytics:usage'], avatar: '李' },
    member: { id: 8, name: '吴俊', username: 'wujun', roleLabel: '普通成员', roleCode: 'member', isSuperuser: false, dataScope: 'none', permissions: [], avatar: '吴' }
  };

  /* ---------------- 工作台 ---------------- */
  const dashboard = {
    greeting: '早上好，陈曦',
    date: '2026 年 12 月 1 日 · 星期二',
    pulse: {
      total: 128406,
      delta: 12.4,
      hours: [18, 12, 9, 7, 6, 8, 14, 26, 48, 62, 71, 66, 58, 64, 79, 88, 76, 69, 74, 83, 92, 81, 66, 48],
      nowIndex: 9,
      successRate: 98.7,
      latency: 1.82,
      activeAgents: 24,
      totalAgents: 31
    },
    series: [
      { date: '11-02', calls: 68200 }, { date: '11-03', calls: 72100 }, { date: '11-04', calls: 69800 },
      { date: '11-05', calls: 76400 }, { date: '11-06', calls: 81200 }, { date: '11-07', calls: 62400 },
      { date: '11-08', calls: 59800 }, { date: '11-09', calls: 81200 }, { date: '11-10', calls: 84600 },
      { date: '11-11', calls: 88300 }, { date: '11-12', calls: 86100 }, { date: '11-13', calls: 90200 },
      { date: '11-14', calls: 74400 }, { date: '11-15', calls: 71200 }, { date: '11-16', calls: 93800 },
      { date: '11-17', calls: 97600 }, { date: '11-18', calls: 100200 }, { date: '11-19', calls: 98400 },
      { date: '11-20', calls: 103600 }, { date: '11-21', calls: 86200 }, { date: '11-22', calls: 81400 },
      { date: '11-23', calls: 106800 }, { date: '11-24', calls: 110400 }, { date: '11-25', calls: 108200 },
      { date: '11-26', calls: 114600 }, { date: '11-27', calls: 117200 }, { date: '11-28', calls: 96200 },
      { date: '11-29', calls: 90800 }, { date: '11-30', calls: 121400 }, { date: '12-01', calls: 128406 }
    ],
    modelUsage: [
      { name: 'GPT-4o', value: 38200, pct: 100 },
      { name: 'Claude Sonnet 4.5', value: 29400, pct: 77 },
      { name: 'DeepSeek-V3', value: 24100, pct: 63 },
      { name: 'Qwen2.5-72B', value: 18600, pct: 49 },
      { name: 'GLM-4', value: 11200, pct: 29 }
    ],
    intent: [
      { name: '业务咨询', value: 46 },
      { name: '故障排查', value: 24 },
      { name: '流程办理', value: 18 },
      { name: '投诉建议', value: 12 }
    ],
    tasks: [
      { id: 1, level: 'warn', title: '模型供应商「Gemini」连接超时 3 次', meta: '今天 09:14 · 供应商监控', href: 'providers.html', action: '去查看' },
      { id: 2, level: 'danger', title: '知识库「合同模板库」有 2 个文档解析失败', meta: '今天 08:52 · 知识库', href: 'knowledge-documents.html?id=2', action: '去处理' },
      { id: 3, level: 'info', title: '运营人员 王芳 的账号已被禁用 7 天', meta: '11-24 10:20 · 用户管理', href: 'users.html', action: '去查看' }
    ],
    activities: [
      { user: '张伟', action: '发布了 Agent', target: '合同审阅助手', version: 'v1.8', time: '10 分钟前' },
      { user: '李岩', action: '上传了文档', target: '产品概览.pdf', version: '产品手册知识库', time: '32 分钟前' },
      { user: '陈曦', action: '调整了角色权限', target: '运营人员', version: '新增 knowledge:upload', time: '1 小时前' },
      { user: '周雨', action: '创建了 Prompt', target: '投诉情绪安抚', version: 'v0.1', time: '2 小时前' },
      { user: '张伟', action: '停用了工具', target: '汇率换算', version: 'http_api', time: '3 小时前' }
    ],
    health: [
      { name: '智能客服助手', calls: 42311, rate: 98.6, state: 'ok' },
      { name: '内部知识问答', calls: 27455, rate: 97.1, state: 'ok' },
      { name: '合同审阅助手', calls: 18204, rate: 96.2, state: 'ok' },
      { name: '数据看板解释器', calls: 3310, rate: 88.7, state: 'warn' },
      { name: '工单分类器', calls: 6120, rate: 92.4, state: 'warn' }
    ]
  };

  /* ---------------- Agent ---------------- */
  const agents = [
    { id: 1, name: '智能客服助手', type: 'chat', status: 'published', model: 'GPT-4o', rate: 98.6, calls: 42311, version: 'v2.3', owner: '陈曦', updated: '2026-11-30 18:20', desc: '面向官网访客的售前咨询与常见问题应答，接入产品手册知识库。', tags: ['客服', 'RAG'], kb: '产品手册知识库', tools: ['网页检索', '工单创建'] },
    { id: 2, name: '合同审阅助手', type: 'rag', status: 'published', model: 'Claude Sonnet 4.5', rate: 96.2, calls: 18204, version: 'v1.8', owner: '张伟', updated: '2026-11-30 15:04', desc: '抽取合同风险条款并给出修改建议，法务团队内部使用。', tags: ['法务', '高风险'], kb: '合同模板库', tools: ['文本摘要'] },
    { id: 3, name: '销售线索评分', type: 'workflow', status: 'published', model: 'DeepSeek-V3', rate: 94.8, calls: 9870, version: 'v1.2', owner: '李岩', updated: '2026-11-29 11:30', desc: '依据客户表单与历史成交记录输出线索评分与跟进建议。', tags: ['销售'], kb: '销售案例库', tools: ['CRM 客户查询'] },
    { id: 4, name: '内部知识问答', type: 'rag', status: 'published', model: 'Qwen2.5-72B', rate: 97.1, calls: 27455, version: 'v3.0', owner: '陈曦', updated: '2026-11-28 09:12', desc: '面向全员的制度、流程与研发规范问答，带引用出处。', tags: ['内部', 'RAG'], kb: '人事制度', tools: ['网页检索'] },
    { id: 5, name: '周报生成器', type: 'chat', status: 'draft', model: 'GLM-4', rate: 0, calls: 0, version: 'v0.4', owner: '王芳', updated: '2026-11-27 17:45', desc: '汇总项目进展并生成周报草稿，尚未发布。', tags: ['效率'], kb: '—', tools: [] },
    { id: 6, name: '工单分类器', type: 'workflow', status: 'published', model: 'DeepSeek-V3', rate: 92.4, calls: 6120, version: 'v1.1', owner: '张伟', updated: '2026-11-27 14:08', desc: '对客服工单自动分类与优先级判定，回写工单系统。', tags: ['客服'], kb: '客服FAQ', tools: ['工单创建'] },
    { id: 7, name: '产品文案创作', type: 'chat', status: 'draft', model: 'Claude Sonnet 4.5', rate: 0, calls: 0, version: 'v0.2', owner: '周雨', updated: '2026-11-26 16:22', desc: '依据卖点生成多渠道营销文案，支持语气风格切换。', tags: ['营销'], kb: '—', tools: [] },
    { id: 8, name: '数据看板解释器', type: 'rag', status: 'offline', model: 'Qwen2.5-72B', rate: 88.7, calls: 3310, version: 'v1.0', owner: '李岩', updated: '2026-11-25 10:40', desc: '将指标波动转化为业务解读，已下线等待指标口径统一。', tags: ['分析'], kb: '产品手册知识库', tools: [] },
    { id: 9, name: '招聘简历筛选', type: 'workflow', status: 'published', model: 'GPT-4o', rate: 95.3, calls: 4480, version: 'v1.5', owner: '陈曦', updated: '2026-11-24 09:05', desc: '解析简历并与岗位画像匹配，输出结构化评分。', tags: ['HR'], kb: '人事制度', tools: [] },
    { id: 10, name: '差旅政策问答', type: 'rag', status: 'published', model: 'GLM-4', rate: 96.8, calls: 7020, version: 'v1.3', owner: '徐雯', updated: '2026-11-22 15:30', desc: '解答差旅报销标准与审批流程，引用制度原文。', tags: ['内部', 'RAG'], kb: '人事制度', tools: [] },
    { id: 11, name: '代码评审助手', type: 'chat', status: 'draft', model: 'DeepSeek-V3', rate: 0, calls: 0, version: 'v0.6', owner: '吴俊', updated: '2026-11-21 20:10', desc: '对 PR 做风格与风险检查，输出评审意见。', tags: ['研发'], kb: '研发规范', tools: [] },
    { id: 12, name: '客户投诉摘要', type: 'chat', status: 'published', model: 'Claude Sonnet 4.5', rate: 93.9, calls: 5230, version: 'v2.0', owner: '周雨', updated: '2026-11-20 13:36', desc: '汇总多渠道投诉内容，提取诉求与情绪强度。', tags: ['客服'], kb: '客服FAQ', tools: ['文本摘要'] }
  ];

  const agentVersions = [
    { version: 'v2.3', current: true, note: '补充退款政策问答，调整兜底话术', author: '陈曦', time: '2026-11-30 18:20', calls: 8420 },
    { version: 'v2.2', current: false, note: '接入网页检索工具', author: '陈曦', time: '2026-11-18 11:02', calls: 12640 },
    { version: 'v2.1', current: false, note: '知识库召回阈值 0.72 → 0.68', author: '张伟', time: '2026-11-06 16:40', calls: 9830 },
    { version: 'v2.0', current: false, note: '升级至 GPT-4o，重写系统提示词', author: '陈曦', time: '2026-10-22 09:18', calls: 11420 }
  ];

  const agentConfig = {
    systemPrompt: '你是辰光科技的智能客服助手。回答需基于知识库检索结果，不确定时明确说明并引导用户转人工。语气专业、简洁，单次回答不超过 200 字。',
    temperature: 0.3,
    topP: 0.9,
    maxTokens: 1024,
    ragEnabled: true,
    ragTopK: 4,
    threshold: 0.68,
    tools: ['网页检索', '工单创建']
  };

  /* ---------------- 模型 / 供应商 ---------------- */
  const models = [
    { id: 1, name: 'GPT-4o', modelId: 'gpt-4o-2024-11', provider: 'OpenAI', caps: ['对话', '视觉', '函数调用'], ctx: '128K', priceIn: 2.5, priceOut: 10, status: 'active', isDefault: true, calls7d: 38200 },
    { id: 2, name: 'Claude Sonnet 4.5', modelId: 'claude-sonnet-4-5', provider: 'Anthropic', caps: ['对话', '视觉', '长文本'], ctx: '200K', priceIn: 3, priceOut: 15, status: 'active', isDefault: false, calls7d: 29400 },
    { id: 3, name: 'DeepSeek-V3', modelId: 'deepseek-chat', provider: '深度求索', caps: ['对话', '函数调用'], ctx: '64K', priceIn: 0.27, priceOut: 1.1, status: 'active', isDefault: false, calls7d: 24100 },
    { id: 4, name: 'Qwen2.5-72B', modelId: 'qwen2.5-72b-instruct', provider: '阿里云百炼', caps: ['对话', '中文'], ctx: '128K', priceIn: 0.55, priceOut: 2.2, status: 'active', isDefault: false, calls7d: 18600 },
    { id: 5, name: 'GLM-4', modelId: 'glm-4-plus', provider: '智谱AI', caps: ['对话', '中文'], ctx: '128K', priceIn: 0.7, priceOut: 0.7, status: 'active', isDefault: false, calls7d: 11200 },
    { id: 6, name: 'Doubao-pro-32k', modelId: 'doubao-pro-32k', provider: '火山引擎', caps: ['对话'], ctx: '32K', priceIn: 0.11, priceOut: 0.28, status: 'active', isDefault: false, calls7d: 4740 },
    { id: 7, name: 'Gemini 1.5 Pro', modelId: 'gemini-1.5-pro', provider: 'OpenAI', caps: ['对话', '视觉'], ctx: '1M', priceIn: 1.25, priceOut: 5, status: 'inactive', isDefault: false, calls7d: 0 },
    { id: 8, name: 'Llama-3.1-70B', modelId: 'llama-3.1-70b', provider: '自建部署', caps: ['对话'], ctx: '128K', priceIn: 0, priceOut: 0, status: 'inactive', isDefault: false, calls7d: 0 }
  ];

  const providers = [
    { id: 1, name: 'OpenAI', type: 'official', endpoint: 'https://api.openai.com/v1', models: 2, status: 'ok', latency: 620, updated: '2026-11-28' },
    { id: 2, name: 'Anthropic', type: 'official', endpoint: 'https://api.anthropic.com', models: 1, status: 'ok', latency: 780, updated: '2026-11-28' },
    { id: 3, name: '深度求索', type: 'official', endpoint: 'https://api.deepseek.com', models: 1, status: 'ok', latency: 410, updated: '2026-11-27' },
    { id: 4, name: '阿里云百炼', type: 'official', endpoint: 'https://dashscope.aliyuncs.com', models: 1, status: 'ok', latency: 530, updated: '2026-11-26' },
    { id: 5, name: '智谱AI', type: 'official', endpoint: 'https://open.bigmodel.cn/api/paas/v4', models: 1, status: 'ok', latency: 560, updated: '2026-11-25' },
    { id: 6, name: '火山引擎', type: 'official', endpoint: 'https://ark.cn-beijing.volces.com/api/v3', models: 1, status: 'timeout', latency: 3200, updated: '2026-11-24' }
  ];

  /* ---------------- Prompt ---------------- */
  const prompts = [
    { id: 1, name: '客服意图识别', category: '客服', status: 'published', version: 'v3.2', usage: 42311, owner: '陈曦', updated: '2026-11-30', tags: ['分类', '意图'], vars: 2, desc: '将用户输入归入 12 类意图并输出置信度。' },
    { id: 2, name: '合同风险条款抽取', category: '法务', status: 'published', version: 'v2.0', usage: 18204, owner: '张伟', updated: '2026-11-29', tags: ['抽取', '法务'], vars: 3, desc: '识别付款、违约、管辖等高风险条款并给出等级。' },
    { id: 3, name: '商品卖点提炼', category: '营销', status: 'published', version: 'v1.4', usage: 8610, owner: '周雨', updated: '2026-11-28', tags: ['营销'], vars: 4, desc: '从商品参数中提炼面向不同人群的卖点。' },
    { id: 4, name: '工单摘要', category: '客服', status: 'published', version: 'v1.1', usage: 6120, owner: '张伟', updated: '2026-11-27', tags: ['摘要'], vars: 2, desc: '压缩长工单为 3 句以内的摘要与待办。' },
    { id: 5, name: '会议纪要结构化', category: '效率', status: 'published', version: 'v2.3', usage: 3940, owner: '徐雯', updated: '2026-11-26', tags: ['摘要', '结构化'], vars: 3, desc: '将会议记录转为决议、待办、风险三部分。' },
    { id: 6, name: '简历要点提取', category: 'HR', status: 'published', version: 'v1.6', usage: 4480, owner: '陈曦', updated: '2026-11-24', tags: ['抽取', 'HR'], vars: 3, desc: '提取教育、经历、技能与岗位匹配点。' },
    { id: 7, name: '投诉情绪安抚', category: '客服', status: 'draft', version: 'v0.1', usage: 0, owner: '周雨', updated: '2026-11-22', tags: ['客服'], vars: 2, desc: '按情绪等级生成安抚话术，等待法务审核。' },
    { id: 8, name: '多轮澄清模板', category: '客服', status: 'published', version: 'v1.0', usage: 7320, owner: '李岩', updated: '2026-11-20', tags: ['对话'], vars: 1, desc: '信息不足时逐项澄清，避免一次追问过多。' },
    { id: 9, name: '知识库问答兜底', category: '研发', status: 'published', version: 'v2.1', usage: 15700, owner: '陈曦', updated: '2026-11-18', tags: ['RAG'], vars: 4, desc: '检索命中不足时给出边界说明与转人工引导。' },
    { id: 10, name: 'SEO 标题生成', category: '营销', status: 'draft', version: 'v0.3', usage: 0, owner: '周雨', updated: '2026-11-15', tags: ['营销', 'SEO'], vars: 3, desc: '按关键词生成 10 条候选标题并标注字数。' }
  ];

  const promptVersions = [
    { version: 'v2.0', current: true, note: '增加违约条款分级与修改建议字段', author: '张伟', time: '2026-11-29 10:12', usage: 6200 },
    { version: 'v1.2', current: false, note: '补充管辖地识别规则', author: '张伟', time: '2026-11-10 14:40', usage: 8100 },
    { version: 'v1.1', current: false, note: '输出改为 JSON，便于下游解析', author: '陈曦', time: '2026-10-28 09:26', usage: 3900 },
    { version: 'v1.0', current: false, note: '初版：付款条款与违约责任抽取', author: '张伟', time: '2026-10-12 16:05', usage: 5200 }
  ];

  /* ---------------- 知识库 ---------------- */
  const knowledgeBases = [
    { id: 1, name: '产品手册知识库', docs: 128, segments: 2840, status: 'ready', embedding: 'bge-m3', owner: '陈曦', updated: '2026-11-30 18:20', size: '246 MB', chunk: '512 / 64' },
    { id: 2, name: '合同模板库', docs: 64, segments: 1420, status: 'warning', embedding: 'text-embedding-3-large', owner: '张伟', updated: '2026-11-30 08:52', size: '92 MB', chunk: '800 / 100' },
    { id: 3, name: '客服FAQ', docs: 212, segments: 5160, status: 'ready', embedding: 'bge-m3', owner: '李岩', updated: '2026-11-29 16:10', size: '58 MB', chunk: '384 / 48' },
    { id: 4, name: '人事制度', docs: 48, segments: 980, status: 'ready', embedding: 'bge-m3', owner: '徐雯', updated: '2026-11-28 11:04', size: '31 MB', chunk: '512 / 64' },
    { id: 5, name: '研发规范', docs: 96, segments: 2210, status: 'processing', embedding: 'bge-m3', owner: '吴俊', updated: '2026-11-28 09:30', size: '74 MB', chunk: '512 / 64' },
    { id: 6, name: '销售案例库', docs: 37, segments: 760, status: 'ready', embedding: 'text-embedding-3-large', owner: '李岩', updated: '2026-11-25 15:22', size: '45 MB', chunk: '512 / 64' }
  ];

  const documents = [
    { id: 1, kb: 1, name: '产品概览.pdf', type: 'PDF', size: '4.2 MB', segments: 128, status: 'ready', uploaded: '2026-11-30 18:20' },
    { id: 2, kb: 1, name: '部署指南_v3.docx', type: 'DOCX', size: '1.8 MB', segments: 86, status: 'ready', uploaded: '2026-11-30 17:02' },
    { id: 3, kb: 1, name: 'API 参考手册.md', type: 'MD', size: '640 KB', segments: 214, status: 'ready', uploaded: '2026-11-29 14:35' },
    { id: 4, kb: 1, name: '常见问题.xlsx', type: 'XLSX', size: '220 KB', segments: 0, status: 'processing', uploaded: '2026-11-29 11:10' },
    { id: 5, kb: 1, name: '版本发布说明.pdf', type: 'PDF', size: '980 KB', segments: 0, status: 'failed', uploaded: '2026-11-28 16:48', error: '解析失败：PDF 加密或损坏' },
    { id: 6, kb: 1, name: '计费规则说明.pdf', type: 'PDF', size: '1.1 MB', segments: 64, status: 'ready', uploaded: '2026-11-27 10:20' },
    { id: 7, kb: 1, name: '接入流程图.png', type: 'PNG', size: '2.4 MB', segments: 0, status: 'failed', uploaded: '2026-11-26 09:14', error: '图片未开启 OCR' },
    { id: 8, kb: 1, name: '服务等级协议.pdf', type: 'PDF', size: '780 KB', segments: 42, status: 'ready', uploaded: '2026-11-25 15:06' }
  ];

  const segments = [
    { id: 1, doc: '产品概览.pdf', content: '辰光 Agent 平台提供 Agent 全生命周期管理、知识库问答（RAG）、Prompt 工程、模型接入与工具编排能力，支持企业私有化部署。', words: 58, hits: 1240, updated: '2026-11-30' },
    { id: 2, doc: '产品概览.pdf', content: '平台采用前后端分离架构，后端基于 FastAPI 异步框架，前端基于 React 与 Vite，数据层支持 SQLite 与 MySQL。', words: 54, hits: 982, updated: '2026-11-30' },
    { id: 3, doc: '部署指南_v3.docx', content: '本地开发环境无需 Docker：默认使用 SQLite 文件数据库与内存缓存，执行 start.bat 即可完成建库、迁移与前后端启动。', words: 62, hits: 764, updated: '2026-11-30' },
    { id: 4, doc: '部署指南_v3.docx', content: '生产环境建议使用 MySQL 8 与 Redis，并通过 docker-compose 启动 MinIO 作为知识库文档的对象存储。', words: 51, hits: 690, updated: '2026-11-30' },
    { id: 5, doc: 'API 参考手册.md', content: '所有受保护接口需在 Authorization 头中携带 Bearer Token。未认证请求返回 HTTP 401，业务码 40100。', words: 46, hits: 655, updated: '2026-11-29' },
    { id: 6, doc: 'API 参考手册.md', content: '权限码格式为「资源:动作」，例如 agent:create。通配符 agent:* 表示该资源全部动作，仅系统内置管理员角色持有 *。', words: 53, hits: 612, updated: '2026-11-29' },
    { id: 7, doc: 'API 参考手册.md', content: '列表接口的分页参数为 page 与 page_size，响应体统一为 code、message、data，其中 data 包含 items、total、page、page_size。', words: 55, hits: 588, updated: '2026-11-29' },
    { id: 8, doc: '计费规则说明.pdf', content: '模型调用按输入与输出 Token 分别计费，费用按供应商结算价每日汇总，支持按 Agent、模型、部门三个维度查看。', words: 52, hits: 470, updated: '2026-11-27' },
    { id: 9, doc: '服务等级协议.pdf', content: '平台承诺月度可用性 99.9%，单次请求 P95 时延不超过 3 秒；超出部分按月度费用的 10% 进行补偿。', words: 49, hits: 402, updated: '2026-11-25' },
    { id: 10, doc: '服务等级协议.pdf', content: '故障响应等级分为 P0–P3，P0 故障 15 分钟内响应、2 小时内恢复，并在事后 3 个工作日内提供复盘报告。', words: 50, hits: 388, updated: '2026-11-25' }
  ];

  const retrievalResults = [
    { score: 0.912, kb: '产品手册知识库', doc: 'API 参考手册.md', content: '权限码格式为「资源:动作」，例如 agent:create。通配符 agent:* 表示该资源全部动作……' },
    { score: 0.874, kb: '产品手册知识库', doc: '产品概览.pdf', content: '辰光 Agent 平台提供 Agent 全生命周期管理、知识库问答（RAG）、Prompt 工程……' },
    { score: 0.803, kb: '产品手册知识库', doc: '部署指南_v3.docx', content: '生产环境建议使用 MySQL 8 与 Redis，并通过 docker-compose 启动 MinIO……' },
    { score: 0.742, kb: '产品手册知识库', doc: '计费规则说明.pdf', content: '模型调用按输入与输出 Token 分别计费，费用按供应商结算价每日汇总……' }
  ];

  /* ---------------- 工具 ---------------- */
  const tools = [
    { id: 1, name: '网页检索', type: 'builtin', status: 'active', calls: 38420, rate: 99.1, latency: 820, owner: '—', desc: '检索公开网页并返回摘要片段，内置工具，全平台共享。', updated: '2026-11-20' },
    { id: 2, name: '天气查询', type: 'builtin', status: 'active', calls: 5210, rate: 99.6, latency: 210, owner: '—', desc: '查询城市天气与未来 3 天预报。', updated: '2026-10-18' },
    { id: 3, name: '计算器', type: 'builtin', status: 'active', calls: 9180, rate: 100, latency: 12, owner: '—', desc: '安全执行四则运算与常用数学函数。', updated: '2026-09-30' },
    { id: 4, name: 'CRM 客户查询', type: 'http_api', status: 'active', calls: 6840, rate: 97.4, latency: 460, owner: '李岩', desc: '按客户编号或手机号查询 CRM 中的客户档案与订单。', updated: '2026-11-28' },
    { id: 5, name: '工单创建', type: 'http_api', status: 'active', calls: 4120, rate: 96.2, latency: 380, owner: '张伟', desc: '在工单系统中创建工单并返回工单号。', updated: '2026-11-27' },
    { id: 6, name: '汇率换算', type: 'http_api', status: 'inactive', calls: 1280, rate: 92.8, latency: 640, owner: '张伟', desc: '每日汇率换算，供应商接口不稳定，已停用。', updated: '2026-11-25' },
    { id: 7, name: '文本摘要', type: 'custom_function', status: 'active', calls: 12640, rate: 98.2, latency: 950, owner: '陈曦', desc: '调用平台内置摘要模型压缩长文本。', updated: '2026-11-22' },
    { id: 8, name: '邮件发送', type: 'http_api', status: 'active', calls: 2240, rate: 95.1, latency: 1120, owner: '徐雯', desc: '通过企业邮箱发送标准模板邮件。', updated: '2026-11-18' }
  ];

  const toolDetail = {
    params: [
      { name: 'customer_id', type: 'string', required: true, desc: '客户编号，例如 C-10293' },
      { name: 'include_orders', type: 'boolean', required: false, desc: '是否返回最近订单，默认 false' }
    ],
    response: '{\n  "customer_id": "C-10293",\n  "name": "杭州某科技有限公司",\n  "level": "A",\n  "owner": "李岩",\n  "orders": [\n    { "id": "SO-88213", "amount": 128000, "status": "已回款" }\n  ]\n}'
  };

  /* ---------------- 对话日志 ---------------- */
  const conversations = [
    { id: 1, agent: '智能客服助手', user: '访客-8821', channel: 'Web', turns: 6, tokens: 3420, latency: 1.6, status: 'success', satisfied: 'good', time: '2026-12-01 09:42' },
    { id: 2, agent: '内部知识问答', user: '徐雯', channel: 'Web', turns: 3, tokens: 1810, latency: 1.2, status: 'success', satisfied: 'good', time: '2026-12-01 09:31' },
    { id: 3, agent: '合同审阅助手', user: '张伟', channel: 'API', turns: 2, tokens: 6240, latency: 4.8, status: 'success', satisfied: 'none', time: '2026-12-01 09:18' },
    { id: 4, agent: '智能客服助手', user: '访客-7710', channel: '企业微信', turns: 9, tokens: 5120, latency: 2.1, status: 'success', satisfied: 'bad', time: '2026-12-01 09:05' },
    { id: 5, agent: '工单分类器', user: '系统调用', channel: 'API', turns: 1, tokens: 640, latency: 0.6, status: 'success', satisfied: 'none', time: '2026-12-01 08:58' },
    { id: 6, agent: '数据看板解释器', user: '李岩', channel: 'Web', turns: 4, tokens: 2210, latency: 3.2, status: 'failed', satisfied: 'none', time: '2026-12-01 08:44', error: '模型超时（30s）' },
    { id: 7, agent: '差旅政策问答', user: '周雨', channel: 'Web', turns: 3, tokens: 1580, latency: 1.4, status: 'success', satisfied: 'good', time: '2026-12-01 08:30' },
    { id: 8, agent: '销售线索评分', user: '系统调用', channel: 'API', turns: 1, tokens: 980, latency: 0.9, status: 'success', satisfied: 'none', time: '2026-12-01 08:12' },
    { id: 9, agent: '智能客服助手', user: '访客-6612', channel: 'Web', turns: 7, tokens: 4010, latency: 1.9, status: 'success', satisfied: 'good', time: '2026-12-01 07:56' },
    { id: 10, agent: '招聘简历筛选', user: '陈曦', channel: 'Web', turns: 2, tokens: 5160, latency: 3.8, status: 'success', satisfied: 'none', time: '2026-12-01 07:40' },
    { id: 11, agent: '客户投诉摘要', user: '周雨', channel: 'Web', turns: 2, tokens: 2280, latency: 2.6, status: 'success', satisfied: 'good', time: '2026-11-30 18:22' },
    { id: 12, agent: '智能客服助手', user: '访客-5530', channel: 'Web', turns: 4, tokens: 2640, latency: 1.7, status: 'success', satisfied: 'none', time: '2026-11-30 18:04' }
  ];

  const conversationDetail = {
    id: 1,
    agent: '智能客服助手',
    version: 'v2.3',
    user: '访客-8821',
    channel: 'Web',
    ip: '116.62.18.44',
    tokens: 3420,
    cost: 0.148,
    latency: 1.6,
    time: '2026-12-01 09:42:16',
    turns: [
      { role: 'user', time: '09:42:16', text: '你们支持私有化部署吗？大概什么价格？', tokens: 18 },
      { role: 'assistant', time: '09:42:18', text: '支持私有化部署。标准版按年授权，包含 50 万次调用额度；如需完全离线部署，可选用企业版。具体报价需要根据部署规模评估，我可以帮您转接售前顾问。', tokens: 246, citations: [{ doc: '产品概览.pdf', seg: '#12' }] },
      { role: 'user', time: '09:42:40', text: '那知识库文档会上传到你们服务器吗？', tokens: 22 },
      { role: 'assistant', time: '09:42:42', text: '私有化部署下，知识库文档存储在您自己的对象存储（如 MinIO）中，平台不会回传文档内容；仅授权校验需要联网。', tokens: 312, citations: [{ doc: '部署指南_v3.docx', seg: '#04' }] },
      { role: 'user', time: '09:43:10', text: '好的，帮我转售前吧', tokens: 12 },
      { role: 'assistant', time: '09:43:11', text: '已为您登记转接，售前顾问会在 10 分钟内通过您预留的手机号联系您。', tokens: 96 }
    ],
    trace: [
      { step: '接收消息', time: '09:42:16', cost: '—', detail: 'channel=web · session=s-88213' },
      { step: '意图识别', time: '09:42:16', cost: '64 ms', detail: 'intent=私有化咨询 · confidence=0.94' },
      { step: '知识检索', time: '09:42:17', cost: '182 ms', detail: 'top_k=4 · 命中 4 段 · 最高分 0.91' },
      { step: 'Prompt 组装', time: '09:42:17', cost: '12 ms', detail: 'template=知识库问答兜底 v2.1 · tokens=1840' },
      { step: '模型调用', time: '09:42:18', cost: '1180 ms', detail: 'model=GPT-4o · prompt=1840 · completion=246' },
      { step: '响应返回', time: '09:42:18', cost: '8 ms', detail: '总耗时 1.6s · 引用 1 处' }
    ]
  };

  /* ---------------- 数据统计 ---------------- */
  const analytics = {
    usage: {
      totalCalls: 128406,
      tokens: 46280100,
      avgLatency: 1.82,
      errorRate: 1.3,
      series: dashboard.series.map((d, i) => ({ date: d.date, calls: d.calls, tokens: d.calls * (310 + (i % 7) * 18) })),
      byAgent: [
        { name: '智能客服助手', calls: 42311, tokens: 15200000, pct: 100 },
        { name: '内部知识问答', calls: 27455, tokens: 9860000, pct: 65 },
        { name: '合同审阅助手', calls: 18204, tokens: 8120000, pct: 43 },
        { name: '销售线索评分', calls: 9870, tokens: 2140000, pct: 23 },
        { name: '差旅政策问答', calls: 7020, tokens: 1680000, pct: 17 }
      ]
    },
    cost: {
      total: 2864.32,
      budget: 4000,
      delta: 8.6,
      byModel: [
        { name: 'GPT-4o', value: 1186.4, pct: 100, color: 'var(--series-1)' },
        { name: 'Claude Sonnet 4.5', value: 892.1, pct: 75, color: 'var(--series-2)' },
        { name: 'DeepSeek-V3', value: 364.8, pct: 31, color: 'var(--series-3)' },
        { name: 'Qwen2.5-72B', value: 286.5, pct: 24, color: 'var(--series-4)' },
        { name: 'GLM-4', value: 134.5, pct: 11, color: 'var(--ink-faint)' }
      ],
      daily: [82, 88, 76, 91, 104, 96, 68, 64, 92, 98, 106, 101, 99, 78, 72, 108, 114, 116, 110, 118, 88, 84, 121, 126, 119, 130, 133, 98, 92, 138],
      byAgent: [
        { name: '智能客服助手', value: 1120.4, pct: 100 },
        { name: '合同审阅助手', value: 706.8, pct: 63 },
        { name: '内部知识问答', value: 512.2, pct: 46 },
        { name: '招聘简历筛选', value: 268.6, pct: 24 },
        { name: '销售线索评分', value: 148.9, pct: 13 }
      ]
    },
    evaluation: {
      overall: 94.6,
      dimensions: [
        { name: '回答准确性', value: 96.2 },
        { name: '引用可追溯', value: 98.1 },
        { name: '任务完成率', value: 91.4 },
        { name: '语气得体度', value: 95.3 },
        { name: '响应时延达标', value: 92.8 }
      ],
      byAgent: [
        { name: '智能客服助手', rate: 97.2, samples: 4820, trend: 1.2 },
        { name: '内部知识问答', rate: 96.4, samples: 3120, trend: 0.8 },
        { name: '合同审阅助手', rate: 94.1, samples: 1260, trend: -0.4 },
        { name: '客户投诉摘要', rate: 92.8, samples: 980, trend: 2.1 },
        { name: '工单分类器', rate: 90.6, samples: 1460, trend: -1.3 }
      ],
      badCases: [
        { id: 'C-2291', agent: '工单分类器', issue: '优先级误判：P1 标为 P3', time: '2026-12-01 08:58' },
        { id: 'C-2288', agent: '数据看板解释器', issue: '指标口径解释与文档不一致', time: '2026-12-01 08:44' },
        { id: 'C-2280', agent: '合同审阅助手', issue: '漏检自动续约条款', time: '2026-11-30 17:20' }
      ]
    }
  };

  /* ---------------- 用户 / 角色 / 权限 ---------------- */
  const users = [
    { id: 1, name: '陈曦', username: 'admin', email: 'admin@chenguang.ai', roles: ['管理员'], active: true, superuser: true, last: '2026-12-01 08:42', created: '2026-03-19' },
    { id: 2, name: '张伟', username: 'zhangwei', email: 'zhangwei@chenguang.ai', roles: ['管理员'], active: true, superuser: false, last: '2026-12-01 09:10', created: '2026-03-22' },
    { id: 3, name: '李岩', username: 'liyan', email: 'liyan@chenguang.ai', roles: ['运营人员'], active: true, superuser: false, last: '2026-12-01 09:31', created: '2026-04-08' },
    { id: 4, name: '王芳', username: 'wangfang', email: 'wangfang@chenguang.ai', roles: ['运营人员'], active: false, superuser: false, last: '2026-11-21 16:02', created: '2026-04-15' },
    { id: 5, name: '赵磊', username: 'zhaolei', email: 'zhaolei@chenguang.ai', roles: ['访客'], active: true, superuser: false, last: '2026-11-30 14:20', created: '2026-05-09' },
    { id: 6, name: '孙琪', username: 'sunqi', email: 'sunqi@chenguang.ai', roles: ['审计员'], active: true, superuser: false, last: '2026-11-30 10:05', created: '2026-05-12' },
    { id: 7, name: '周雨', username: 'zhouyu', email: 'zhouyu@chenguang.ai', roles: ['运营人员'], active: true, superuser: false, last: '2026-11-29 18:44', created: '2026-06-03' },
    { id: 8, name: '吴俊', username: 'wujun', email: 'wujun@chenguang.ai', roles: [], active: true, superuser: false, last: '2026-11-28 09:12', created: '2026-11-20' },
    { id: 9, name: '徐雯', username: 'xuwen', email: 'xuwen@chenguang.ai', roles: ['运营人员'], active: true, superuser: false, last: '2026-11-27 15:36', created: '2026-06-18' },
    { id: 10, name: '何涛', username: 'hetao', email: 'hetao@chenguang.ai', roles: ['访客'], active: false, superuser: false, last: '2026-11-10 11:18', created: '2026-07-02' }
  ];

  const roles = [
    { id: 1, code: 'admin', name: '管理员', desc: '系统内置角色，拥有全部权限，权限集锁定', scope: 'all', system: true, users: 2, perms: 65 },
    { id: 2, code: 'operator', name: '运营人员', desc: '管理本人创建的业务资产，模型与供应商只读', scope: 'own', system: false, users: 5, perms: 22 },
    { id: 3, code: 'auditor', name: '审计员', desc: '查看用户、角色与审计日志，不可修改数据', scope: 'all', system: false, users: 1, perms: 6 },
    { id: 4, code: 'viewer', name: '访客', desc: '只读查看业务模块列表。', scope: 'own', system: false, users: 2, perms: 6 },
    { id: 5, code: 'member', name: '普通成员', desc: '无业务权限，仅可访问个人中心。', scope: 'none', system: false, users: 0, perms: 0 }
  ];

  const permissionDefs = [
    { resource: '工作台', code: 'dashboard:view', name: '查看工作台', desc: '访问首页数据大盘', level: 'P0' },
    { resource: '用户', code: 'user:list', name: '查看用户', desc: '用户列表、详情与角色查询', level: 'P0' },
    { resource: '用户', code: 'user:create', name: '创建用户', desc: '新建账号', level: 'P0' },
    { resource: '用户', code: 'user:update', name: '修改用户', desc: '修改基础信息、启用或禁用', level: 'P0' },
    { resource: '用户', code: 'user:delete', name: '删除用户', desc: '删除账号，受保护规则约束', level: 'P0' },
    { resource: '用户', code: 'user:reset-password', name: '重置用户密码', desc: '管理员重置他人密码', level: 'P0' },
    { resource: '用户', code: 'user:assign-role', name: '分配用户角色', desc: '修改用户角色集合', level: 'P0' },
    { resource: '角色', code: 'role:list', name: '查看角色', desc: '角色列表与详情', level: 'P0' },
    { resource: '角色', code: 'role:create', name: '创建角色', desc: '新建自定义角色', level: 'P0' },
    { resource: '角色', code: 'role:update', name: '修改角色', desc: '修改名称、描述与数据范围', level: 'P0' },
    { resource: '角色', code: 'role:delete', name: '删除角色', desc: '删除未被引用的自定义角色', level: 'P0' },
    { resource: '角色', code: 'role:assign-permission', name: '分配角色权限', desc: '修改角色权限集合', level: 'P0' },
    { resource: '权限', code: 'permission:list', name: '查看权限', desc: '权限目录查询', level: 'P0' },
    { resource: '权限', code: 'permission:create', name: '创建权限', desc: '手工新增权限码', level: 'P2' },
    { resource: '权限', code: 'permission:update', name: '修改权限', desc: '修改权限名称与描述', level: 'P2' },
    { resource: '权限', code: 'permission:delete', name: '删除权限', desc: '删除未被引用的权限', level: 'P2' },
    { resource: 'Agent', code: 'agent:list', name: '查看 Agent', desc: '列表、详情、版本列表', level: 'P0' },
    { resource: 'Agent', code: 'agent:create', name: '创建 Agent', desc: '新建 Agent', level: 'P0' },
    { resource: 'Agent', code: 'agent:update', name: '编辑 Agent', desc: '修改配置', level: 'P0' },
    { resource: 'Agent', code: 'agent:delete', name: '删除 Agent', desc: '删除 Agent', level: 'P0' },
    { resource: 'Agent', code: 'agent:publish', name: '发布 / 下线 Agent', desc: '启停与发布', level: 'P0' },
    { resource: 'Agent', code: 'agent:rollback', name: '回滚 Agent 版本', desc: '版本回滚', level: 'P0' },
    { resource: 'Agent', code: 'agent:test', name: '测试 Agent', desc: '调试对话（接口待建）', level: 'P1' },
    { resource: 'Agent', code: 'agent:monitor', name: '查看 Agent 监控', desc: '运行监控（接口待建）', level: 'P1' },
    { resource: 'Prompt', code: 'prompt:list', name: '查看 Prompt', desc: '列表、详情、版本', level: 'P0' },
    { resource: 'Prompt', code: 'prompt:create', name: '创建 Prompt', desc: '新建模板', level: 'P0' },
    { resource: 'Prompt', code: 'prompt:update', name: '编辑 Prompt', desc: '修改内容', level: 'P0' },
    { resource: 'Prompt', code: 'prompt:delete', name: '删除 Prompt', desc: '删除模板', level: 'P0' },
    { resource: 'Prompt', code: 'prompt:publish', name: '发布 Prompt', desc: '发布版本', level: 'P0' },
    { resource: 'Prompt', code: 'prompt:rollback', name: '回滚 Prompt 版本', desc: '版本回滚', level: 'P0' },
    { resource: 'Prompt', code: 'prompt:test', name: '测试 Prompt', desc: '变量渲染与调试（接口待建）', level: 'P1' },
    { resource: '知识库', code: 'knowledge:list', name: '查看知识库', desc: '知识库、文档、分段查询', level: 'P0' },
    { resource: '知识库', code: 'knowledge:create', name: '创建知识库', desc: '新建知识库', level: 'P0' },
    { resource: '知识库', code: 'knowledge:update', name: '编辑知识库', desc: '修改配置、重试文档', level: 'P0' },
    { resource: '知识库', code: 'knowledge:delete', name: '删除知识库', desc: '删除知识库及文档', level: 'P0' },
    { resource: '知识库', code: 'knowledge:upload', name: '上传文档', desc: '上传与删除文档', level: 'P0' },
    { resource: '知识库', code: 'knowledge:retrieval-test', name: '检索测试', desc: '召回测试', level: 'P0' },
    { resource: '知识库', code: 'knowledge:reindex', name: '重建索引', desc: '重新向量化（接口待建）', level: 'P1' },
    { resource: '工具', code: 'tool:list', name: '查看工具', desc: '列表与详情', level: 'P0' },
    { resource: '工具', code: 'tool:create', name: '创建工具', desc: '注册工具', level: 'P0' },
    { resource: '工具', code: 'tool:update', name: '编辑工具', desc: '修改配置', level: 'P0' },
    { resource: '工具', code: 'tool:delete', name: '删除工具', desc: '删除工具', level: 'P0' },
    { resource: '工具', code: 'tool:test', name: '测试工具', desc: '参数调试', level: 'P0' },
    { resource: '模型', code: 'model:list', name: '查看模型', desc: '模型列表与详情', level: 'P0' },
    { resource: '模型', code: 'model:create', name: '创建模型', desc: '新增模型', level: 'P0' },
    { resource: '模型', code: 'model:update', name: '编辑模型', desc: '修改参数', level: 'P0' },
    { resource: '模型', code: 'model:delete', name: '删除模型', desc: '删除模型', level: 'P0' },
    { resource: '模型', code: 'model:test', name: '测试模型连接', desc: '连通性测试（接口待建）', level: 'P1' },
    { resource: '供应商', code: 'provider:list', name: '查看供应商', desc: '供应商列表', level: 'P0' },
    { resource: '供应商', code: 'provider:create', name: '创建供应商', desc: '新增供应商', level: 'P0' },
    { resource: '供应商', code: 'provider:update', name: '编辑供应商', desc: '修改配置', level: 'P0' },
    { resource: '供应商', code: 'provider:delete', name: '删除供应商', desc: '删除供应商', level: 'P0' },
    { resource: '供应商', code: 'provider:test', name: '测试供应商连接', desc: '连通性测试', level: 'P0' },
    { resource: '对话', code: 'conversation:list', name: '查看对话列表', desc: '对话检索', level: 'P1' },
    { resource: '对话', code: 'conversation:read', name: '查看对话详情', desc: '消息与链路追踪', level: 'P1' },
    { resource: '对话', code: 'conversation:export', name: '导出对话', desc: '导出数据', level: 'P1' },
    { resource: '对话', code: 'conversation:annotate', name: '标注对话', desc: '人工评估', level: 'P1' },
    { resource: '统计', code: 'analytics:usage', name: '查用量统计', desc: '调用量与 Token', level: 'P1' },
    { resource: '统计', code: 'analytics:cost', name: '查费用分析', desc: '成本统计', level: 'P1' },
    { resource: '统计', code: 'analytics:evaluation', name: '查效果评估', desc: '成功率等', level: 'P1' },
    { resource: '系统', code: 'system:settings', name: '系统配置', desc: '平台参数配置', level: 'P1' },
    { resource: '系统', code: 'system:api-key', name: 'API 密钥管理', desc: 'API Key 管理', level: 'P1' },
    { resource: '系统', code: 'system:audit', name: '审计日志', desc: '查看审计记录', level: 'P1' },
    { resource: '系统', code: 'system:alert', name: '告警规则', desc: '告警规则管理', level: 'P1' }
  ];

  const operatorPermissions = ['dashboard:view', 'agent:list', 'agent:create', 'agent:update', 'agent:delete', 'agent:publish', 'agent:rollback', 'prompt:list', 'prompt:create', 'prompt:update', 'prompt:delete', 'prompt:publish', 'prompt:rollback', 'knowledge:list', 'knowledge:create', 'knowledge:update', 'knowledge:delete', 'knowledge:upload', 'knowledge:retrieval-test', 'tool:list', 'tool:create', 'tool:update', 'tool:delete', 'tool:test', 'model:list', 'provider:list', 'conversation:list', 'conversation:read', 'analytics:usage'];

  /* ---------------- 审计 / API Key / 告警 ---------------- */
  const auditLogs = [
    { id: 10293, time: '2026-12-01 09:42', operator: '陈曦', action: '登录成功', module: '认证', target: '—', result: 'success', ip: '10.12.8.31' },
    { id: 10292, time: '2026-12-01 09:31', operator: '李岩', action: '创建 Agent', module: 'Agent', target: '销售线索评分', result: 'success', ip: '10.12.8.44' },
    { id: 10291, time: '2026-12-01 09:20', operator: '张伟', action: '调整角色权限', module: '角色', target: '运营人员 + knowledge:upload', result: 'success', ip: '10.12.8.19' },
    { id: 10290, time: '2026-12-01 09:18', operator: '王芳', action: '访问被拒绝', module: 'Agent', target: 'agent:create → 40300', result: 'denied', ip: '10.12.9.72' },
    { id: 10289, time: '2026-12-01 08:58', operator: '张伟', action: '重置用户密码', module: '用户', target: '何涛', result: 'success', ip: '10.12.8.19' },
    { id: 10288, time: '2026-12-01 08:42', operator: 'admin', action: '登录成功', module: '认证', target: '—', result: 'success', ip: '10.12.8.31' },
    { id: 10287, time: '2026-12-01 08:30', operator: '未知', action: '登录失败', module: '认证', target: '验证码错误', result: 'failed', ip: '116.62.18.44' },
    { id: 10286, time: '2026-11-30 18:20', operator: '陈曦', action: '发布 Agent', module: 'Agent', target: '智能客服助手 v2.3', result: 'success', ip: '10.12.8.31' },
    { id: 10285, time: '2026-11-30 17:02', operator: '李岩', action: '上传知识库文档', module: '知识库', target: '产品概览.pdf', result: 'success', ip: '10.12.8.44' },
    { id: 10284, time: '2026-11-30 15:04', operator: '张伟', action: '删除 Prompt', module: 'Prompt', target: '旧版客服话术 v0.9', result: 'success', ip: '10.12.8.19' },
    { id: 10283, time: '2026-11-30 14:20', operator: '赵磊', action: '访问被拒绝', module: '用户', target: 'user:delete → 40907', result: 'denied', ip: '10.12.9.15' },
    { id: 10282, time: '2026-11-30 11:46', operator: '陈曦', action: '创建用户', module: '用户', target: '吴俊', result: 'success', ip: '10.12.8.31' },
    { id: 10281, time: '2026-11-30 10:12', operator: '张伟', action: '更新角色数据范围', module: '角色', target: '访客 → own', result: 'success', ip: '10.12.8.19' },
    { id: 10280, time: '2026-11-29 18:44', operator: '周雨', action: '删除 Agent', module: 'Agent', target: '测试助手 v0.1', result: 'success', ip: '10.12.8.61' },
    { id: 10279, time: '2026-11-29 16:10', operator: '李岩', action: '检索测试', module: '知识库', target: '客服FAQ · 4 条命中', result: 'success', ip: '10.12.8.44' }
  ];

  const apiKeys = [
    { id: 1, name: '生产环境 · 客服系统', prefix: 'cg_live_8f2a', scopes: ['agent:list', 'agent:test'], created: '2026-09-12', last: '2026-12-01 09:40', status: 'active', calls: 84210 },
    { id: 2, name: '生产环境 · 工单系统', prefix: 'cg_live_31bd', scopes: ['agent:test', 'conversation:export'], created: '2026-09-20', last: '2026-12-01 09:18', status: 'active', calls: 21940 },
    { id: 3, name: '测试环境 · 数据组', prefix: 'cg_test_77ce', scopes: ['agent:list', 'agent:test', 'analytics:usage'], created: '2026-10-08', last: '2026-11-28 16:02', status: 'active', calls: 3180 },
    { id: 4, name: '旧版官网接入', prefix: 'cg_live_a01f', scopes: ['agent:test'], created: '2026-06-15', last: '2026-09-30 11:20', status: 'revoked', calls: 46200 },
    { id: 5, name: '合作伙伴 · 试点', prefix: 'cg_test_5d92', scopes: ['agent:list'], created: '2026-11-25', last: '—', status: 'active', calls: 0 }
  ];

  const alerts = [
    { id: 1, name: 'Agent 成功率低于阈值', metric: 'agent.success_rate', op: '<', threshold: '90%', window: '10 分钟', level: '严重', channel: '企业微信 + 邮件', status: 'on' },
    { id: 2, name: '模型调用时延过高', metric: 'model.latency_p95', op: '>', threshold: '3s', window: '5 分钟', level: '警告', channel: '企业微信', status: 'on' },
    { id: 3, name: '知识库解析失败', metric: 'kb.document_failed', op: '>=', threshold: '1', window: '即时', level: '警告', channel: '邮件', status: 'on' },
    { id: 4, name: '日费用超出预算 80%', metric: 'billing.daily_cost', op: '>', threshold: '3,200 元', window: '每日 23:00', level: '警告', channel: '邮件', status: 'on' },
    { id: 5, name: '越权访问激增', metric: 'security.denied_count', op: '>', threshold: '20 次/小时', window: '1 小时', level: '严重', channel: '企业微信 + 短信', status: 'on' },
    { id: 6, name: 'API Key 即将过期', metric: 'apikey.expires_in', op: '<', threshold: '7 天', window: '每日 09:00', level: '提示', channel: '邮件', status: 'off' }
  ];

  const systemInfo = {
    name: '辰光 Agent 平台',
    version: 'V3.0 原型',
    env: '本地开发',
    db: 'SQLite · chenguang.db',
    cache: 'fakeredis（内存）',
    storage: 'MinIO · knowledge-docs',
    jwt: 'HS256 · 30 分钟',
    updated: '2026-12-01 09:00'
  };

  const notifications = [
    { text: '「合同模板库」有 2 个文档解析失败', time: '08:52', href: 'knowledge-documents.html?id=2' },
    { text: '火山引擎供应商连接超时', time: '09:14', href: 'providers.html' },
    { text: '角色「访客」权限于今日 10:12 被修改', time: '10:12', href: 'roles.html' }
  ];

  window.CG = {
    people, dashboard, agents, agentVersions, agentConfig, models, providers,
    prompts, promptVersions, knowledgeBases, documents, segments, retrievalResults,
    tools, toolDetail, conversations, conversationDetail, analytics,
    users, roles, permissionDefs, operatorPermissions, auditLogs, apiKeys, alerts,
    systemInfo, notifications
  };
})();
