import { apiKnowledgeService } from './api/knowledge';

export type { KnowledgeBaseRead, DocumentRead, SegmentRead, PageResult, KnowledgeBaseConfig, RetrievalTestResult } from './api/knowledge';
export const knowledgeService = apiKnowledgeService;
