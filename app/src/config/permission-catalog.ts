export type PermissionPriority = 'P0' | 'P1' | 'P2'

export interface PermissionDef {
  code: string
  name: string
  resource: string
  action: string
  priority: PermissionPriority
  description: string
}

export const RESERVED_ALL_CODE = '*'

export const RESOURCE_LABELS: Record<string, string> = {
  dashboard: '工作台',
  user: '用户',
  role: '角色',
  permission: '权限',
  agent: 'Agent',
  prompt: 'Prompt',
  knowledge: '知识库',
  tool: '工具',
  model: '模型',
  provider: '供应商',
  conversation: '对话',
  analytics: '统计',
  system: '系统',
}

export const RESOURCE_ORDER = Object.keys(RESOURCE_LABELS)

const def = (
  code: string,
  name: string,
  priority: PermissionPriority,
  description: string,
): PermissionDef => {
  const [resource, action] = code.split(':')
  return { code, name, resource, action, priority, description }
}

export const PERMISSION_CATALOG: PermissionDef[] = [
  def('dashboard:view', '查看工作台', 'P0', '访问首页数据大盘'),
  def('user:list', '查看用户', 'P0', '用户列表、详情、角色查询'),
  def('user:create', '创建用户', 'P0', '新建账号'),
  def('user:update', '修改用户', 'P0', '修改基础信息、启用/禁用'),
  def('user:delete', '删除用户', 'P0', '删除账号（受保护规则约束）'),
  def('user:reset-password', '重置用户密码', 'P0', '管理员重置他人密码'),
  def('user:assign-role', '分配用户角色', 'P0', '修改用户角色集合'),
  def('role:list', '查看角色', 'P0', '角色列表与详情'),
  def('role:create', '创建角色', 'P0', '新建自定义角色'),
  def('role:update', '修改角色', 'P0', '修改名称、描述、数据范围'),
  def('role:delete', '删除角色', 'P0', '删除未被引用的自定义角色'),
  def('role:assign-permission', '分配角色权限', 'P0', '修改角色权限集合'),
  def('permission:list', '查看权限', 'P0', '权限目录查询'),
  def('permission:create', '创建权限', 'P2', '手工新增权限码'),
  def('permission:update', '修改权限', 'P2', '修改权限名称/描述'),
  def('permission:delete', '删除权限', 'P2', '删除未被引用的权限'),
  def('system:settings', '系统配置', 'P1', '平台参数配置'),
  def('system:api-key', 'API密钥管理', 'P1', 'API Key 管理'),
  def('system:audit', '审计日志', 'P1', '查看审计记录'),
  def('system:alert', '告警规则', 'P1', '告警规则管理'),
  def('agent:list', '查看Agent', 'P0', '列表、详情、版本列表'),
  def('agent:create', '创建Agent', 'P0', '新建 Agent'),
  def('agent:update', '编辑Agent', 'P0', '修改配置'),
  def('agent:delete', '删除Agent', 'P0', '删除 Agent'),
  def('agent:publish', '发布/下线Agent', 'P0', '启停与发布'),
  def('agent:rollback', '回滚Agent版本', 'P0', '版本回滚'),
  def('agent:test', '测试Agent', 'P1', '调试对话（接口待建）'),
  def('agent:monitor', '查看Agent监控', 'P1', '运行监控（接口待建）'),
  def('prompt:list', '查看Prompt', 'P0', '列表、详情、版本'),
  def('prompt:create', '创建Prompt', 'P0', '新建模板'),
  def('prompt:update', '编辑Prompt', 'P0', '修改内容'),
  def('prompt:delete', '删除Prompt', 'P0', '删除模板'),
  def('prompt:publish', '发布Prompt', 'P0', '发布版本'),
  def('prompt:rollback', '回滚Prompt版本', 'P0', '版本回滚'),
  def('prompt:test', '测试Prompt', 'P1', '变量渲染与调试（接口待建）'),
  def('knowledge:list', '查看知识库', 'P0', '知识库、文档、分段查询'),
  def('knowledge:create', '创建知识库', 'P0', '新建知识库'),
  def('knowledge:update', '编辑知识库', 'P0', '修改配置、重试文档'),
  def('knowledge:delete', '删除知识库', 'P0', '删除知识库及文档'),
  def('knowledge:upload', '上传文档', 'P0', '上传/删除文档'),
  def('knowledge:reindex', '重建索引', 'P1', '重新向量化（接口待建）'),
  def('knowledge:retrieval-test', '检索测试', 'P0', '召回测试'),
  def('tool:list', '查看工具', 'P0', '列表与详情'),
  def('tool:create', '创建工具', 'P0', '注册工具'),
  def('tool:update', '编辑工具', 'P0', '修改配置'),
  def('tool:delete', '删除工具', 'P0', '删除工具'),
  def('tool:test', '测试工具', 'P0', '参数调试'),
  def('model:list', '查看模型', 'P0', '模型列表与详情'),
  def('model:create', '创建模型', 'P0', '新增模型'),
  def('model:update', '编辑模型', 'P0', '修改参数'),
  def('model:delete', '删除模型', 'P0', '删除模型'),
  def('model:test', '测试模型连接', 'P1', '连通性测试（接口待建）'),
  def('provider:list', '查看供应商', 'P0', '供应商列表'),
  def('provider:create', '创建供应商', 'P0', '新增供应商'),
  def('provider:update', '编辑供应商', 'P0', '修改配置'),
  def('provider:delete', '删除供应商', 'P0', '删除供应商'),
  def('provider:test', '测试供应商连接', 'P0', '连通性测试'),
  def('conversation:list', '查看对话列表', 'P1', '对话检索'),
  def('conversation:read', '查看对话详情', 'P1', '消息与链路追踪'),
  def('conversation:export', '导出对话', 'P1', '导出数据'),
  def('conversation:annotate', '标注对话', 'P1', '人工评估'),
  def('analytics:usage', '查用量统计', 'P1', '调用量、Token'),
  def('analytics:cost', '查费用分析', 'P1', '成本统计'),
  def('analytics:evaluation', '查效果评估', 'P1', '成功率等'),
]

export const PERMISSION_MAP: Record<string, PermissionDef> = Object.fromEntries(
  PERMISSION_CATALOG.map((item) => [item.code, item]),
)

export function getPermission(code: string): PermissionDef | undefined {
  return PERMISSION_MAP[code]
}

export function permissionLabel(code: string): string {
  return PERMISSION_MAP[code]?.name ?? code
}

export function permissionResourceLabel(resource: string): string {
  return RESOURCE_LABELS[resource] ?? resource
}
