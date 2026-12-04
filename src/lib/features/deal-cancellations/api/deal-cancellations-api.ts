import { apiFetch } from '$lib/api/api-client';
import type {
	DealCancellationListResponse,
	DealCancellationResponse,
	GovtFeeDetailResponse
} from '$lib/types/api';

export type DealCancelServiceType = 'Visa' | 'VFS' | 'Holiday';

export function getApprovedSupplierCost(govtFees?: GovtFeeDetailResponse[] | null): number {
	if (!govtFees || govtFees.length === 0) return 0;
	return govtFees
		.filter((f) => {
			const s = (f.status || '').toLowerCase();
			return (
				s === 'verified' ||
				s === 'paid' ||
				s === 'approved' ||
				s === 'posted' ||
				!!f.accountsPaymentId ||
				!!f.accounts_payment_id ||
				!!(f as any).AccountsPaymentId
			);
		})
		.reduce((sum, f) => sum + (f.amount || 0), 0);
}

export async function createDealCancellationRequest(
	serviceType: DealCancelServiceType,
	entityId: number,
	reason?: string
): Promise<DealCancellationResponse> {
	return apiFetch<DealCancellationResponse>('/api/deal-cancellations', {
		method: 'POST',
		body: JSON.stringify({
			serviceType,
			entityId: Number(entityId),
			reason: reason?.trim() || null
		})
	});
}

export async function getEntityDealCancellation(
	serviceType: DealCancelServiceType,
	entityId: number
): Promise<DealCancellationResponse | null> {
	const res = await apiFetch<{ request: DealCancellationResponse | null }>(
		'/api/deal-cancellations/entity',
		{
			params: { serviceType, entityId: Number(entityId) }
		}
	);
	return res?.request ?? null;
}

export async function fetchDealCancellations(params: {
	status?: string;
	serviceType?: string;
	search?: string;
	page?: number;
	pageSize?: number;
}): Promise<DealCancellationListResponse> {
	return apiFetch<DealCancellationListResponse>('/api/deal-cancellations', {
		params: {
			status: params.status ?? 'Pending',
			serviceType: params.serviceType ?? 'All',
			search: params.search?.trim() || undefined,
			page: params.page ?? 1,
			pageSize: params.pageSize ?? 20
		}
	});
}

export async function fetchPendingDealCancelCount(): Promise<number> {
	const res = await apiFetch<{ count: number }>('/api/deal-cancellations/pending-count');
	return res?.count ?? 0;
}

export async function approveDealCancellation(
	id: number,
	reviewNote?: string,
	additionalDeduction = 0
): Promise<DealCancellationResponse> {
	return apiFetch<DealCancellationResponse>(`/api/deal-cancellations/${id}/approve`, {
		method: 'POST',
		body: JSON.stringify({
			reviewNote: reviewNote?.trim() || null,
			additionalDeduction: Number(additionalDeduction) || 0
		})
	});
}

export async function rejectDealCancellation(
	id: number,
	reviewNote?: string
): Promise<DealCancellationResponse> {
	return apiFetch<DealCancellationResponse>(`/api/deal-cancellations/${id}/reject`, {
		method: 'POST',
		body: JSON.stringify({ reviewNote: reviewNote?.trim() || null })
	});
}
