<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { isOperationalAdmin } from '$lib/stores/auth';
	import {
		fetchDealCancellations,
		approveDealCancellation,
		rejectDealCancellation
	} from '$lib/features/deal-cancellations/api/deal-cancellations-api';
	import { refreshPendingDealCancelCount } from '$lib/features/deal-cancellations/stores/deal-cancel-store.svelte';
	import type {
		DealCancellationResponse,
		DealCancellationSummaryCounts
	} from '$lib/types/api';
	import { formatDate, formatAmount } from '$lib/utils';
	import KpiCard from '$lib/components/KpiCard.svelte';
	import Clock from '@lucide/svelte/icons/clock';
	import Wallet from '@lucide/svelte/icons/wallet';
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import XCircle from '@lucide/svelte/icons/x-circle';

	let items = $state<DealCancellationResponse[]>([]);
	let summary = $state<DealCancellationSummaryCounts>({
		pendingCount: 0,
		pendingTotalAmount: 0,
		approvedCount: 0,
		rejectedCount: 0
	});
	let totalCount = $state(0);
	let page = $state(1);
	let pageSize = $state(20);

	let statusFilter = $state<'Pending' | 'Approved' | 'Rejected' | 'All'>('Pending');
	let serviceTypeFilter = $state<'All' | 'Visa' | 'VFS' | 'Holiday'>('All');
	let searchQuery = $state('');

	let isLoading = $state(true);
	let isRefreshing = $state(false);
	let errorMessage = $state('');
	let toastMessage = $state('');

	// Review modal states
	let approvingItem = $state<DealCancellationResponse | null>(null);
	let rejectingItem = $state<DealCancellationResponse | null>(null);
	let reviewNote = $state('');
	let additionalDeduction = $state<number>(0);
	let isSubmittingReview = $state(false);
	let reviewError = $state('');

	const isVisaApprove = $derived((approvingItem?.serviceType || '').toLowerCase() === 'visa');
	const maxAdditionalDeduction = $derived(
		approvingItem
			? Math.max(0, (approvingItem.payableAmount || 0) - (approvingItem.approvedSupplierCost || 0))
			: 0
	);
	const parsedAdditionalDeduction = $derived(
		isVisaApprove ? Math.max(0, Number(additionalDeduction) || 0) : 0
	);
	const isDeductionOverLimit = $derived(parsedAdditionalDeduction > maxAdditionalDeduction);
	const previewNetRecredit = $derived(
		Math.max(0, maxAdditionalDeduction - parsedAdditionalDeduction)
	);

	function showToast(msg: string) {
		toastMessage = msg;
		setTimeout(() => {
			if (toastMessage === msg) toastMessage = '';
		}, 4500);
	}

	async function loadData(showRefresh = false) {
		if (!$isOperationalAdmin) {
			isLoading = false;
			return;
		}
		if (showRefresh) {
			isRefreshing = true;
		} else {
			isLoading = true;
		}
		errorMessage = '';
		try {
			const res = await fetchDealCancellations({
				status: statusFilter,
				serviceType: serviceTypeFilter,
				search: searchQuery,
				page,
				pageSize
			});
			items = res.items || [];
			totalCount = res.totalCount || 0;
			if (res.summary) summary = res.summary;
			await refreshPendingDealCancelCount();
		} catch (err: any) {
			errorMessage = err?.message || 'Failed to load deal cancellation requests.';
		} finally {
			isLoading = false;
			isRefreshing = false;
		}
	}

	onMount(() => {
		loadData();
	});

	let searchTimeout: ReturnType<typeof setTimeout> | null = null;
	function handleSearchInput() {
		if (searchTimeout) clearTimeout(searchTimeout);
		searchTimeout = setTimeout(() => {
			page = 1;
			loadData(true);
		}, 250);
	}

	function setStatusFilter(next: 'Pending' | 'Approved' | 'Rejected' | 'All') {
		statusFilter = next;
		page = 1;
		loadData(true);
	}

	function openApproveModal(item: DealCancellationResponse) {
		approvingItem = item;
		reviewNote = '';
		additionalDeduction = 0;
		reviewError = '';
	}

	function openRejectModal(item: DealCancellationResponse) {
		rejectingItem = item;
		reviewNote = '';
		reviewError = '';
	}

	async function handleApprove() {
		if (!approvingItem) return;
		if (isDeductionOverLimit) {
			reviewError = `Additional deduction cannot exceed ${formatAmount(maxAdditionalDeduction)}.`;
			return;
		}
		isSubmittingReview = true;
		reviewError = '';
		try {
			const approved = await approveDealCancellation(
				approvingItem.id,
				reviewNote,
				parsedAdditionalDeduction
			);
			const doc = approved.documentNumber || `${approved.serviceType} #${approved.entityId}`;
			const profitSuffix =
				(approved.additionalDeduction || 0) > 0
					? ` Retained ${formatAmount(approved.additionalDeduction)} as profit.`
					: '';
			showToast(
				`Deal cancelled for ${doc}. Recredited ${formatAmount(approved.recreditAmount)} to ${approved.recipientName}.${profitSuffix}`
			);
			approvingItem = null;
			await loadData(true);
		} catch (err: any) {
			reviewError = err?.message || 'Failed to approve deal cancellation.';
		} finally {
			isSubmittingReview = false;
		}
	}

	async function handleReject() {
		if (!rejectingItem) return;
		isSubmittingReview = true;
		reviewError = '';
		try {
			const rejected = await rejectDealCancellation(rejectingItem.id, reviewNote);
			const doc = rejected.documentNumber || `${rejected.serviceType} #${rejected.entityId}`;
			showToast(`Rejected deal cancellation request for ${doc}. Booking stays in pending queue.`);
			rejectingItem = null;
			await loadData(true);
		} catch (err: any) {
			reviewError = err?.message || 'Failed to reject deal cancellation.';
		} finally {
			isSubmittingReview = false;
		}
	}

	function getDetailRoute(item: DealCancellationResponse): string {
		const type = (item.serviceType || '').toLowerCase();
		if (type === 'visa') return `/visas/${item.entityId}`;
		if (type === 'vfs') return `/vfs/${item.entityId}`;
		if (type === 'holiday') return `/holidays/${item.entityId}`;
		return '#';
	}

	function statusBadgeClasses(status: string): string {
		switch (status.toLowerCase()) {
			case 'pending':
				return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
			case 'approved':
				return 'bg-destructive/15 text-destructive border-destructive/30';
			case 'rejected':
				return 'bg-muted text-muted-foreground border-border';
			default:
				return 'bg-muted text-muted-foreground border-border';
		}
	}

	const totalPages = $derived(Math.max(1, Math.ceil(totalCount / pageSize)));
</script>

<svelte:head>
	<title>Deal Cancellations — Texas Operational Portal</title>
</svelte:head>

<div class="space-y-6 max-w-7xl mx-auto">
	{#if !$isOperationalAdmin}
		<div class="bg-card border border-border rounded-xl p-8 flex flex-col sm:flex-row items-start sm:items-center gap-4 shadow-xs">
			<div class="p-3 bg-destructive/10 text-destructive rounded-full border border-destructive/20 shrink-0">
				<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<circle cx="12" cy="12" r="10" />
					<line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
				</svg>
			</div>
			<div>
				<h2 class="text-lg font-bold text-foreground">Access Restricted</h2>
				<p class="text-sm text-muted-foreground mt-0.5">
					Deal Cancellation approvals are restricted to Operations Administrators.
				</p>
				<button
					type="button"
					class="mt-3 px-4 py-2 text-xs font-semibold bg-primary text-primary-foreground rounded-lg hover:opacity-90 cursor-pointer"
					onclick={() => goto('/dashboard')}
				>
					Return to Dashboard
				</button>
			</div>
		</div>
	{:else}
		<!-- Header -->
		<div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-5">
			<div class="space-y-1">
				<div class="flex items-center gap-2.5">
					<h1 class="text-2xl font-bold tracking-tight text-foreground">Deal Cancellations</h1>
					<span class="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
						Admin Approval Queue
					</span>
				</div>
				<p class="text-xs text-muted-foreground">
					Review operator deal-cancel requests on pending or under review Visa, VFS, and Holiday bookings. Approving recredits the net amount (Payable minus approved supplier/govt costs) to the Customer Head or Agent wallet.
				</p>
			</div>
			<button
				type="button"
				class="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-border bg-card hover:bg-muted text-foreground transition-colors cursor-pointer disabled:opacity-50"
				onclick={() => loadData(true)}
				disabled={isRefreshing || isLoading}
			>
				<svg
					class="w-4 h-4 {isRefreshing ? 'animate-spin' : ''}"
					fill="none"
					viewBox="0 0 24 24"
					stroke="currentColor"
					stroke-width="2"
				>
					<polyline points="23 4 23 10 17 10" />
					<polyline points="1 20 1 14 7 14" />
					<path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
				</svg>
				<span>Refresh</span>
			</button>
		</div>

		{#if toastMessage}
			<div class="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between gap-3" role="status">
				<span>{toastMessage}</span>
				<button type="button" class="text-current opacity-70 hover:opacity-100 cursor-pointer" onclick={() => (toastMessage = '')}>&times;</button>
			</div>
		{/if}

		<!-- Summary Cards -->
		<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
			<KpiCard
				variant="light"
				tone="amber"
				title="Pending Approval"
				subtitle="Awaiting admin review"
				value={summary.pendingCount}
			>
				{#snippet icon()}
					<Clock class="w-5 h-5" />
				{/snippet}
			</KpiCard>

			<KpiCard
				variant="light"
				tone="sky"
				title="Pending Recredit Total"
				subtitle="Net wallet recredit"
				value={formatAmount(summary.pendingTotalAmount)}
				valueClass="font-mono"
			>
				{#snippet icon()}
					<Wallet class="w-5 h-5" />
				{/snippet}
			</KpiCard>

			<KpiCard
				variant="light"
				tone="rose"
				title="Approved & Recredited"
				subtitle="Completed cancellations"
				value={summary.approvedCount}
			>
				{#snippet icon()}
					<CheckCircle2 class="w-5 h-5" />
				{/snippet}
			</KpiCard>

			<KpiCard
				variant="light"
				tone="violet"
				title="Rejected Requests"
				subtitle="Returned to queue"
				value={summary.rejectedCount}
			>
				{#snippet icon()}
					<XCircle class="w-5 h-5" />
				{/snippet}
			</KpiCard>
		</div>

		<!-- Filters -->
		<div class="bg-card border border-border rounded-xl p-4 shadow-xs flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
			<div class="flex flex-wrap items-center gap-1.5">
				{#each (['Pending', 'Approved', 'Rejected', 'All'] as const) as tab}
					<button
						type="button"
						class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer {statusFilter === tab
							? 'bg-rose-700 text-white shadow-xs'
							: 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'}"
						onclick={() => setStatusFilter(tab)}
					>
						{tab}
						{#if tab === 'Pending' && summary.pendingCount > 0}
							<span class="ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold {statusFilter === 'Pending' ? 'bg-white/20 text-white' : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'}">
								{summary.pendingCount}
							</span>
						{/if}
					</button>
				{/each}
			</div>

			<div class="flex flex-col sm:flex-row gap-2.5 flex-1 lg:max-w-lg justify-end">
				<select
					bind:value={serviceTypeFilter}
					onchange={() => { page = 1; loadData(true); }}
					class="px-3 py-2 text-xs font-medium bg-background border border-border rounded-lg text-foreground outline-none focus:ring-2 focus:ring-primary/20"
				>
					<option value="All">All Services</option>
					<option value="Visa">Visa Applications</option>
					<option value="VFS">VFS Appointments</option>
					<option value="Holiday">Holiday Packages</option>
				</select>

				<div class="relative flex-1">
					<input
						type="text"
						bind:value={searchQuery}
						oninput={handleSearchInput}
						placeholder="Search ref no, head/agent, salesman, operator..."
						class="w-full pl-3 pr-3 py-2 text-xs bg-background border border-border rounded-lg text-foreground outline-none focus:ring-2 focus:ring-primary/20"
					/>
				</div>
			</div>
		</div>

		{#if errorMessage}
			<div class="p-4 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium" role="alert">
				{errorMessage}
			</div>
		{/if}

		<!-- Table / Empty / Loading -->
		<div class="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
			{#if isLoading}
				<div class="p-10 text-center text-xs text-muted-foreground">Loading deal cancellation requests...</div>
			{:else if items.length === 0}
				<div class="p-12 text-center space-y-2">
					<p class="text-sm font-semibold text-foreground">No deal cancellation requests found</p>
					<p class="text-xs text-muted-foreground">
						{statusFilter === 'Pending'
							? 'No pending deal cancellations are awaiting your review.'
							: 'Try switching status tabs or clearing your search filter.'}
					</p>
				</div>
			{:else}
				<div class="overflow-x-auto">
					<table class="w-full text-left border-collapse text-xs">
						<thead>
							<tr class="border-b border-border bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
								<th class="py-3 px-4 font-bold">Booking Ref</th>
								<th class="py-3 px-4 font-bold">Service</th>
								<th class="py-3 px-4 font-bold">Head / Agent</th>
								<th class="py-3 px-4 font-bold">Salesman</th>
								<th class="py-3 px-4 font-bold text-right">Payable</th>
								<th class="py-3 px-4 font-bold text-right">Approved Cost</th>
								<th class="py-3 px-4 font-bold text-right">Deduction (Profit)</th>
								<th class="py-3 px-4 font-bold text-right">Net Recredit</th>
								<th class="py-3 px-4 font-bold">Requested By</th>
								<th class="py-3 px-4 font-bold">Reason</th>
								<th class="py-3 px-4 font-bold">Status</th>
								<th class="py-3 px-4 font-bold text-right">Actions</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-border">
							{#each items as item (item.id)}
								<tr class="hover:bg-muted/25 transition-colors">
									<td class="py-3.5 px-4 whitespace-nowrap">
										<a
											href={getDetailRoute(item)}
											class="font-mono font-bold text-primary hover:underline"
										>
											{item.documentNumber || `#${item.entityId}`}
										</a>
									</td>
									<td class="py-3.5 px-4 whitespace-nowrap">
										<span class="px-2 py-0.5 rounded-md bg-muted border border-border font-semibold text-[11px]">
											{item.serviceType}
										</span>
									</td>
									<td class="py-3.5 px-4">
										<div class="font-semibold text-foreground">{item.recipientName}</div>
										<div class="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
											{item.clientType === 'agent' ? 'Agent Wallet' : 'Customer Head'}
										</div>
									</td>
									<td class="py-3.5 px-4 whitespace-nowrap font-medium text-foreground">
										{item.salesmanName || '—'}
									</td>
									<td class="py-3.5 px-4 text-right font-mono text-muted-foreground whitespace-nowrap">
										{formatAmount(item.payableAmount)}
									</td>
									<td class="py-3.5 px-4 text-right font-mono whitespace-nowrap {(item.approvedSupplierCost || 0) > 0 ? 'font-semibold text-amber-700 dark:text-amber-400' : 'text-muted-foreground/60'}">
										{formatAmount(item.approvedSupplierCost || 0)}
									</td>
									<td class="py-3.5 px-4 text-right font-mono whitespace-nowrap {(item.additionalDeduction || 0) > 0 ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground/60'}">
										{formatAmount(item.additionalDeduction || 0)}
									</td>
									<td class="py-3.5 px-4 text-right font-mono font-bold text-foreground whitespace-nowrap">
										{formatAmount(item.recreditAmount)}
									</td>
									<td class="py-3.5 px-4 whitespace-nowrap">
										<div class="font-medium text-foreground">{item.requestedByName}</div>
										<div class="text-[11px] text-muted-foreground">{formatDate(item.requestedAt)}</div>
									</td>
									<td class="py-3.5 px-4 min-w-[220px] max-w-md">
										<p class="text-foreground/90 whitespace-pre-wrap break-words leading-relaxed">{item.reason || '—'}</p>
										{#if item.reviewedByName && item.reviewedAt}
											<p class="text-[10px] text-muted-foreground mt-0.5">
												Reviewed by {item.reviewedByName} on {formatDate(item.reviewedAt)}
												{#if item.reviewNote} — {item.reviewNote}{/if}
											</p>
										{/if}
									</td>
									<td class="py-3.5 px-4 whitespace-nowrap">
										<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border {statusBadgeClasses(item.status)}">
											{item.status}
										</span>
									</td>
									<td class="py-3.5 px-4 text-right whitespace-nowrap">
										{#if item.status.toLowerCase() === 'pending'}
											<div class="inline-flex items-center gap-2">
												<button
													type="button"
													class="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-rose-700 hover:bg-rose-800 text-white shadow-xs transition-colors cursor-pointer"
													onclick={() => openApproveModal(item)}
												>
													Approve &amp; Recredit
												</button>
												<button
													type="button"
													class="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
													onclick={() => openRejectModal(item)}
												>
													Reject
												</button>
											</div>
										{:else}
											<a
												href={getDetailRoute(item)}
												class="text-xs font-semibold text-primary hover:underline"
											>
												View Booking
											</a>
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>

				{#if totalPages > 1}
					<div class="flex items-center justify-between px-4 py-3 border-t border-border text-xs text-muted-foreground">
						<span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)} of {totalCount}</span>
						<div class="flex items-center gap-2">
							<button
								type="button"
								class="px-3 py-1 rounded border border-border bg-background hover:bg-muted disabled:opacity-40 cursor-pointer"
								disabled={page <= 1}
								onclick={() => { page = page - 1; loadData(true); }}
							>
								Previous
							</button>
							<span class="font-semibold text-foreground">Page {page} / {totalPages}</span>
							<button
								type="button"
								class="px-3 py-1 rounded border border-border bg-background hover:bg-muted disabled:opacity-40 cursor-pointer"
								disabled={page >= totalPages}
								onclick={() => { page = page + 1; loadData(true); }}
							>
								Next
							</button>
						</div>
					</div>
				{/if}
			{/if}
		</div>
	{/if}
</div>

<!-- Approve & Recredit Confirmation Modal -->
{#if approvingItem}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs" role="dialog" aria-modal="true">
		<div class="bg-background border border-border w-full max-w-md rounded-xl shadow-lg flex flex-col">
			<div class="flex items-center justify-between px-5 py-4 border-b border-border">
				<h2 class="text-base font-bold text-foreground">Approve Deal Cancellation &amp; Recredit</h2>
				<button type="button" class="text-muted-foreground hover:text-foreground text-lg cursor-pointer" onclick={() => (approvingItem = null)}>&times;</button>
			</div>

			<div class="p-5 space-y-4 text-xs">
				{#if reviewError}
					<div class="p-3 rounded-lg bg-destructive/10 border border-destructive/25 text-destructive font-medium" role="alert">
						{reviewError}
					</div>
				{/if}

				<div class="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/25 space-y-1">
					<p class="font-bold text-rose-800 dark:text-rose-300">Financial Recredit Action</p>
					<p class="text-muted-foreground leading-relaxed">
						Approving will recredit <span class="font-mono font-bold text-foreground">{formatAmount(previewNetRecredit)}</span> back to
						<span class="font-semibold text-foreground">{approvingItem.recipientName}</span> ({approvingItem.clientType === 'agent' ? 'Agent Wallet' : 'Customer Head'}){#if parsedAdditionalDeduction > 0}, keep <span class="font-mono font-bold text-emerald-700 dark:text-emerald-400">{formatAmount(parsedAdditionalDeduction)}</span> as salesman profit{/if}, cancel the booking operationally, and lock further processing.
					</p>
				</div>

				<div class="space-y-1.5 border border-border rounded-lg p-3 bg-muted/20">
					<div class="flex justify-between">
						<span class="text-muted-foreground">Booking:</span>
						<span class="font-mono font-bold text-foreground">{approvingItem.documentNumber || `#${approvingItem.entityId}`} ({approvingItem.serviceType})</span>
					</div>
					<div class="flex justify-between">
						<span class="text-muted-foreground">Payable Sale Amount:</span>
						<span class="font-mono font-semibold text-foreground">{formatAmount(approvingItem.payableAmount)}</span>
					</div>
					{#if (approvingItem.approvedSupplierCost || 0) > 0}
						<div class="flex justify-between">
							<span class="text-muted-foreground">Approved Supplier / Govt Cost:</span>
							<span class="font-mono font-semibold text-amber-700 dark:text-amber-400">-{formatAmount(approvingItem.approvedSupplierCost)}</span>
						</div>
					{/if}
					{#if parsedAdditionalDeduction > 0}
						<div class="flex justify-between">
							<span class="text-muted-foreground">Additional Deduction (Salesman Profit):</span>
							<span class="font-mono font-semibold text-emerald-700 dark:text-emerald-400">-{formatAmount(parsedAdditionalDeduction)}</span>
						</div>
					{/if}
					<div class="flex justify-between pt-1 border-t border-border/50">
						<span class="text-muted-foreground font-semibold">Net Recredit Amount:</span>
						<span class="font-mono font-bold text-rose-700 dark:text-rose-400">{formatAmount(previewNetRecredit)}</span>
					</div>
					<div class="flex justify-between">
						<span class="text-muted-foreground">Requested By:</span>
						<span class="font-semibold text-foreground">{approvingItem.requestedByName}</span>
					</div>
					{#if approvingItem.reason}
						<div class="pt-1 border-t border-border/50">
							<span class="text-muted-foreground block">Operator Reason:</span>
							<span class="text-foreground whitespace-pre-wrap break-words">{approvingItem.reason}</span>
						</div>
					{/if}
				</div>

				{#if isVisaApprove}
					<div class="space-y-1.5">
						<div class="flex items-center justify-between gap-2">
							<label for="additional-deduction" class="font-semibold text-foreground block">
								Additional Deduction / Retained Profit (BHD)
							</label>
							<span class="text-[11px] font-mono text-muted-foreground">
								Max: {formatAmount(maxAdditionalDeduction)}
							</span>
						</div>
						<input
							id="additional-deduction"
							type="number"
							min="0"
							max={maxAdditionalDeduction}
							step="0.001"
							bind:value={additionalDeduction}
							placeholder="0.000"
							class="w-full px-3 py-2 bg-background border rounded-lg text-xs font-mono font-semibold text-foreground outline-none focus:ring-2 {isDeductionOverLimit ? 'border-destructive focus:ring-destructive/20' : 'border-border focus:ring-primary/20'}"
						/>
						{#if isDeductionOverLimit}
							<p class="text-[11px] text-destructive font-medium">
								Deduction cannot exceed the remaining refundable amount ({formatAmount(maxAdditionalDeduction)}).
							</p>
						{:else}
							<p class="text-[11px] text-muted-foreground">
								Optional amount kept as salesman profit instead of recrediting to the customer head/agent.
							</p>
						{/if}
					</div>
				{/if}

				<div class="space-y-1.5">
					<label for="approve-note" class="font-semibold text-foreground block">Admin Note (Optional)</label>
					<textarea
						id="approve-note"
						rows="2"
						bind:value={reviewNote}
						placeholder="Optional approval note..."
						class="w-full px-3 py-2 bg-background border border-border rounded-lg text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/20"
					></textarea>
				</div>
			</div>

			<div class="flex justify-end gap-2 px-5 py-3 border-t border-border bg-muted/15 rounded-b-xl">
				<button
					type="button"
					class="px-4 py-2 text-xs font-semibold border border-border bg-background hover:bg-muted rounded-lg cursor-pointer"
					onclick={() => (approvingItem = null)}
					disabled={isSubmittingReview}
				>
					Cancel
				</button>
				<button
					type="button"
					class="px-4 py-2 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded-lg shadow-xs cursor-pointer disabled:opacity-50"
					onclick={handleApprove}
					disabled={isSubmittingReview || isDeductionOverLimit}
				>
					{isSubmittingReview ? 'Processing Recredit...' : 'Confirm Approve & Recredit'}
				</button>
			</div>
		</div>
	</div>
{/if}

<!-- Reject Deal Cancel Modal -->
{#if rejectingItem}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs" role="dialog" aria-modal="true">
		<div class="bg-background border border-border w-full max-w-md rounded-xl shadow-lg flex flex-col">
			<div class="flex items-center justify-between px-5 py-4 border-b border-border">
				<h2 class="text-base font-bold text-foreground">Reject Deal Cancellation</h2>
				<button type="button" class="text-muted-foreground hover:text-foreground text-lg cursor-pointer" onclick={() => (rejectingItem = null)}>&times;</button>
			</div>

			<div class="p-5 space-y-4 text-xs">
				{#if reviewError}
					<div class="p-3 rounded-lg bg-destructive/10 border border-destructive/25 text-destructive font-medium" role="alert">
						{reviewError}
					</div>
				{/if}

				<p class="text-muted-foreground leading-relaxed">
					Rejecting will dismiss the deal cancellation request for <span class="font-mono font-bold text-foreground">{rejectingItem.documentNumber || `#${rejectingItem.entityId}`}</span> without refunding any amount. The booking will return to active processing.
				</p>

				<div class="space-y-1.5">
					<label for="reject-note" class="font-semibold text-foreground block">Rejection Reason (Optional)</label>
					<textarea
						id="reject-note"
						rows="3"
						bind:value={reviewNote}
						placeholder="Reason for rejecting cancellation request..."
						class="w-full px-3 py-2 bg-background border border-border rounded-lg text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/20"
					></textarea>
				</div>
			</div>

			<div class="flex justify-end gap-2 px-5 py-3 border-t border-border bg-muted/15 rounded-b-xl">
				<button
					type="button"
					class="px-4 py-2 text-xs font-semibold border border-border bg-background hover:bg-muted rounded-lg cursor-pointer"
					onclick={() => (rejectingItem = null)}
					disabled={isSubmittingReview}
				>
					Cancel
				</button>
				<button
					type="button"
					class="px-4 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-lg shadow-xs cursor-pointer disabled:opacity-50"
					onclick={handleReject}
					disabled={isSubmittingReview}
				>
					{isSubmittingReview ? 'Rejecting...' : 'Confirm Reject'}
				</button>
			</div>
		</div>
	</div>
{/if}
