import { USE_MOCK } from './config'
import { mockDashboardService } from './mock/dashboard'
import { agentService } from './agent'
import { modelService } from './model'
import { knowledgeService } from './knowledge'
import { toolService } from './tool'
import type { DashboardStats, TrendData, AgentRanking, Alert, ResourceUsage } from './types/dashboard'

const EMPTY_PAGE = { items: [], total: 0, page: 1, page_size: 1 } as const

async function safe<T>(promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise
  } catch {
    return fallback
  }
}

/**
 * 工作台数据来自现有业务接口的实时统计。
 * 对话/费用等 P1 指标后端尚未实现，返回 0/空列表，不伪造数据。
 */
const apiDashboardService = {
  async getDashboardStats(): Promise<DashboardStats> {
    const [agents, models, knowledgeBases, tools] = await Promise.all([
      safe(agentService.getAgents({ page: 1, page_size: 100 }), { ...EMPTY_PAGE, items: [] as never[] }),
      safe(modelService.getModels({ page: 1, page_size: 1 }), { ...EMPTY_PAGE, items: [] as never[] }),
      safe(knowledgeService.getKnowledgeBases({ page: 1, page_size: 1 }), { ...EMPTY_PAGE, items: [] as never[] }),
      safe(toolService.getTools({ page: 1, page_size: 1 }), { ...EMPTY_PAGE, items: [] as never[] }),
    ])

    const activeAgents = agents.items.filter((agent) => agent.status === 'active').length
    return {
      todayCalls: 0,
      todayCallsTrend: 0,
      tokenUsage: 0,
      tokenUsageTrend: 0,
      cost: 0,
      costTrend: 0,
      activeAgents,
      totalAgents: agents.total || agents.items.length,
      activeAgentsTrend: 0,
      // 下列字段用于资源概览，页面按需读取
      modelCount: models.total,
      knowledgeBaseCount: knowledgeBases.total,
      toolCount: tools.total,
    } as DashboardStats
  },

  async getTrendData(): Promise<TrendData[]> {
    return []
  },

  async getTopAgents(): Promise<AgentRanking[]> {
    const result = await safe(agentService.getAgents({ page: 1, page_size: 100 }), {
      ...EMPTY_PAGE,
      items: [] as never[],
    })
    return [...result.items]
      .sort((a, b) => b.call_count_7d - a.call_count_7d)
      .slice(0, 5)
      .map((agent) => ({
        agentId: String(agent.id),
        agentName: agent.name,
        calls: agent.call_count_7d,
        successRate: agent.success_rate,
        avgLatency: 0,
      }))
  },

  async getRecentAlerts(): Promise<Alert[]> {
    return []
  },

  async getResourceUsage(): Promise<ResourceUsage[]> {
    const stats = await this.getDashboardStats()
    const rows = [
      { name: 'Agent', used: stats.totalAgents, unit: '个' },
      { name: '模型', used: (stats as DashboardStats & { modelCount?: number }).modelCount ?? 0, unit: '个' },
      { name: '知识库', used: (stats as DashboardStats & { knowledgeBaseCount?: number }).knowledgeBaseCount ?? 0, unit: '个' },
      { name: '工具', used: (stats as DashboardStats & { toolCount?: number }).toolCount ?? 0, unit: '个' },
    ]
    return rows.map((row) => {
      const total = Math.max(row.used, 1)
      return {
        ...row,
        total,
        percentage: Math.round((row.used / total) * 100),
      }
    })
  },
}

export const dashboardService = USE_MOCK ? mockDashboardService : apiDashboardService
