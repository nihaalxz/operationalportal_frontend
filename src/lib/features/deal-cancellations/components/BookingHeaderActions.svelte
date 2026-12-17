<script lang="ts">
	import type { DealCancellationResponse } from '$lib/types/api';

	interface Props {
		isClosed: boolean;
		isStep1Done: boolean;
		isReceptionist: boolean;
		processingStatus: string;
		hasLinkedRecipient: boolean;
		dealCancellation: DealCancellationResponse | null;
		onOpenClose: () => void;
		onOpenDealCancel: () => void;
	}

	let {
		isClosed,
		isStep1Done,
		isReceptionist,
		processingStatus,
		hasLinkedRecipient,
		dealCancellation,
		onOpenClose,
		onOpenDealCancel
	}: Props = $props();

	const normStatus = $derived((processingStatus || '').trim().toLowerCase());
	const isCancellableStatus = $derived(
		normStatus === 'pending' ||
			normStatus === 'under review' ||
			normStatus === 'under_review' ||
			normStatus === 'document update requested' ||
			normStatus === 'document_update_requested' ||
			normStatus === 'documents resubmitted' ||
			normStatus === 'documents_resubmitted' ||
			normStatus === 'operator work complete' ||
			normStatus === 'operator_work_complete' ||
			normStatus === 'govt portal processing' ||
			normStatus === 'govt_portal_processing' ||
			normStatus === 'approved'
	);
	const isDealCancelPending = $derived((dealCancellation?.status || '').toLowerCase() === 'pending');
	const canDealCancel = $derived(
		!isReceptionist &&
			isStep1Done &&
			!isClosed &&
			isCancellableStatus &&
			hasLinkedRecipient &&
			!isDealCancelPending
	);
</script>

{#if isClosed}
	<span class="inline-flex items-center gap-1.5 text-xs px-3.5 py-1.5 rounded-lg font-bold bg-slate-900 text-white dark:bg-slate-800 dark:text-white border border-slate-700 shadow-xs uppercase tracking-wide">
		<svg class="w-4 h-4 text-amber-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
		<span>Closed &amp; Locked</span>
	</span>
{:else if isStep1Done && !isReceptionist}
	<button
		type="button"
		class="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg transition-all shadow-xs cursor-pointer"
		onclick={onOpenClose}
		title="Close this application and lock all operational workflows"
	>
		<svg class="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
		<span>Close Application</span>
	</button>

	{#if isDealCancelPending}
		<span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 uppercase tracking-wide">
			<span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
			<span>Deal Cancel Pending</span>
		</span>
	{:else if canDealCancel}
		<button
			type="button"
			class="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 border border-rose-800 rounded-lg transition-all shadow-xs cursor-pointer"
			onclick={onOpenDealCancel}
			title="Request deal cancellation and recredit net amount (payable minus approved supplier/govt fee) to Head/Agent"
		>
			<svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>
			<span>Deal Cancel</span>
		</button>
	{/if}
{/if}
