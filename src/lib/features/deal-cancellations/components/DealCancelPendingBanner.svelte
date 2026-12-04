<script lang="ts">
	import type { DealCancellationResponse } from '$lib/types/api';
	import { formatAmount, formatDateTime } from '$lib/utils';
	import { isOperationalAdmin } from '$lib/stores/auth';

	interface Props {
		dealCancellation: DealCancellationResponse;
	}

	let { dealCancellation }: Props = $props();
</script>

<div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-amber-500/10 border border-amber-500/25 rounded-xl">
	<div class="space-y-1">
		<div class="flex items-center gap-2">
			<span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
			<p class="text-sm font-bold text-amber-800 dark:text-amber-300">Deal Cancellation Pending Operator Admin Approval</p>
		</div>
		<p class="text-xs text-muted-foreground leading-relaxed">
			Requested by <span class="font-semibold text-foreground">{dealCancellation.requestedByName}</span> on {formatDateTime(dealCancellation.requestedAt)}.
			Once approved by Operator Admin, <span class="font-mono font-bold text-foreground">{formatAmount(dealCancellation.recreditAmount)}</span> will be recredited to <span class="font-semibold text-foreground">{dealCancellation.recipientName}</span>{#if (dealCancellation.approvedSupplierCost || 0) > 0} (<span class="font-mono">{formatAmount(dealCancellation.payableAmount)}</span> payable minus <span class="font-mono">{formatAmount(dealCancellation.approvedSupplierCost)}</span> approved supplier/govt cost){/if}.
			{#if dealCancellation.reason}
				<span class="block mt-1 italic">Reason: {dealCancellation.reason}</span>
			{/if}
		</p>
	</div>
	{#if $isOperationalAdmin}
		<a
			href="/deal-cancellations"
			class="shrink-0 px-4 py-2 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded-lg shadow-xs transition-colors"
		>
			Review in Deal Cancellations
		</a>
	{/if}
</div>
