import { fetchPendingDealCancelCount } from '../api/deal-cancellations-api';

let pendingDealCancelCountState = $state(0);

export function getPendingDealCancelCount(): number {
	return pendingDealCancelCountState;
}

export async function refreshPendingDealCancelCount(): Promise<void> {
	try {
		pendingDealCancelCountState = await fetchPendingDealCancelCount();
	} catch {
		// silent background refresh error
	}
}
