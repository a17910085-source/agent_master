import { apiPromptService } from './api/prompt';

export type { PromptRead, PromptVersionRead, PromptVariableSchema, PageResult } from './api/prompt';
export const promptService = apiPromptService;
