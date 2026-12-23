import { apiFetch } from '$lib/api/api-client';
import type { PagedResponse } from '$lib/types/api';

export interface VisaAgentMonitoringConfigSummary {
  monitoringEnabled: boolean;
  intervalMinutes: number;
  batchSize: number;
  maxRetries: number;
  requireHumanApproval: boolean;
  allowAutomaticVisaApproval: boolean;
  allowAutomaticVisaRejection: boolean;
  timeoutSeconds: number;
  contextLength: number;
  maxConcurrentRequests: number;
}

export interface VisaAgentHealthResponse {
  agentEnabled: boolean;
  ollamaReachable: boolean;
  configuredModel: string;
  configuredModelAvailable: boolean;
  availableModels: string[];
  status: string;
  message?: string | null;
  checkedAtUtc: string;
  configuration: VisaAgentMonitoringConfigSummary;
}

export interface VisaAgentTestConnectionResponse {
  success: boolean;
  agentEnabled: boolean;
  ollamaReachable: boolean;
  configuredModel: string;
  configuredModelAvailable: boolean;
  availableModels: string[];
  latencyMs: number;
  message: string;
  checkedAtUtc: string;
}

export interface VisaAgentStatisticsResponse {
  agentEnabled: boolean;
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
  pendingActionsCount: number;
  confirmedActionsCount: number;
  dismissedActionsCount: number;
  processedSourcesCount: number;
  failedTasksCount: number;
  monitoredApplicationsCount: number;
  applicationsNeedingManualReviewCount: number;
  lastRunAtUtc?: string | null;
  lastRunStatus?: string | null;
}

export interface VisaAgentRunItem {
  id: number;
  runType: string;
  status: string;
  startedAtUtc: string;
  completedAtUtc?: string | null;
  durationMs?: number | null;
  processedCount: number;
  successfulCount: number;
  failedCount: number;
  errorSummary?: string | null;
  triggeredByUserId?: number | null;
  correlationId: string;
}

export interface VisaAgentActionItem {
  id: number;
  runId: number;
  serviceType: string;
  entityId: number;
  applicantId?: number | null;
  actionType: string;
  proposedValue: string;
  previousValue?: string | null;
  confidenceScore: number;
  sourceId?: number | null;
  status: string;
  createdAtUtc: string;
  reviewedAtUtc?: string | null;
  reviewedByUserId?: number | null;
  reviewRemarks?: string | null;
  idempotencyKey: string;
}

export async function getVisaAgentHealth(): Promise<VisaAgentHealthResponse> {
  return apiFetch<VisaAgentHealthResponse>('/api/visa-agent/health', { noCache: true });
}

export async function testVisaAgentConnection(): Promise<VisaAgentTestConnectionResponse> {
  return apiFetch<VisaAgentTestConnectionResponse>('/api/visa-agent/test-connection', {
    method: 'POST',
    noCache: true
  });
}

export async function getVisaAgentStatistics(): Promise<VisaAgentStatisticsResponse> {
  return apiFetch<VisaAgentStatisticsResponse>('/api/visa-agent/statistics', { noCache: true });
}

export async function getVisaAgentRuns(params: {
  page?: number;
  pageSize?: number;
  status?: string;
  runType?: string;
} = {}): Promise<PagedResponse<VisaAgentRunItem>> {
  return apiFetch<PagedResponse<VisaAgentRunItem>>('/api/visa-agent/runs', {
    noCache: true,
    params: {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
      status: params.status || undefined,
      runType: params.runType || undefined
    }
  });
}

export async function getVisaAgentActions(params: {
  page?: number;
  pageSize?: number;
  status?: string;
  entityId?: number;
} = {}): Promise<PagedResponse<VisaAgentActionItem>> {
  return apiFetch<PagedResponse<VisaAgentActionItem>>('/api/visa-agent/actions', {
    noCache: true,
    params: {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
      status: params.status || undefined,
      entityId: params.entityId || undefined
    }
  });
}
