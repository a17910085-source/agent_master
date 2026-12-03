export interface Conversation {
  id: string
  agentId: string
  agentName: string
  userId: string
  userName: string
  status: 'active' | 'completed' | 'failed'
  turnCount: number
  tokenUsage: number
  cost: number
  duration: number
  satisfaction?: number
  startedAt: string
  endedAt?: string
  errorMessage?: string
  tags?: string[]
}

export interface ConversationTurn {
  id: string
  conversationId: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  tokenCount: number
  toolCalls?: unknown[]
}

export interface TokenUsage {
  prompt: number
  completion: number
  total: number
}

export interface TraceStepMetadata {
  knowledgeBaseId?: string
  topK?: number
  toolId?: string
  toolName?: string
  [key: string]: unknown
}

export interface TraceStep {
  id: string
  turnId: string
  type: 'llm' | 'tool' | 'retrieval' | 'prompt_build'
  name: string
  input?: unknown
  output?: unknown
  startTime: string
  endTime: string
  duration: number
  tokenUsage?: TokenUsage
  status: 'success' | 'failed'
  metadata?: TraceStepMetadata
}

export interface ConversationPage {
  data: Conversation[]
  total: number
  page: number
  pageSize: number
}
