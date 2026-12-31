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
  portalSyncEnabled?: boolean;
  portalSyncPollIntervalMinutes?: number;
  portalSyncCooldownMinutes?: number;
  portalSyncBatchSize?: number;
  portalSyncDelayMs?: number;
  liveCheckerTimeoutSeconds?: number;
  autoMoveToGovtProcessing?: boolean;
  autoApplyApproval?: boolean;
  autoApplyPrinted?: boolean;
  autoApplyRejection?: boolean;
}

export interface VisaAgentSettingsResponse {
  portalSyncEnabled: boolean;
  pollIntervalMinutes: number;
  perVisaCooldownMinutes: number;
  batchSize: number;
  delayBetweenChecksMs: number;
  liveCheckerTimeoutSeconds: number;
  autoMoveToGovtProcessing: boolean;
  autoApplyApproval: boolean;
  autoApplyPrinted: boolean;
  autoApplyRejection: boolean;
  agentEnabled: boolean;
  ollamaTimeoutSeconds: number;
  ollamaContextLength: number;
  ollamaMaxConcurrentRequests: number;
  monitoringMaxRetries: number;
  isCustomized: boolean;
  updatedAtUtc?: string | null;
  updatedByUserId?: number | null;
  scheduledTurnOffAtUtc?: string | null;
  dailyQuietHoursEnabled?: boolean;
  quietHoursStartBahrain?: string | null;
  quietHoursEndBahrain?: string | null;
  isCurrentlyInQuietHours?: boolean;
  quietHoursResumeAtUtc?: string | null;
  isEffectivelyPaused?: boolean;
}

export interface UpdateVisaTrackingStateRequest {
  enabled: boolean;
  scheduledTurnOffAtUtc?: string | null;
  preserveScheduledTurnOff?: boolean;
}

export interface UpdateVisaAgentSettingsRequest {
  portalSyncEnabled: boolean;
  pollIntervalMinutes: number;
  perVisaCooldownMinutes: number;
  batchSize: number;
  delayBetweenChecksMs: number;
  liveCheckerTimeoutSeconds: number;
  autoMoveToGovtProcessing: boolean;
  autoApplyApproval: boolean;
  autoApplyPrinted: boolean;
  autoApplyRejection: boolean;
  agentEnabled: boolean;
  ollamaTimeoutSeconds: number;
  ollamaContextLength: number;
  ollamaMaxConcurrentRequests: number;
  monitoringMaxRetries: number;
  scheduledTurnOffAtUtc?: string | null;
  dailyQuietHoursEnabled?: boolean;
  quietHoursStartBahrain?: string | null;
  quietHoursEndBahrain?: string | null;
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

export interface SystemTrackedVisaCounts {
  totalBahrainCount: number;
  dueNowCount: number;
  monitoringActiveCount: number;
  awaitingPrintCount: number;
  printedCount: number;
  rejectedCount: number;
  manualReviewCount: number;
  missingDetailsCount?: number;
  needsCorrectionCount?: number;
}

export interface SystemTrackedVisaItem {
  entityId: number;
  documentNumber?: string | null;
  salesmanName?: string | null;
  headName?: string | null;
  visaPackName?: string | null;
  applicantNames?: string | null;
  applicantCount: number;
  govtTrackingId?: string | null;
  processingStatus: string;
  paymentStatus: string;
  governmentStatus: string;
  governmentStatusSource?: string | null;
  assignedOperatorName?: string | null;
  monitoringEnabled: boolean;
  requiresManualReview: boolean;
  consecutiveFailures: number;
  isDueNow: boolean;
  lastAttemptAtUtc?: string | null;
  lastSuccessfulCheckAtUtc?: string | null;
  nextCheckAtUtc?: string | null;
  createdAtUtc?: string | null;
  lastFailureOutcome?: string | null;
  lastFailureMessage?: string | null;
  visaGroupId?: string | null;
  groupTotalCount?: number | null;
  groupSequence?: number | null;
  isGroupVisa?: boolean;
}

export interface SystemTrackedVisaListResponse {
  items: SystemTrackedVisaItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: SystemTrackedVisaCounts;
  salesmen?: string[];
}

export interface VisaPortalSyncItemResult {
  entityId: number;
  documentNumber?: string | null;
  outcome: string;
  detectedGovernmentStatus?: string | null;
  appliedProcessingStatus?: string | null;
  message: string;
}

export interface VisaPortalSyncBatchResult {
  success: boolean;
  dueCount: number;
  processedCount: number;
  approvedCount: number;
  rejectedCount: number;
  movedToGovtProcessingCount: number;
  manualReviewCount: number;
  stoppedEarlyDueToPortalLimit: boolean;
  message: string;
  items: VisaPortalSyncItemResult[];
}

export async function getSystemTrackedVisas(params: {
  filter?: string;
  search?: string;
  salesman?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<SystemTrackedVisaListResponse> {
  return apiFetch<SystemTrackedVisaListResponse>('/api/visa-agent/portal-sync/visas', {
    noCache: true,
    params: {
      filter: params.filter || undefined,
      search: params.search || undefined,
      salesman: params.salesman || undefined,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20
    }
  });
}

export async function runPortalSyncBatch(maxBatchSize?: number): Promise<VisaPortalSyncBatchResult> {
  return apiFetch<VisaPortalSyncBatchResult>('/api/visa-agent/portal-sync/run', {
    method: 'POST',
    noCache: true,
    params: maxBatchSize ? { maxBatchSize } : undefined
  });
}

export async function syncSingleVisa(visaId: number): Promise<VisaPortalSyncItemResult> {
  return apiFetch<VisaPortalSyncItemResult>(`/api/visa-agent/visas/${visaId}/sync-check`, {
    method: 'POST',
    noCache: true
  });
}

export async function getVisaAgentSettings(): Promise<VisaAgentSettingsResponse> {
  return apiFetch<VisaAgentSettingsResponse>('/api/visa-agent/settings', { noCache: true });
}

export async function updateVisaAgentSettings(
  payload: UpdateVisaAgentSettingsRequest
): Promise<VisaAgentSettingsResponse> {
  return apiFetch<VisaAgentSettingsResponse>('/api/visa-agent/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    noCache: true
  });
}

export async function resetVisaAgentSettings(): Promise<VisaAgentSettingsResponse> {
  return apiFetch<VisaAgentSettingsResponse>('/api/visa-agent/settings/reset', {
    method: 'POST',
    noCache: true
  });
}

export async function updateVisaTrackingState(
  payload: UpdateVisaTrackingStateRequest
): Promise<VisaAgentSettingsResponse> {
  return apiFetch<VisaAgentSettingsResponse>('/api/visa-agent/settings/tracking-state', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    noCache: true
  });
}
