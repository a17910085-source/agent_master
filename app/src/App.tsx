import type { ReactElement } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import DashboardLayout from './layouts/DashboardLayout'
import AuthGuard from './components/AuthGuard'
import RequirePermission from './components/RequirePermission'
import { PermissionProvider } from './contexts/PermissionContext'
import { ToastProvider } from './contexts/ToastContext'
import { ROUTE_PERMISSIONS } from './config/access'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import Forbidden from './pages/errors/Forbidden'
import { AgentList, AgentCreate, AgentDetail, AgentTest, AgentVersions, AgentMonitor } from './pages/agent'
import { ModelList, ModelProviders, ModelCreate, ModelTest } from './pages/model'
import { PromptList, PromptCreate, PromptVersions } from './pages/prompt'
import { KnowledgeList, KnowledgeCreate, KnowledgeDetail, KnowledgeDocuments, KnowledgeSegments, KnowledgeTest } from './pages/knowledge'
import { ToolList, ToolCreate, ToolDetail } from './pages/tool'
import { ConversationList, ConversationDetail } from './pages/conversation'
import { AnalyticsUsage, AnalyticsCosts, AnalyticsEvaluation } from './pages/analytics'
import { SystemUsers, SystemRoles, SystemPermissions, SystemApiKeys, SystemAudit, SystemAlerts, SystemSettings } from './pages/system'

function guarded(path: string, element: ReactElement) {
  return <RequirePermission permission={ROUTE_PERMISSIONS[path]}>{element}</RequirePermission>
}

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <PermissionProvider>
          <Routes>
            {/* Login Route - Outside DashboardLayout */}
            <Route path="/login" element={<Login />} />

            {/* Main App Routes - Inside DashboardLayout, protected by AuthGuard */}
            <Route path="/" element={<AuthGuard><DashboardLayout /></AuthGuard>}>
              <Route index element={guarded('/', <Dashboard />)} />

              {/* Auth-only Routes */}
              <Route path="profile" element={<Profile />} />
              <Route path="settings" element={<Settings />} />
              <Route path="403" element={<Forbidden />} />

              {/* Agent Routes */}
              <Route path="agents" element={guarded('/agents', <AgentList />)} />
              <Route path="agents/create" element={guarded('/agents/create', <AgentCreate />)} />
              <Route path="agents/:id" element={guarded('/agents/:id', <AgentDetail />)} />
              <Route path="agents/:id/edit" element={guarded('/agents/:id/edit', <AgentCreate />)} />
              <Route path="agents/:id/test" element={guarded('/agents/:id/test', <AgentTest />)} />
              <Route path="agents/:id/versions" element={guarded('/agents/:id/versions', <AgentVersions />)} />
              <Route path="agents/:id/monitor" element={guarded('/agents/:id/monitor', <AgentMonitor />)} />

              {/* Model Routes */}
              <Route path="models" element={guarded('/models', <ModelList />)} />
              <Route path="models/create" element={guarded('/models/create', <ModelCreate />)} />
              <Route path="models/:id/edit" element={guarded('/models/:id/edit', <ModelCreate />)} />
              <Route path="models/:id/test" element={guarded('/models/:id/test', <ModelTest />)} />
              <Route path="models/providers" element={guarded('/models/providers', <ModelProviders />)} />

              {/* Prompt Routes */}
              <Route path="prompts" element={guarded('/prompts', <PromptList />)} />
              <Route path="prompts/create" element={guarded('/prompts/create', <PromptCreate />)} />
              <Route path="prompts/:id/edit" element={guarded('/prompts/:id/edit', <PromptCreate />)} />
              <Route path="prompts/:id/versions" element={guarded('/prompts/:id/versions', <PromptVersions />)} />

              {/* Knowledge Routes */}
              <Route path="knowledge" element={guarded('/knowledge', <KnowledgeList />)} />
              <Route path="knowledge/create" element={guarded('/knowledge/create', <KnowledgeCreate />)} />
              <Route path="knowledge/:id" element={guarded('/knowledge/:id', <KnowledgeDetail />)} />
              <Route path="knowledge/:id/documents" element={guarded('/knowledge/:id/documents', <KnowledgeDocuments />)} />
              <Route path="knowledge/:id/segments" element={guarded('/knowledge/:id/segments', <KnowledgeSegments />)} />
              <Route path="knowledge/:id/test" element={guarded('/knowledge/:id/test', <KnowledgeTest />)} />

              {/* Tool Routes */}
              <Route path="tools" element={guarded('/tools', <ToolList />)} />
              <Route path="tools/create" element={guarded('/tools/create', <ToolCreate />)} />
              <Route path="tools/:id" element={guarded('/tools/:id', <ToolDetail />)} />
              <Route path="tools/:id/edit" element={guarded('/tools/:id/edit', <ToolCreate />)} />

              {/* Conversation Routes */}
              <Route path="conversations" element={guarded('/conversations', <ConversationList />)} />
              <Route path="conversations/:id" element={guarded('/conversations/:id', <ConversationDetail />)} />

              {/* Analytics Routes */}
              <Route path="analytics" element={guarded('/analytics', <AnalyticsUsage />)} />
              <Route path="analytics/costs" element={guarded('/analytics/costs', <AnalyticsCosts />)} />
              <Route path="analytics/evaluation" element={guarded('/analytics/evaluation', <AnalyticsEvaluation />)} />

              {/* System Routes */}
              <Route path="system/users" element={guarded('/system/users', <SystemUsers />)} />
              <Route path="system/roles" element={guarded('/system/roles', <SystemRoles />)} />
              <Route path="system/permissions" element={guarded('/system/permissions', <SystemPermissions />)} />
              <Route path="system/api-keys" element={guarded('/system/api-keys', <SystemApiKeys />)} />
              <Route path="system/audit" element={guarded('/system/audit', <SystemAudit />)} />
              <Route path="system/alerts" element={guarded('/system/alerts', <SystemAlerts />)} />
              <Route path="system/settings" element={guarded('/system/settings', <SystemSettings />)} />
              <Route path="*" element={<div className="p-6 text-center text-muted-foreground">页面开发中...</div>} />
            </Route>
          </Routes>
        </PermissionProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}

export default App
