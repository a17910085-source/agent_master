-- =============================================================================
-- 辰光 Agent 平台 — 初始化数据脚本（SQLite / MVP）
-- =============================================================================
-- 版本：V3.0
-- 日期：2026-12-02
-- 说明：
--   1. 本脚本幂等，可在已执行过本脚本的库上重复执行，不会产生重复数据。
--   2. 演示账号统一密码：123456（bcrypt，12 rounds）。
--   3. 权限包含 64 条业务权限 + `*` + 5 条资源通配授权项，共 70 条。
--   4. created_by / uploaded_by 统一存储十进制用户 ID 字符串（admin='1'）。
--   5. MySQL 环境：将 `INSERT OR IGNORE` 替换为 `INSERT IGNORE`；
--      `WHERE NOT EXISTS` 写法可直接使用。
-- =============================================================================

PRAGMA foreign_keys = ON;

-- -----------------------------------------------------------------------------
-- 1. 权限目录（64 条业务权限 + 6 条通配/保留项）
-- -----------------------------------------------------------------------------

INSERT OR IGNORE INTO permissions (code, name, description) VALUES
('dashboard:view', '查看工作台', '访问首页数据大盘'),
('user:list', '查看用户', '用户列表、详情、角色查询'),
('user:create', '创建用户', '新建账号'),
('user:update', '修改用户', '修改基础信息、启用/禁用'),
('user:delete', '删除用户', '删除账号（受保护规则约束）'),
('user:reset-password', '重置用户密码', '管理员重置他人密码'),
('user:assign-role', '分配用户角色', '修改用户角色集合'),
('role:list', '查看角色', '角色列表与详情'),
('role:create', '创建角色', '新建自定义角色'),
('role:update', '修改角色', '修改名称、描述、数据范围'),
('role:delete', '删除角色', '删除未被引用的自定义角色'),
('role:assign-permission', '分配角色权限', '修改角色权限集合'),
('permission:list', '查看权限', '权限目录查询'),
('permission:create', '创建权限', '手工新增权限码（P2）'),
('permission:update', '修改权限', '修改权限名称/描述（P2）'),
('permission:delete', '删除权限', '删除未被引用的权限（P2）'),
('system:settings', '系统配置', '平台参数配置（P1）'),
('system:api-key', 'API密钥管理', 'API Key 管理（P1）'),
('system:audit', '审计日志', '查看审计记录（P1）'),
('system:alert', '告警规则', '告警规则管理（P1）'),
('agent:list', '查看Agent', '列表、详情、版本列表'),
('agent:create', '创建Agent', '新建 Agent'),
('agent:update', '编辑Agent', '修改配置'),
('agent:delete', '删除Agent', '删除 Agent'),
('agent:publish', '发布/下线Agent', '启停与发布'),
('agent:rollback', '回滚Agent版本', '版本回滚'),
('agent:test', '测试Agent', '调试对话（P1，接口待建）'),
('agent:monitor', '查看Agent监控', '运行监控（P1，接口待建）'),
('prompt:list', '查看Prompt', '列表、详情、版本'),
('prompt:create', '创建Prompt', '新建模板'),
('prompt:update', '编辑Prompt', '修改内容'),
('prompt:delete', '删除Prompt', '删除模板'),
('prompt:publish', '发布Prompt', '发布版本'),
('prompt:rollback', '回滚Prompt版本', '版本回滚'),
('prompt:test', '测试Prompt', '变量渲染与调试（P1，接口待建）'),
('knowledge:list', '查看知识库', '知识库、文档、分段查询'),
('knowledge:create', '创建知识库', '新建知识库'),
('knowledge:update', '编辑知识库', '修改配置、重试文档'),
('knowledge:delete', '删除知识库', '删除知识库及文档'),
('knowledge:upload', '上传文档', '上传/删除文档'),
('knowledge:reindex', '重建索引', '重新向量化（P1，接口待建）'),
('knowledge:retrieval-test', '检索测试', '召回测试'),
('tool:list', '查看工具', '列表与详情'),
('tool:create', '创建工具', '注册工具'),
('tool:update', '编辑工具', '修改配置'),
('tool:delete', '删除工具', '删除工具'),
('tool:test', '测试工具', '参数调试'),
('model:list', '查看模型', '模型列表与详情'),
('model:create', '创建模型', '新增模型'),
('model:update', '编辑模型', '修改参数'),
('model:delete', '删除模型', '删除模型'),
('model:test', '测试模型连接', '连通性测试（P1，接口待建）'),
('provider:list', '查看供应商', '供应商列表'),
('provider:create', '创建供应商', '新增供应商'),
('provider:update', '编辑供应商', '修改配置'),
('provider:delete', '删除供应商', '删除供应商'),
('provider:test', '测试供应商连接', '连通性测试'),
('conversation:list', '查看对话列表', '对话检索（P1）'),
('conversation:read', '查看对话详情', '消息与链路追踪（P1）'),
('conversation:export', '导出对话', '导出数据（P1）'),
('conversation:annotate', '标注对话', '人工评估（P1）'),
('analytics:usage', '查用量统计', '调用量、Token（P1）'),
('analytics:cost', '查费用分析', '成本统计（P1）'),
('analytics:evaluation', '查效果评估', '成功率等（P1）'),
('*', '全部权限', '系统保留权限，仅内置 admin 角色持有'),
('agent:*', 'Agent全部动作', '授予 Agent 资源下的全部动作'),
('model:*', '模型全部动作', '授予模型资源下的全部动作'),
('prompt:*', 'Prompt全部动作', '授予 Prompt 资源下的全部动作'),
('knowledge:*', '知识库全部动作', '授予知识库资源下的全部动作'),
('tool:*', '工具全部动作', '授予工具资源下的全部动作');

-- -----------------------------------------------------------------------------
-- 2. 内置角色与演示角色
-- -----------------------------------------------------------------------------

INSERT OR IGNORE INTO roles (code, name, description, data_scope, is_system) VALUES
('admin', '管理员', '系统内置角色，拥有全部权限', 'all', 1),
('operator', '运营人员', '管理自己的业务资产，模型与供应商只读', 'own', 0),
('viewer', '访客', '仅可查看 Agent 列表与统计（演示角色）', 'own', 0);

-- admin：仅持有 `*`
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'admin' AND p.code = '*';

-- operator：严格按 PRD 8.7 基线
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'operator' AND p.code IN (
    'dashboard:view', 'agent:*', 'prompt:*', 'knowledge:*', 'tool:*',
    'model:list', 'provider:list', 'conversation:list', 'conversation:read',
    'analytics:usage'
);

-- viewer：演示用最小只读权限
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'viewer' AND p.code IN ('agent:list', 'conversation:list', 'analytics:usage');

-- -----------------------------------------------------------------------------
-- 3. 演示用户（统一密码 123456）
-- -----------------------------------------------------------------------------

INSERT OR IGNORE INTO users
    (username, email, hashed_password, is_active, is_superuser, token_version)
VALUES
('admin',    'admin@example.com',    '$2b$12$9G2Oj3xXPL4ovdJrVPhbRuH535zkf1Goj.2HxSDAv.R2MLz282wlW', 1, 1, 0),
('operator', 'operator@example.com', '$2b$12$9G2Oj3xXPL4ovdJrVPhbRuH535zkf1Goj.2HxSDAv.R2MLz282wlW', 1, 0, 0),
('viewer',   'viewer@example.com',   '$2b$12$9G2Oj3xXPL4ovdJrVPhbRuH535zkf1Goj.2HxSDAv.R2MLz282wlW', 1, 0, 0),
('norole',   'norole@example.com',   '$2b$12$9G2Oj3xXPL4ovdJrVPhbRuH535zkf1Goj.2HxSDAv.R2MLz282wlW', 1, 0, 0);

INSERT OR IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r WHERE u.username = 'admin'    AND r.code = 'admin';
INSERT OR IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r WHERE u.username = 'operator' AND r.code = 'operator';
INSERT OR IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r WHERE u.username = 'viewer'   AND r.code = 'viewer';

-- -----------------------------------------------------------------------------
-- 4. 系统默认配置（P1）
-- -----------------------------------------------------------------------------

INSERT OR IGNORE INTO system_settings (setting_key, setting_value, description) VALUES
('system.name',                        '"辰光Agent平台"', '平台显示名称'),
('system.locale',                      '"zh-CN"',        '默认语言'),
('security.password_min_length',       '8',              '密码最小长度'),
('security.session_timeout_minutes',   '30',             '登录态有效期（分钟）'),
('knowledge.max_file_size_mb',         '10',             '知识库单文件大小上限（MB）'),
('model.default_model_id',             '"1"',            '默认模型 ID');

-- -----------------------------------------------------------------------------
-- 5. 模型供应商
-- -----------------------------------------------------------------------------

INSERT INTO model_providers (name, type, status, endpoint, api_key, description)
SELECT 'OpenAI', 'openai', 'connected', 'https://api.openai.com/v1', 'sk-demo-openai-key', 'OpenAI 官方 API，支持 GPT-4o 等模型'
WHERE NOT EXISTS (SELECT 1 FROM model_providers WHERE name = 'OpenAI');

INSERT INTO model_providers (name, type, status, endpoint, api_key, description)
SELECT 'Anthropic', 'anthropic', 'connected', 'https://api.anthropic.com', 'sk-ant-demo-key', 'Anthropic Claude 系列模型'
WHERE NOT EXISTS (SELECT 1 FROM model_providers WHERE name = 'Anthropic');

INSERT INTO model_providers (name, type, status, endpoint, api_key, description)
SELECT '阿里云通义千问', 'aliyun', 'connected', 'https://dashscope.aliyuncs.com/compatible-mode/v1', 'sk-demo-aliyun-key', '阿里云通义千问大模型服务'
WHERE NOT EXISTS (SELECT 1 FROM model_providers WHERE name = '阿里云通义千问');

INSERT INTO model_providers (name, type, status, endpoint, api_key, description)
SELECT '智谱AI', 'custom', 'connected', 'https://open.bigmodel.cn/api/paas/v4', 'sk-demo-zhipu-key', '智谱 AI GLM 系列模型'
WHERE NOT EXISTS (SELECT 1 FROM model_providers WHERE name = '智谱AI');

INSERT INTO model_providers (name, type, status, endpoint, api_key, description)
SELECT 'DeepSeek', 'custom', 'connected', 'https://api.deepseek.com', 'sk-demo-deepseek-key', '深度求索 DeepSeek 大模型'
WHERE NOT EXISTS (SELECT 1 FROM model_providers WHERE name = 'DeepSeek');

-- -----------------------------------------------------------------------------
-- 6. 模型
-- -----------------------------------------------------------------------------

INSERT OR IGNORE INTO models
    (name, model_id, provider_id, capabilities, context_length, status, input_price, output_price, currency, is_default, description)
VALUES
('GPT-4o', 'gpt-4o', (SELECT id FROM model_providers WHERE name = 'OpenAI'),
 'function_call,vision,streaming', 128000, 'available', 5.000000, 15.000000, 'USD', 1,
 'OpenAI 旗舰多模态模型，支持视觉与工具调用'),
('GPT-4o Mini', 'gpt-4o-mini', (SELECT id FROM model_providers WHERE name = 'OpenAI'),
 'function_call,streaming', 128000, 'available', 0.150000, 0.600000, 'USD', 0,
 '轻量高效，适合日常对话与简单任务'),
('Claude 3.5 Sonnet', 'claude-3-5-sonnet-20241022', (SELECT id FROM model_providers WHERE name = 'Anthropic'),
 'function_call,streaming', 200000, 'available', 3.000000, 15.000000, 'USD', 0,
 'Anthropic 新一代主力模型，长上下文表现优秀'),
('Claude 3.5 Haiku', 'claude-3-5-haiku-20241022', (SELECT id FROM model_providers WHERE name = 'Anthropic'),
 'streaming', 200000, 'available', 0.800000, 4.000000, 'USD', 0,
 'Anthropic 轻量快速模型'),
('通义千问 Qwen-Max', 'qwen-max', (SELECT id FROM model_providers WHERE name = '阿里云通义千问'),
 'function_call,streaming', 32000, 'available', 0.800000, 2.000000, 'USD', 0,
 '阿里云旗舰推理模型'),
('通义千问 Qwen-Plus', 'qwen-plus', (SELECT id FROM model_providers WHERE name = '阿里云通义千问'),
 'function_call,streaming', 128000, 'available', 0.280000, 0.920000, 'USD', 0,
 '通义千问高性价比模型'),
('智谱 GLM-4', 'glm-4', (SELECT id FROM model_providers WHERE name = '智谱AI'),
 'function_call,streaming', 128000, 'available', 1.000000, 1.000000, 'USD', 0,
 '智谱 AI 通用大模型'),
('智谱 GLM-4-Flash', 'glm-4-flash', (SELECT id FROM model_providers WHERE name = '智谱AI'),
 'streaming', 128000, 'available', 0.050000, 0.050000, 'USD', 0,
 '智谱免费轻量模型'),
('DeepSeek Chat', 'deepseek-chat', (SELECT id FROM model_providers WHERE name = 'DeepSeek'),
 'function_call,streaming', 64000, 'available', 0.050000, 0.280000, 'USD', 0,
 'DeepSeek 通用对话模型'),
('DeepSeek Coder', 'deepseek-coder', (SELECT id FROM model_providers WHERE name = 'DeepSeek'),
 'function_call,streaming', 128000, 'available', 0.140000, 0.280000, 'USD', 0,
 'DeepSeek 代码生成专用模型');

-- -----------------------------------------------------------------------------
-- 7. Prompt 与版本
-- -----------------------------------------------------------------------------

INSERT INTO prompts (name, description, category, tags, content, variables, version, status, created_by)
SELECT '智能客服助手', '通用智能客服系统提示词', 'customer_service',
       '["客服","问答","通用"]',
       '你是一位专业、耐心的智能客服助手。
请遵循以下原则：
1. 始终使用礼貌、友好的语气回复用户。
2. 当不确定答案时，诚实告知并建议联系人工客服。
3. 优先使用知识库中的信息回答，不要编造事实。
4. 回复简洁明了，避免长篇大论。

用户问题：{{question}}',
       '[{"name":"question","description":"用户提出的问题","type":"string"}]',
       'v1.0', 'published', '1'
WHERE NOT EXISTS (SELECT 1 FROM prompts WHERE name = '智能客服助手');

INSERT INTO prompts (name, description, category, tags, content, variables, version, status, created_by)
SELECT '代码审查专家', '对代码进行专业审查并给出改进建议', 'development',
       '["代码","审查","开发"]',
       '你是一位资深代码审查专家。请对以下代码进行审查：

代码：
```{{language}}
{{code}}
```

请从以下维度分析：
1. 正确性：是否存在逻辑错误或边界问题
2. 性能：是否有可优化的空间
3. 安全性：是否存在潜在安全隐患
4. 可读性：命名、结构是否清晰
5. 给出具体改进建议',
       '[{"name":"language","description":"编程语言","type":"string"},{"name":"code","description":"待审查的代码","type":"text"}]',
       'v1.0', 'published', '1'
WHERE NOT EXISTS (SELECT 1 FROM prompts WHERE name = '代码审查专家');

INSERT INTO prompts (name, description, category, tags, content, variables, version, status, created_by)
SELECT '文案润色助手', '润色和优化中文文案', 'writing',
       '["文案","润色","中文"]',
       '你是一位资深中文文案编辑。请对以下文案进行润色优化：

原文：
{{text}}

要求：
- 保持原意不变
- 语言更流畅、专业
- 突出核心卖点
- 控制在 {{max_length}} 字以内',
       '[{"name":"text","description":"原始文案","type":"text"},{"name":"max_length","description":"最大字数","type":"number"}]',
       'v1.0', 'published', '1'
WHERE NOT EXISTS (SELECT 1 FROM prompts WHERE name = '文案润色助手');

INSERT INTO prompts (name, description, category, tags, content, variables, version, status, created_by)
SELECT '多语言翻译', '将文本翻译为指定语言', 'translation',
       '["翻译","多语言"]',
       '你是一位专业翻译。请将以下文本翻译为 {{target_language}}。
要求：
- 准确传达原意
- 符合目标语言表达习惯
- 保留专业术语

原文：
{{text}}',
       '[{"name":"target_language","description":"目标语言","type":"string"},{"name":"text","description":"待翻译文本","type":"text"}]',
       'v1.0', 'draft', '2'
WHERE NOT EXISTS (SELECT 1 FROM prompts WHERE name = '多语言翻译');

INSERT INTO prompt_versions (prompt_id, version, content, changelog, is_current, published_by, published_at)
SELECT p.id, 'v1.0', p.content, '初始版本', 1, 'admin', CURRENT_TIMESTAMP
FROM prompts p
WHERE p.name = '智能客服助手'
  AND NOT EXISTS (SELECT 1 FROM prompt_versions v WHERE v.prompt_id = p.id AND v.version = 'v1.0');

INSERT INTO prompt_versions (prompt_id, version, content, changelog, is_current, published_by, published_at)
SELECT p.id, 'v1.0', p.content, '初始版本', 1, 'admin', CURRENT_TIMESTAMP
FROM prompts p
WHERE p.name = '代码审查专家'
  AND NOT EXISTS (SELECT 1 FROM prompt_versions v WHERE v.prompt_id = p.id AND v.version = 'v1.0');

INSERT INTO prompt_versions (prompt_id, version, content, changelog, is_current, published_by, published_at)
SELECT p.id, 'v1.0', p.content, '初始版本', 1, 'admin', CURRENT_TIMESTAMP
FROM prompts p
WHERE p.name = '文案润色助手'
  AND NOT EXISTS (SELECT 1 FROM prompt_versions v WHERE v.prompt_id = p.id AND v.version = 'v1.0');

INSERT INTO prompt_versions (prompt_id, version, content, changelog, is_current, published_by, published_at)
SELECT p.id, 'v1.0', p.content, '初始版本', 1, 'admin', CURRENT_TIMESTAMP
FROM prompts p
WHERE p.name = '多语言翻译'
  AND NOT EXISTS (SELECT 1 FROM prompt_versions v WHERE v.prompt_id = p.id AND v.version = 'v1.0');

-- -----------------------------------------------------------------------------
-- 8. 知识库、文档与分段
-- -----------------------------------------------------------------------------

INSERT INTO knowledge_bases
    (name, description, status, document_count, segment_count, embedding_model,
     chunk_method, chunk_size, chunk_overlap, retrieval_strategy, top_k, similarity_threshold, created_by)
SELECT '产品帮助中心', '产品使用文档、常见问题与操作指南', 'ready', 2, 4,
       'text-embedding-ada-002', 'paragraph', 500, 50, 'hybrid', 5, 0.7, '1'
WHERE NOT EXISTS (SELECT 1 FROM knowledge_bases WHERE name = '产品帮助中心');

INSERT INTO knowledge_bases
    (name, description, status, document_count, segment_count, embedding_model,
     chunk_method, chunk_size, chunk_overlap, retrieval_strategy, top_k, similarity_threshold, created_by)
SELECT '公司规章制度', '公司内部制度、考勤、报销等规范文档', 'ready', 1, 2,
       'text-embedding-ada-002', 'fixed', 500, 50, 'vector', 3, 0.75, '1'
WHERE NOT EXISTS (SELECT 1 FROM knowledge_bases WHERE name = '公司规章制度');

INSERT INTO knowledge_bases
    (name, description, status, document_count, segment_count, embedding_model,
     chunk_method, chunk_size, chunk_overlap, retrieval_strategy, top_k, similarity_threshold, created_by)
SELECT '技术知识库', '研发团队技术文档、架构设计与最佳实践', 'indexing', 1, 2,
       'text-embedding-ada-002', 'sentence', 300, 30, 'hybrid', 5, 0.7, '2'
WHERE NOT EXISTS (SELECT 1 FROM knowledge_bases WHERE name = '技术知识库');

INSERT INTO documents
    (knowledge_base_id, file_name, file_type, file_size, minio_path, status,
     segment_count, word_count, uploaded_by, processed_at)
SELECT kb.id, '快速入门指南.md', 'md', '4.2 KB', kb.id || '/快速入门指南.md',
       'completed', 2, 320, '1', CURRENT_TIMESTAMP
FROM knowledge_bases kb
WHERE kb.name = '产品帮助中心'
  AND NOT EXISTS (
      SELECT 1 FROM documents d WHERE d.knowledge_base_id = kb.id AND d.file_name = '快速入门指南.md'
  );

INSERT INTO documents
    (knowledge_base_id, file_name, file_type, file_size, minio_path, status,
     segment_count, word_count, uploaded_by, processed_at)
SELECT kb.id, '常见问题FAQ.md', 'md', '2.8 KB', kb.id || '/常见问题FAQ.md',
       'completed', 2, 280, '1', CURRENT_TIMESTAMP
FROM knowledge_bases kb
WHERE kb.name = '产品帮助中心'
  AND NOT EXISTS (
      SELECT 1 FROM documents d WHERE d.knowledge_base_id = kb.id AND d.file_name = '常见问题FAQ.md'
  );

INSERT INTO documents
    (knowledge_base_id, file_name, file_type, file_size, minio_path, status,
     segment_count, word_count, uploaded_by, processed_at)
SELECT kb.id, '员工考勤制度.pdf', 'pdf', '156 KB', kb.id || '/员工考勤制度.pdf',
       'completed', 2, 410, '1', CURRENT_TIMESTAMP
FROM knowledge_bases kb
WHERE kb.name = '公司规章制度'
  AND NOT EXISTS (
      SELECT 1 FROM documents d WHERE d.knowledge_base_id = kb.id AND d.file_name = '员工考勤制度.pdf'
  );

INSERT INTO documents
    (knowledge_base_id, file_name, file_type, file_size, minio_path, status,
     segment_count, word_count, uploaded_by, processed_at)
SELECT kb.id, '后端架构设计.md', 'md', '6.5 KB', kb.id || '/后端架构设计.md',
       'completed', 2, 580, '2', CURRENT_TIMESTAMP
FROM knowledge_bases kb
WHERE kb.name = '技术知识库'
  AND NOT EXISTS (
      SELECT 1 FROM documents d WHERE d.knowledge_base_id = kb.id AND d.file_name = '后端架构设计.md'
  );

INSERT INTO segments (knowledge_base_id, document_id, position, content, word_count, token_count, hit_count)
SELECT d.knowledge_base_id, d.id, 1,
       '辰光Agent平台是一个一站式 AI Agent 管理平台，支持模型管理、Prompt 编排、知识库 RAG、工具调用和 Agent 版本发布。登录后，管理员可在左侧导航栏进入各模块。',
       86, 43, 7
FROM documents d
WHERE d.file_name = '快速入门指南.md'
  AND NOT EXISTS (SELECT 1 FROM segments s WHERE s.document_id = d.id AND s.position = 1);

INSERT INTO segments (knowledge_base_id, document_id, position, content, word_count, token_count, hit_count)
SELECT d.knowledge_base_id, d.id, 2,
       '快速创建第一个 Agent：进入「Agent 管理」点击「新建」，填写名称、选择绑定模型和知识库，配置系统提示词后保存即可。发布版本后可在对话测试中体验效果。',
       82, 41, 4
FROM documents d
WHERE d.file_name = '快速入门指南.md'
  AND NOT EXISTS (SELECT 1 FROM segments s WHERE s.document_id = d.id AND s.position = 2);

INSERT INTO segments (knowledge_base_id, document_id, position, content, word_count, token_count, hit_count)
SELECT d.knowledge_base_id, d.id, 1,
       '如何重置密码？管理员可在「用户管理」中对指定用户执行重置密码操作，重置后密码为 123456，建议用户首次登录后修改。',
       58, 29, 7
FROM documents d
WHERE d.file_name = '常见问题FAQ.md'
  AND NOT EXISTS (SELECT 1 FROM segments s WHERE s.document_id = d.id AND s.position = 1);

INSERT INTO segments (knowledge_base_id, document_id, position, content, word_count, token_count, hit_count)
SELECT d.knowledge_base_id, d.id, 2,
       '知识库支持哪些文件格式？目前支持 TXT、Markdown、PDF、DOCX、HTML、CSV 六种格式，单个文件建议不超过 10MB。',
       51, 25, 4
FROM documents d
WHERE d.file_name = '常见问题FAQ.md'
  AND NOT EXISTS (SELECT 1 FROM segments s WHERE s.document_id = d.id AND s.position = 2);

INSERT INTO segments (knowledge_base_id, document_id, position, content, word_count, token_count, hit_count)
SELECT d.knowledge_base_id, d.id, 1,
       '公司实行标准工时制，工作日为周一至周五，上午 9:00 至下午 18:00，午休 12:00-13:30。迟到 30 分钟以内扣半天年假，超过 30 分钟计旷工半天。',
       72, 36, 7
FROM documents d
WHERE d.file_name = '员工考勤制度.pdf'
  AND NOT EXISTS (SELECT 1 FROM segments s WHERE s.document_id = d.id AND s.position = 1);

INSERT INTO segments (knowledge_base_id, document_id, position, content, word_count, token_count, hit_count)
SELECT d.knowledge_base_id, d.id, 2,
       '报销流程：员工在 OA 系统提交报销单，附发票原件照片，经部门主管审批后转交财务复核，一般 5 个工作日内到账。单次报销超过 5000 元需总监加签。',
       70, 35, 4
FROM documents d
WHERE d.file_name = '员工考勤制度.pdf'
  AND NOT EXISTS (SELECT 1 FROM segments s WHERE s.document_id = d.id AND s.position = 2);

INSERT INTO segments (knowledge_base_id, document_id, position, content, word_count, token_count, hit_count)
SELECT d.knowledge_base_id, d.id, 1,
       '后端采用 FastAPI + SQLAlchemy 2.0 异步架构，按模块划分 model/schema/repository/service/api 五层结构。数据库支持 MySQL 8.4，缓存使用 Redis，对象存储使用 MinIO。',
       84, 42, 7
FROM documents d
WHERE d.file_name = '后端架构设计.md'
  AND NOT EXISTS (SELECT 1 FROM segments s WHERE s.document_id = d.id AND s.position = 1);

INSERT INTO segments (knowledge_base_id, document_id, position, content, word_count, token_count, hit_count)
SELECT d.knowledge_base_id, d.id, 2,
       '认证采用 JWT Bearer Token，登录态与验证码存储于 Redis。接口统一返回 ResponseSchema 结构 {code, message, data}，业务异常通过 BizException 抛出。',
       70, 35, 4
FROM documents d
WHERE d.file_name = '后端架构设计.md'
  AND NOT EXISTS (SELECT 1 FROM segments s WHERE s.document_id = d.id AND s.position = 2);

-- -----------------------------------------------------------------------------
-- 9. 工具
-- -----------------------------------------------------------------------------

INSERT OR IGNORE INTO tools
    (name, description, type, status, config, function_definition, call_count_7d, success_rate, avg_latency, created_by)
VALUES
('天气查询', '查询指定城市的实时天气信息', 'http_api', 'enabled',
 '{"method":"GET","url":"https://api.weather.example.com/current","headers":{"X-API-Key":"demo-key"}}',
 '{"name":"get_weather","description":"查询指定城市的天气","parameters":{"type":"object","properties":{"city":{"type":"string","description":"城市名称，如 北京"}},"required":["city"]}}',
 128, 98.50, 230, '1'),
('网络搜索', '调用搜索引擎获取最新信息', 'http_api', 'enabled',
 '{"method":"POST","url":"https://api.search.example.com/v1/search"}',
 '{"name":"web_search","description":"搜索互联网信息","parameters":{"type":"object","properties":{"query":{"type":"string","description":"搜索关键词"},"num":{"type":"integer","description":"返回结果数","default":5}},"required":["query"]}}',
 356, 95.20, 480, '2'),
('计算器', '执行数学表达式计算', 'builtin', 'enabled',
 '{"precision":10}',
 '{"name":"calculator","description":"计算数学表达式","parameters":{"type":"object","properties":{"expression":{"type":"string","description":"数学表达式，如 2+3*4"}},"required":["expression"]}}',
 89, 99.80, 12, NULL),
('代码执行器', '在沙箱环境中执行 Python 代码并返回结果', 'builtin', 'disabled',
 '{"timeout":30,"memory_limit":"512M"}',
 '{"name":"run_code","description":"执行 Python 代码","parameters":{"type":"object","properties":{"code":{"type":"string","description":"Python 代码"}},"required":["code"]}}',
 0, 0.00, 0, NULL);

-- -----------------------------------------------------------------------------
-- 10. Agent 与版本
-- -----------------------------------------------------------------------------

INSERT INTO agents
    (name, description, type, status, model_id, config, success_rate, call_count_7d, version, created_by)
SELECT '智能客服助手', '基于知识库的智能客服，回答产品使用问题', 'conversation', 'active',
       (SELECT id FROM models WHERE model_id = 'gpt-4o'),
       '{"system_prompt":"你是辰光Agent平台的智能客服助手，请基于知识库回答用户问题。","temperature":0.7,"max_tokens":2048,"knowledge_base":"产品帮助中心"}',
       96.80, 1240, 'v1.2', '1'
WHERE NOT EXISTS (SELECT 1 FROM agents WHERE name = '智能客服助手');

INSERT INTO agents
    (name, description, type, status, model_id, config, success_rate, call_count_7d, version, created_by)
SELECT '代码审查助手', '自动审查代码质量并给出改进建议', 'analysis', 'active',
       (SELECT id FROM models WHERE model_id = 'deepseek-coder'),
       '{"system_prompt":"你是资深代码审查专家，从正确性、性能、安全、可读性维度审查代码。","temperature":0.3,"max_tokens":4096}',
       92.30, 568, 'v1.0', '1'
WHERE NOT EXISTS (SELECT 1 FROM agents WHERE name = '代码审查助手');

INSERT INTO agents
    (name, description, type, status, model_id, config, success_rate, call_count_7d, version, created_by)
SELECT '营销文案生成器', '根据产品信息生成营销推广文案', 'creative', 'active',
       (SELECT id FROM models WHERE model_id = 'qwen-plus'),
       '{"system_prompt":"你是资深营销文案编辑，擅长撰写吸引人的产品推广文案。","temperature":0.9,"max_tokens":1500}',
       88.50, 320, 'v1.1', '1'
WHERE NOT EXISTS (SELECT 1 FROM agents WHERE name = '营销文案生成器');

INSERT INTO agents
    (name, description, type, status, model_id, config, success_rate, call_count_7d, version, created_by)
SELECT '数据分析助手', '帮助分析数据并生成可视化报告建议', 'analysis', 'draft',
       (SELECT id FROM models WHERE model_id = 'claude-3-5-sonnet-20241022'),
       '{"system_prompt":"你是数据分析专家，能够解读数据并给出业务洞察。","temperature":0.5,"max_tokens":3000}',
       0.00, 0, 'v0.1', '2'
WHERE NOT EXISTS (SELECT 1 FROM agents WHERE name = '数据分析助手');

INSERT INTO agent_versions (agent_id, version, config, changelog, is_current, published_by, published_at)
SELECT a.id, a.version, a.config, '初始发布版本', 1, 'admin', CURRENT_TIMESTAMP
FROM agents a
WHERE a.name = '智能客服助手'
  AND NOT EXISTS (SELECT 1 FROM agent_versions v WHERE v.agent_id = a.id AND v.version = a.version);

INSERT INTO agent_versions (agent_id, version, config, changelog, is_current, published_by, published_at)
SELECT a.id, a.version, a.config, '初始发布版本', 1, 'admin', CURRENT_TIMESTAMP
FROM agents a
WHERE a.name = '代码审查助手'
  AND NOT EXISTS (SELECT 1 FROM agent_versions v WHERE v.agent_id = a.id AND v.version = a.version);

INSERT INTO agent_versions (agent_id, version, config, changelog, is_current, published_by, published_at)
SELECT a.id, a.version, a.config, '初始发布版本', 1, 'admin', CURRENT_TIMESTAMP
FROM agents a
WHERE a.name = '营销文案生成器'
  AND NOT EXISTS (SELECT 1 FROM agent_versions v WHERE v.agent_id = a.id AND v.version = a.version);

INSERT INTO agent_versions (agent_id, version, config, changelog, is_current, published_by, published_at)
SELECT a.id, a.version, a.config, '初始发布版本', 1, 'admin', CURRENT_TIMESTAMP
FROM agents a
WHERE a.name = '数据分析助手'
  AND NOT EXISTS (SELECT 1 FROM agent_versions v WHERE v.agent_id = a.id AND v.version = a.version);

-- -----------------------------------------------------------------------------
-- 11. 初始化结果自检（可选）
-- -----------------------------------------------------------------------------
-- SELECT 'permissions' AS entity, COUNT(*) AS total FROM permissions
-- UNION ALL SELECT 'roles', COUNT(*) FROM roles
-- UNION ALL SELECT 'users', COUNT(*) FROM users
-- UNION ALL SELECT 'providers', COUNT(*) FROM model_providers
-- UNION ALL SELECT 'models', COUNT(*) FROM models
-- UNION ALL SELECT 'prompts', COUNT(*) FROM prompts
-- UNION ALL SELECT 'knowledge_bases', COUNT(*) FROM knowledge_bases
-- UNION ALL SELECT 'documents', COUNT(*) FROM documents
-- UNION ALL SELECT 'segments', COUNT(*) FROM segments
-- UNION ALL SELECT 'tools', COUNT(*) FROM tools
-- UNION ALL SELECT 'agents', COUNT(*) FROM agents;
