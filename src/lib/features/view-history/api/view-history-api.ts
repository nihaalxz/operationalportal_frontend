import { apiFetch } from '$lib/api/api-client';
import type {
  TrackApplicationViewRequest,
  TrackApplicationViewResponse,
  ViewHistoryDetailEventsResponse,
  ViewHistoryEventsListResponse,
  ViewHistoryServiceType,
  ViewHistorySummaryListResponse
} from '$lib/types/api';

export interface ViewHistoryQueryParams {
  serviceType?: string;
  role?: string;
  viewerUserId?: number | string;
  eventType?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

/**
 * Records a single application detail view for Operator or Receptionist sessions.
 * Failures are swallowed by callers so tracking never blocks rendering.
 */
export async function trackApplicationView(
  payload: TrackApplicationViewRequest
): Promise<TrackApplicationViewResponse> {
  return apiFetch<TrackApplicationViewResponse>('/api/view-history/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

/**
 * Creates a per-page-mount view tracker so post-mutation reloads (`await load()`)
 * do not double-count the same visit, while route parameter changes re-track cleanly.
 */
export function createPageViewTracker(serviceType: ViewHistoryServiceType) {
  let lastTrackedKey = '';

  return (payload: Omit<TrackApplicationViewRequest, 'serviceType'>) => {
    if (!Number.isFinite(payload.entityId) || payload.entityId <= 0) return;

    const key = `${serviceType}:${payload.entityId}`;
    if (lastTrackedKey === key) return;
    lastTrackedKey = key;

    void trackApplicationView({
      serviceType,
      ...payload
    }).catch(() => {});
  };
}

function buildQueryString(params: ViewHistoryQueryParams): string {
  const query = new URLSearchParams();
  if (params.serviceType) query.set('serviceType', params.serviceType);
  if (params.role) query.set('role', params.role);
  if (params.viewerUserId) query.set('viewerUserId', String(params.viewerUserId));
  if (params.eventType) query.set('eventType', params.eventType);
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.fromDate) query.set('fromDate', params.fromDate);
  if (params.toDate) query.set('toDate', params.toDate);
  if (params.sort) query.set('sort', params.sort);
  if (params.page) query.set('page', String(params.page));
  if (params.pageSize) query.set('pageSize', String(params.pageSize));
  const encoded = query.toString();
  return encoded ? `?${encoded}` : '';
}

/**
 * Fetches grouped (Application x Viewer) visit summaries for Operations Admin.
 */
export async function fetchViewHistorySummary(
  params: ViewHistoryQueryParams = {}
): Promise<ViewHistorySummaryListResponse> {
  return apiFetch<ViewHistorySummaryListResponse>(`/api/view-history${buildQueryString(params)}`);
}

/**
 * Fetches the chronological timeline of individual view events for Operations Admin.
 */
export async function fetchViewHistoryTimeline(
  params: ViewHistoryQueryParams = {}
): Promise<ViewHistoryEventsListResponse> {
  return apiFetch<ViewHistoryEventsListResponse>(`/api/view-history/events${buildQueryString(params)}`);
}

/**
 * Fetches all exact timestamps for a single summary row (Application x Viewer).
 */
export async function fetchViewHistoryItemEvents(
  summaryId: number
): Promise<ViewHistoryDetailEventsResponse> {
  return apiFetch<ViewHistoryDetailEventsResponse>(`/api/view-history/${summaryId}/events`);
}
