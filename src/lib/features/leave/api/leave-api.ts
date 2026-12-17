import { apiFetch, BASE_URL, getAccessToken } from '$lib/api/api-client';

export interface LeaveProofDto {
	id: number;
	leaveRequestId: number;
	fileName: string;
	contentType: string;
	sizeBytes: number;
	uploadedAt: string;
}

export interface StaffLeaveRequest {
	id: number;
	portalType: string;
	portalUserId: number;
	salaryProfileId?: number | null;
	staffName: string;
	staffEmail: string;
	employeeCode: string;
	leaveType: 'medical' | 'non_medical' | string;
	durationType: 'half_day' | 'full_day' | 'custom' | string;
	halfDaySession?: string | null;
	startDate: string;
	endDate: string;
	totalDays: number;
	description: string;
	status: string;
	deductFromWallet: boolean;
	walletAdjustmentType?: string | null;
	walletImpactAmount: number;
	walletTransactionId?: number | null;
	reviewRemarks?: string | null;
	reviewedByName?: string | null;
	reviewedAt?: string | null;
	createdAt: string;
	proofs: LeaveProofDto[];
}

export interface OpsSalaryWalletDto {
	profile: {
		salaryProfileId: number;
		employeeName: string;
		employeeCode: string;
		basicSalary: number;
		defaultMonthlyIncentive: number;
		currency: string;
		wallet: number;
		walletStatus: string;
	};
}

export async function fetchMySalaryWallet(): Promise<OpsSalaryWalletDto | null> {
	try {
		return await apiFetch<OpsSalaryWalletDto>('api/leave-requests/my-wallet', { noCache: true });
	} catch (err: any) {
		if (err?.status === 404) return null;
		return null;
	}
}

export async function fetchMyLeaveRequests(): Promise<StaffLeaveRequest[]> {
	return (await apiFetch<StaffLeaveRequest[]>('api/leave-requests', { noCache: true })) || [];
}

export async function fetchLeaveRequestById(id: number | string): Promise<StaffLeaveRequest | null> {
	const numericId = Number(id);
	if (!Number.isFinite(numericId)) return null;
	const list = await fetchMyLeaveRequests();
	return list.find((item) => item.id === numericId) ?? null;
}

export function formatLeaveDuration(
	item: Pick<StaffLeaveRequest, 'durationType' | 'halfDaySession' | 'totalDays'>
): string {
	if (item.durationType === 'half_day') {
		return `Half Day (${item.halfDaySession || 'morning'})`;
	}
	if (item.durationType === 'full_day') {
		return 'Full Day (1 day)';
	}
	return `Custom (${item.totalDays} days)`;
}

export async function submitLeaveRequest(formData: FormData): Promise<StaffLeaveRequest> {
	return await apiFetch<StaffLeaveRequest>('api/leave-requests', {
		method: 'POST',
		body: formData
	});
}

export async function cancelMyLeaveRequest(id: number): Promise<StaffLeaveRequest> {
	return await apiFetch<StaffLeaveRequest>(`api/leave-requests/${id}/cancel`, {
		method: 'PUT'
	});
}

export async function openLeaveProof(leaveId: number, proofId: number): Promise<void> {
	const base = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;
	const token = getAccessToken();
	const res = await fetch(`${base}api/leave-requests/${leaveId}/proofs/${proofId}`, {
		headers: token ? { Authorization: `Bearer ${token}` } : {}
	});
	if (!res.ok) throw new Error(`Unable to open proof (${res.status})`);
	const blob = await res.blob();
	const url = URL.createObjectURL(blob);
	window.open(url, '_blank', 'noopener,noreferrer');
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
