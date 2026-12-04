<script lang="ts">
	import { formatAmount } from '$lib/utils';
	import {
		createDealCancellationRequest,
		type DealCancelServiceType
	} from '../api/deal-cancellations-api';

	interface Props {
		open: boolean;
		serviceType: DealCancelServiceType;
		entityId: number;
		documentNumber?: string | null;
		clientType?: string | null;
		recipientName: string;
		payableAmount: number;
		approvedSupplierCost?: number;
		onClose: () => void;
		onSubmitted: () => Promise<void> | void;
	}

	let {
		open = $bindable(false),
		serviceType,
		entityId,
		documentNumber,
		clientType,
		recipientName,
		payableAmount,
		approvedSupplierCost = 0,
		onClose,
		onSubmitted
	}: Props = $props();

	const netRecredit = $derived(Math.max(0, (payableAmount || 0) - (approvedSupplierCost || 0)));
	const hasApprovedCost = $derived((approvedSupplierCost || 0) > 0);

	let reason = $state('');
	let isSubmitting = $state(false);
	let errorMsg = $state('');

	$effect(() => {
		if (open) {
			reason = '';
			errorMsg = '';
		}
	});

	async function handleSubmit() {
		isSubmitting = true;
		errorMsg = '';
		try {
			await createDealCancellationRequest(serviceType, entityId, reason);
			open = false;
			await onSubmitted();
		} catch (err: any) {
			errorMsg = err?.message || 'Failed to submit deal cancellation request.';
		} finally {
			isSubmitting = false;
		}
	}
</script>

{#if open}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs" role="dialog" aria-modal="true">
		<div class="bg-background border border-border w-full max-w-md rounded-xl shadow-lg flex flex-col">
			<div class="flex items-center justify-between px-5 py-4 border-b border-border">
				<div class="flex items-center gap-2 text-foreground font-bold">
					<svg class="w-5 h-5 text-rose-600 dark:text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>
					<h2 class="text-base">Request Deal Cancellation</h2>
				</div>
				<button type="button" class="text-muted-foreground hover:text-foreground text-lg cursor-pointer" onclick={onClose} aria-label="Close modal">&times;</button>
			</div>

			<div class="p-5 space-y-4 text-xs">
				{#if errorMsg}
					<div class="p-3 rounded-lg bg-destructive/10 text-destructive border border-destructive/20 font-medium" role="alert">
						{errorMsg}
					</div>
				{/if}

				<div class="p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-lg space-y-1.5">
					<p class="font-bold text-amber-800 dark:text-amber-300">Pending Operator Admin Approval</p>
					<p class="text-muted-foreground leading-relaxed">
						Submitting this request holds processing and sends it to the Operator Admin Deal Cancellations queue. Once approved by Admin, <span class="font-mono font-bold text-foreground">{formatAmount(netRecredit)}</span> will be recredited to the {(clientType || '').toLowerCase() === 'agent' ? 'Agent wallet' : 'Customer Head'}.
					</p>
				</div>

				<div class="space-y-2 border border-border rounded-lg p-3 bg-muted/20">
					<div class="flex justify-between py-0.5">
						<span class="text-muted-foreground">Document Number:</span>
						<span class="font-mono font-bold text-foreground">{documentNumber || `#${entityId}`}</span>
					</div>
					<div class="flex justify-between py-0.5 border-t border-border/50">
						<span class="text-muted-foreground">{(clientType || '').toLowerCase() === 'agent' ? 'Agent' : 'Customer Head'}:</span>
						<span class="font-semibold text-foreground">{recipientName}</span>
					</div>
					<div class="flex justify-between py-0.5 border-t border-border/50">
						<span class="text-muted-foreground">Payable Sale Amount:</span>
						<span class="font-mono font-semibold text-foreground">{formatAmount(payableAmount)}</span>
					</div>
					{#if hasApprovedCost}
						<div class="flex justify-between py-0.5 border-t border-border/50">
							<span class="text-muted-foreground">Approved Supplier / Govt Cost:</span>
							<span class="font-mono font-semibold text-amber-700 dark:text-amber-400">-{formatAmount(approvedSupplierCost)}</span>
						</div>
					{/if}
					<div class="flex justify-between py-0.5 border-t border-border/50">
						<span class="text-muted-foreground font-semibold">Net Recredit Amount:</span>
						<span class="font-mono font-bold text-rose-700 dark:text-rose-400">{formatAmount(netRecredit)}</span>
					</div>
				</div>

				<div class="space-y-1.5">
					<label for="deal-cancel-reason" class="font-semibold text-foreground block">Cancellation Reason / Note</label>
					<textarea
						id="deal-cancel-reason"
						rows="3"
						bind:value={reason}
						placeholder="Enter reason for cancelling this deal..."
						class="w-full px-3 py-2 bg-background border border-border rounded-lg text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/20"
					></textarea>
				</div>
			</div>

			<div class="flex justify-end gap-2 px-5 py-3 border-t border-border bg-muted/15 rounded-b-xl">
				<button
					type="button"
					class="px-4 py-2 text-xs font-semibold border border-border bg-background hover:bg-muted text-foreground rounded-lg cursor-pointer"
					onclick={onClose}
					disabled={isSubmitting}
				>
					Cancel
				</button>
				<button
					type="button"
					class="px-4 py-2 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded-lg shadow-xs cursor-pointer disabled:opacity-50"
					onclick={handleSubmit}
					disabled={isSubmitting}
				>
					{isSubmitting ? 'Submitting...' : 'Confirm Deal Cancel'}
				</button>
			</div>
		</div>
	</div>
{/if}
