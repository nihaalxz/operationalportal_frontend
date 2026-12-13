import { apiFetch } from '$lib/api/api-client';

export interface StaffSalaryProfileSummary {
	salaryProfileId: number;
	portalType: string;
	portalUserId: number;
	employeeName: string;
	employeeEmail: string;
	employeeCode: string;
	designation?: string | null;
	basicSalary: number;
	defaultMonthlyIncentive: number;
	currency: string;
	wallet: number;
	walletStatus: string;
	effectiveFrom: string;
	status: string;
	lastAccruedMonth?: number | null;
	lastAccruedYear?: number | null;
	lastTransactionAt?: string | null;
}

export interface StaffSalaryWalletTransaction {
	id: number;
	salaryProfileId: number;
	transactionType: string;
	amount: number;
	balanceBefore: number;
	balanceAfter: number;
	payrollMonth?: number | null;
	payrollYear?: number | null;
	salaryPaymentId?: number | null;
	financialTransactionId?: number | null;
	description: string;
	remarks?: string | null;
	createdBy: number;
	createdAt: string;
}

export interface StaffSalaryWalletResponse {
	hasProfile: boolean;
	profile: StaffSalaryProfileSummary | null;
	transactions: StaffSalaryWalletTransaction[];
}

export interface SalaryWalletFilterParams {
	month?: number | null;
	year?: number | null;
	type?: string;
}

export async function getProfileSalaryWallet(
	params?: SalaryWalletFilterParams,
	signal?: AbortSignal
): Promise<StaffSalaryWalletResponse> {
	const search = new URLSearchParams();
	if (params?.month) search.set('month', String(params.month));
	if (params?.year) search.set('year', String(params.year));
	if (params?.type) search.set('type', params.type);
	const qs = search.toString();
	const url = qs
		? `/api/auth/profile/salary-wallet?${qs}`
		: '/api/auth/profile/salary-wallet';
	return apiFetch<StaffSalaryWalletResponse>(url, { signal });
}
