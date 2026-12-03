import { apiAgentService } from './api/agent';

export type { AgentRead, AgentVersionRead, PageResult } from './api/agent';
export const agentService = apiAgentService;
