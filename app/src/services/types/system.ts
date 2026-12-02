export interface User {
  id: string
  username: string
  email: string
  name: string
  avatar?: string
  role: string
  status: 'active' | 'inactive'
  department?: string
  lastLoginAt: string
  createdAt: string
}

export interface Role {
  id: string
  name: string
  displayName: string
  description: string
  permissions: string[]
  userCount: number
  isSystem?: boolean
  dataScope?: 'all' | 'own'
  createdAt: string
  updatedAt: string
}

export interface ApiKey {
  id: string
  name: string
  key: string
  status: 'active' | 'disabled' | 'expired'
  permissions: string[]
  rateLimit: number
  usageCount: number
  lastUsedAt: string
  expiresAt?: string
  createdAt: string
  createdBy: string
}

export interface AuditLog {
  id: string
  userId: string
  userName: string
  action: string
  resource: string
  resourceName: string
  details: Record<string, unknown>
  module?: string
  detail?: string
  ipAddress?: string
  ip: string
  userAgent: string
  status: 'success' | 'failed' | 'denied'
  timestamp: string
}

export interface AlertRule {
  id: string
  name: string
  description: string
  condition: {
    metric: string
    operator: 'gt' | 'lt' | 'eq' | 'gte' | 'lte'
    threshold: number
    duration: number
  }
  status: 'enabled' | 'disabled'
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface ActiveAlert {
  id: string
  ruleId: string
  ruleName: string
  level: 'info' | 'warning' | 'error' | 'critical'
  message: string
  triggeredAt: string
  duration: string
  status: 'active' | 'acknowledged' | 'resolved'
}

export interface SystemAlert {
  id: string
  type: 'error' | 'warning' | 'info'
  title: string
  message: string
  source: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  status: 'active' | 'acknowledged' | 'resolved'
  count: number
  firstOccurredAt: string
  lastOccurredAt: string
  acknowledgedBy: string | null
  acknowledgedAt?: string
  resolvedAt?: string
}

export interface SystemSettings {
  systemName: string
  systemDescription: string
  defaultLanguage: string
  defaultModel: string
  defaultTemperature: number
  defaultMaxTokens: number
  smtpServer: string
  smtpPort: number
  senderEmail: string
}
