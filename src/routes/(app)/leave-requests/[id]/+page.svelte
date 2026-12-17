<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import AlertCircle from '@lucide/svelte/icons/alert-circle';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Eye from '@lucide/svelte/icons/eye';
	import FileText from '@lucide/svelte/icons/file-text';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Wallet from '@lucide/svelte/icons/wallet';
	import XCircle from '@lucide/svelte/icons/x-circle';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatDate, formatDateTime, formatAmount } from '$lib/utils';
	import {
		cancelMyLeaveRequest,
		fetchLeaveRequestById,
		formatLeaveDuration,
		openLeaveProof,
		type StaffLeaveRequest
	} from '$lib/features/leave/api/leave-api';

	const leaveId = $derived($page.params.id);

	let loading = $state(true);
	let error = $state('');
	let item = $state<StaffLeaveRequest | null>(null);
	let cancelling = $state(false);
	let actionError = $state('');
	let openingProofId = $state<number | null>(null);

	async function loadDetails() {
		if (!leaveId) return;
		loading = true;
		error = '';
		try {
			const found = await fetchLeaveRequestById(leaveId);
			if (!found) {
				error = 'Leave request not found or access is unauthorized.';
				item = null;
			} else {
				item = found;
			}
		} catch (err: any) {
			error = err?.detail || err?.message || 'Unable to load leave request details.';
		} finally {
			loading = false;
		}
	}

	onMount(loadDetails);

	async function handleCancel() {
		if (!item || item.status !== 'Pending') return;
		cancelling = true;
		actionError = '';
		try {
			item = await cancelMyLeaveRequest(item.id);
		} catch (err: any) {
			actionError = err?.detail || err?.message || 'Failed to cancel leave request.';
		} finally {
			cancelling = false;
		}
	}

	async function handleViewProof(proofId: number) {
		if (!item) return;
		openingProofId = proofId;
		actionError = '';
		try {
			await openLeaveProof(item.id, proofId);
		} catch (err: any) {
			actionError = err?.detail || err?.message || 'Unable to open proof document.';
		} finally {
			openingProofId = null;
		}
	}

	function formatFileSize(bytes: number): string {
		if (bytes < 1024) return `${bytes} B`;
		if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
	}
</script>

<svelte:head>
	<title>{item ? `Leave Request LV-${item.id}` : 'Leave Request Details'} — Texas Operational Portal</title>
</svelte:head>

<div class="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
	{#if loading}
		<div class="space-y-6" aria-busy="true">
			<div class="h-12 w-72 bg-muted rounded-lg animate-pulse"></div>
			<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
				<div class="lg:col-span-2 space-y-6">
					<div class="h-56 bg-card border border-border rounded-xl animate-pulse"></div>
					<div class="h-32 bg-card border border-border rounded-xl animate-pulse"></div>
				</div>
				<div class="h-56 bg-card border border-border rounded-xl animate-pulse"></div>
			</div>
		</div>
	{:else if error}
		<div class="flex flex-col items-center justify-center text-center p-12 bg-card border border-border rounded-xl shadow-xs space-y-4" role="alert">
			<div class="p-3 bg-destructive/10 rounded-full text-destructive">
				<AlertCircle class="w-8 h-8" />
			</div>
			<h2 class="text-lg font-bold text-foreground">Leave Request Load Failed</h2>
			<p class="text-xs text-muted-foreground max-w-md">{error}</p>
			<div class="flex items-center gap-2">
				<button
					type="button"
					onclick={loadDetails}
					class="px-4 py-2 text-xs font-semibold text-primary-foreground bg-primary rounded-lg hover:opacity-90 cursor-pointer"
				>
					Retry Loading
				</button>
				<button
					type="button"
					onclick={() => goto('/leave-requests')}
					class="px-4 py-2 text-xs font-semibold text-foreground bg-muted rounded-lg hover:bg-muted/80 cursor-pointer"
				>
					Back to List
				</button>
			</div>
		</div>
	{:else if item}
		<!-- Detail Header -->
		<div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-5 border-b border-border">
			<div class="space-y-1.5">
				<div class="flex items-center gap-3 flex-wrap">
					<h1 class="text-2xl font-bold tracking-tight text-foreground">Leave Request</h1>
					<span class="font-mono text-base font-bold text-muted-foreground/80 bg-muted/50 px-2.5 py-0.5 rounded-md border border-border">
						LV-{item.id}
					</span>
				</div>
				<p class="text-xs font-medium text-muted-foreground flex items-center gap-2 flex-wrap">
					<span class="text-foreground font-semibold">{item.staffName}</span>
					<span class="text-muted-foreground/40">&middot;</span>
					<span class="inline-flex items-center text-[11px] px-2 py-0.5 rounded-md bg-muted text-muted-foreground border border-border uppercase font-bold tracking-wider">
						{item.employeeCode || item.portalType}
					</span>
					<span class="text-muted-foreground/40">&middot;</span>
					<span>Submitted {formatDateTime(item.createdAt, '—')}</span>
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2.5">
				<StatusBadge status={item.status} />
				<button
					type="button"
					onclick={loadDetails}
					disabled={loading}
					class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-foreground bg-card hover:bg-muted border border-border rounded-lg transition-colors shadow-xs cursor-pointer"
				>
					<RefreshCw class="h-3.5 w-3.5 {loading ? 'animate-spin' : ''}" />
					<span>Refresh</span>
				</button>
				<button
					type="button"
					onclick={() => goto('/leave-requests')}
					class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-foreground bg-card hover:bg-muted border border-border rounded-lg transition-colors shadow-xs cursor-pointer"
				>
					<ChevronLeft class="h-4 w-4" />
					<span>Back to List</span>
				</button>
			</div>
		</div>

		{#if actionError}
			<div class="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive px-4 py-3 text-xs font-medium" role="alert">
				<AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
				<div>
					<p class="font-bold">Action Error</p>
					<p class="mt-0.5">{actionError}</p>
				</div>
			</div>
		{/if}

		<!-- Three Columns Grid -->
		<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
			<!-- Left Column: Leave Details & Proof Attachments -->
			<div class="lg:col-span-2 space-y-6">
				<div class="bg-card border border-border rounded-xl p-6 shadow-xs space-y-5">
					<h2 class="text-xs font-bold text-foreground border-b border-border pb-3 uppercase tracking-wider">
						Leave Information
					</h2>

					<dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
						<div class="space-y-1">
							<dt class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Leave Type</dt>
							<dd class="text-sm font-semibold text-foreground">
								{item.leaveType === 'medical' ? 'Medical' : 'Non-Medical'}
							</dd>
						</div>

						<div class="space-y-1">
							<dt class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Duration</dt>
							<dd class="text-sm font-semibold text-foreground capitalize">
								{formatLeaveDuration(item)}
							</dd>
						</div>

						<div class="space-y-1">
							<dt class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Start Date</dt>
							<dd class="text-sm font-semibold font-mono text-foreground">{formatDate(item.startDate, '—')}</dd>
						</div>

						<div class="space-y-1">
							<dt class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">End Date</dt>
							<dd class="text-sm font-semibold font-mono text-foreground">{formatDate(item.endDate, '—')}</dd>
						</div>

						<div class="space-y-1">
							<dt class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Employee</dt>
							<dd class="text-sm font-semibold text-foreground">
								{item.staffName} ({item.employeeCode || item.portalType})
							</dd>
						</div>

						<div class="space-y-1">
							<dt class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Submitted At</dt>
							<dd class="text-sm font-semibold font-mono text-foreground">{formatDateTime(item.createdAt, '—')}</dd>
						</div>
					</dl>
				</div>

				<div class="bg-card border border-border rounded-xl p-6 shadow-xs space-y-3">
					<h2 class="text-xs font-bold text-foreground border-b border-border pb-3 uppercase tracking-wider">
						Description
					</h2>
					<p class="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{item.description}</p>
				</div>

				<div class="bg-card border border-border rounded-xl p-6 shadow-xs space-y-4">
					<div class="border-b border-border pb-3">
						<h2 class="text-xs font-bold text-foreground uppercase tracking-wider">
							Proof Attachments ({item.proofs.length})
						</h2>
						<p class="text-xs text-muted-foreground mt-1">Medical reports and supporting files uploaded with this request.</p>
					</div>

					{#if item.proofs.length === 0}
						<p class="text-xs text-muted-foreground italic">No proof attachments were uploaded with this request.</p>
					{:else}
						<div class="space-y-2.5">
							{#each item.proofs as p (p.id)}
								<div class="flex items-center justify-between gap-3 bg-muted/25 p-3 rounded-lg border border-border/70">
									<div class="flex items-center gap-2.5 min-w-0">
										<FileText class="h-4 w-4 text-primary shrink-0" />
										<div class="min-w-0">
											<span class="text-xs font-semibold text-foreground block truncate">{p.fileName}</span>
											<span class="text-[11px] text-muted-foreground">
												{formatFileSize(p.sizeBytes)} &middot; {formatDateTime(p.uploadedAt, '—')}
											</span>
										</div>
									</div>
									<button
										type="button"
										disabled={openingProofId === p.id}
										onclick={() => handleViewProof(p.id)}
										class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground shrink-0 cursor-pointer disabled:opacity-50"
									>
										<Eye class="h-3.5 w-3.5" />
										<span>{openingProofId === p.id ? 'Opening...' : 'View'}</span>
									</button>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			</div>

			<!-- Right Column: HR Review & Actions -->
			<div class="space-y-6">
				<div class="bg-card border border-border rounded-xl p-6 shadow-xs space-y-4">
					<h2 class="text-xs font-bold text-foreground border-b border-border pb-3 uppercase tracking-wider">
						HR Review &amp; Wallet Impact
					</h2>

					<div class="space-y-3 text-xs">
						<div class="flex justify-between items-center py-1.5 border-b border-border/60">
							<span class="text-muted-foreground font-medium">Status</span>
							<StatusBadge status={item.status} />
						</div>

						{#if item.reviewedByName}
							<div class="flex justify-between items-center py-1.5 border-b border-border/60">
								<span class="text-muted-foreground font-medium">Reviewed By</span>
								<span class="font-semibold text-foreground">{item.reviewedByName}</span>
							</div>
						{/if}

						{#if item.reviewedAt}
							<div class="flex justify-between items-center py-1.5 border-b border-border/60">
								<span class="text-muted-foreground font-medium">Reviewed At</span>
								<span class="font-mono font-semibold text-foreground">{formatDateTime(item.reviewedAt, '—')}</span>
							</div>
						{/if}

						<div class="space-y-1.5">
							<span class="text-muted-foreground font-medium block">HR Remarks</span>
							<p class="text-xs text-foreground bg-muted/30 rounded-lg border border-border p-3 leading-relaxed">
								{item.reviewRemarks || 'No remarks recorded yet.'}
							</p>
						</div>

						{#if item.walletTransactionId}
							<div class="p-3.5 rounded-xl border border-destructive/30 bg-destructive/10 space-y-1">
								<div class="flex items-center gap-1.5 text-xs font-semibold text-destructive">
									<Wallet class="h-3.5 w-3.5" />
									<span>Salary Wallet Adjustment</span>
								</div>
								<div class="text-sm font-mono font-bold text-destructive">
									{item.walletAdjustmentType}: {formatAmount(item.walletImpactAmount)}
								</div>
								<div class="text-[11px] text-destructive/80">
									Transaction #{item.walletTransactionId}
								</div>
							</div>
						{/if}
					</div>
				</div>

				{#if item.status === 'Pending'}
					<div class="bg-card border border-border rounded-xl p-6 shadow-xs space-y-3">
						<h2 class="text-xs font-bold text-foreground border-b border-border pb-3 uppercase tracking-wider">
							Request Actions
						</h2>
						<button
							type="button"
							onclick={handleCancel}
							disabled={cancelling}
							class="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-lg border border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
						>
							<XCircle class="h-4 w-4" />
							<span>{cancelling ? 'Cancelling...' : 'Cancel Leave Request'}</span>
						</button>
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>
