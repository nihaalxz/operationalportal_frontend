<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import Plus from '@lucide/svelte/icons/plus';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import XCircle from '@lucide/svelte/icons/x-circle';
	import FileText from '@lucide/svelte/icons/file-text';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import PaginationControls from '$lib/components/PaginationControls.svelte';
	import { formatDate, formatAmount, matchesSearch } from '$lib/utils';
	import {
		cancelMyLeaveRequest,
		fetchMyLeaveRequests,
		formatLeaveDuration,
		type StaffLeaveRequest
	} from '$lib/features/leave/api/leave-api';

	let requests = $state<StaffLeaveRequest[]>([]);
	let isLoading = $state(true);
	let errorMessage = $state('');
	let banner = $state('');
	let cancellingId = $state<number | null>(null);

	let searchDraft = $state('');
	let leaveTypeFilter = $state('');
	let statusFilter = $state('');
	let currentPage = $state(1);
	let pageSize = $state(15);

	async function load() {
		isLoading = true;
		errorMessage = '';
		try {
			requests = await fetchMyLeaveRequests();
		} catch (err: any) {
			errorMessage = err?.detail || err?.message || 'Unable to load leave requests. Please retry.';
		} finally {
			isLoading = false;
		}
	}

	onMount(load);

	const hasActiveFilters = $derived(
		Boolean(searchDraft.trim() || leaveTypeFilter || statusFilter)
	);

	const displayItems = $derived.by(() => {
		let list = requests;

		if (leaveTypeFilter) {
			list = list.filter((item) => item.leaveType === leaveTypeFilter);
		}

		if (statusFilter) {
			const targetStatus = statusFilter.toLowerCase();
			list = list.filter((item) => (item.status || '').toLowerCase() === targetStatus);
		}

		if (searchDraft.trim()) {
			list = list.filter((item) =>
				matchesSearch(
					[
						`LV-${item.id}`,
						String(item.id),
						item.leaveType,
						item.leaveType === 'medical' ? 'Medical' : 'Non-Medical',
						item.description,
						item.reviewRemarks,
						item.status,
						formatLeaveDuration(item)
					],
					searchDraft
				)
			);
		}

		return list;
	});

	const paginatedItems = $derived.by(() => {
		const start = (currentPage - 1) * pageSize;
		return displayItems.slice(start, start + pageSize);
	});

	function clearFilters() {
		searchDraft = '';
		leaveTypeFilter = '';
		statusFilter = '';
		currentPage = 1;
	}

	async function handleCancel(id: number) {
		cancellingId = id;
		errorMessage = '';
		banner = '';
		try {
			await cancelMyLeaveRequest(id);
			banner = `Leave request LV-${id} cancelled.`;
			await load();
		} catch (err: any) {
			errorMessage = err?.detail || err?.message || 'Unable to cancel leave request.';
		} finally {
			cancellingId = null;
		}
	}
</script>

<svelte:head>
	<title>Leave Requests — Texas Operational Portal</title>
</svelte:head>

<div class="page">
	<div class="page-header flex flex-wrap items-start justify-between gap-4">
		<div>
			<h1 class="page-title">Leave Requests</h1>
			<p class="page-desc">Submit and track your medical and non-medical leave applications.</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<button
				type="button"
				onclick={() => goto('/leave-requests/new')}
				class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:opacity-95 transition-opacity shadow-xs cursor-pointer"
			>
				<Plus class="h-4 w-4" />
				<span>New Leave Request</span>
			</button>
			<button class="btn btn--outline btn--sm gap-1.5" onclick={load} disabled={isLoading}>
				<RefreshCw class="h-3.5 w-3.5 {isLoading ? 'animate-spin' : ''}" />
				<span>Refresh</span>
			</button>
		</div>
	</div>

	{#if banner}
		<div class="mb-4 rounded-lg border border-emerald-300 bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/40 px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3" role="status">
			<span>{banner}</span>
			<button type="button" class="text-current opacity-70 hover:opacity-100 cursor-pointer" onclick={() => (banner = '')}>&times;</button>
		</div>
	{/if}

	<!-- Filters -->
	<div class="filter-bar" role="search" aria-label="Filter leave requests">
		<div class="filter-bar__search">
			<svg class="filter-bar__search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
				<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
			</svg>
			<input
				id="leave-search"
				type="search"
				class="filter-input filter-input--search"
				placeholder="Search by request ID, description, HR remarks, status…"
				value={searchDraft}
				oninput={(e) => {
					searchDraft = (e.target as HTMLInputElement).value;
					currentPage = 1;
				}}
				aria-label="Search leave requests"
			/>
		</div>

		<select
			id="leave-type-filter"
			class="filter-input filter-input--select"
			bind:value={leaveTypeFilter}
			onchange={() => (currentPage = 1)}
			aria-label="Filter by leave type"
		>
			<option value="">All Types</option>
			<option value="medical">Medical</option>
			<option value="non_medical">Non-Medical</option>
		</select>

		<select
			id="leave-status-filter"
			class="filter-input filter-input--select"
			bind:value={statusFilter}
			onchange={() => (currentPage = 1)}
			aria-label="Filter by status"
		>
			<option value="">All Statuses</option>
			<option value="Pending">Pending</option>
			<option value="Approved">Approved</option>
			<option value="Rejected">Rejected</option>
			<option value="Cancelled">Cancelled</option>
		</select>

		{#if hasActiveFilters}
			<button class="btn btn--outline btn--sm" type="button" onclick={clearFilters}>
				Reset
			</button>
		{/if}
	</div>

	{#if isLoading}
		<div class="data-table-skeleton" aria-busy="true" aria-label="Loading leave requests">
			{#each Array(5) as _}
				<div class="row-skeleton">
					{#each Array(6) as _}
						<div class="skeleton-block" style="width: {Math.random() * 40 + 30}%"></div>
					{/each}
				</div>
			{/each}
		</div>
	{:else if errorMessage}
		<div class="error-state" role="alert">
			<div class="error-state__icon" aria-hidden="true">
				<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
			</div>
			<p class="error-state__msg">{errorMessage}</p>
			<button class="retry-btn" onclick={load}>Retry</button>
		</div>
	{:else if displayItems.length === 0}
		<div class="empty-state" role="status">
			<div class="empty-state__icon" aria-hidden="true">
				<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
					<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
				</svg>
			</div>
			<p class="empty-state__title">No Leave Requests Found</p>
			<p class="empty-state__hint">
				{#if hasActiveFilters}
					No leave requests match your search criteria. Try clearing filters.
				{:else}
					You have not submitted any leave requests yet.
				{/if}
			</p>
			<div class="mt-2">
				{#if hasActiveFilters}
					<button class="btn btn--outline btn--sm" type="button" onclick={clearFilters}>
						Clear Filters
					</button>
				{:else}
					<button
						type="button"
						onclick={() => goto('/leave-requests/new')}
						class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:opacity-95 transition-opacity cursor-pointer"
					>
						<Plus class="h-4 w-4" />
						<span>New Leave Request</span>
					</button>
				{/if}
			</div>
		</div>
	{:else}
		<!-- Desktop table -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="table-wrap" role="region" aria-label="Leave requests list" tabindex="0">
			<table class="data-table">
				<thead>
					<tr>
						<th scope="col" class="w-12 text-center">#</th>
						<th scope="col">Request</th>
						<th scope="col">Leave Type</th>
						<th scope="col">Duration &amp; Dates</th>
						<th scope="col">Description</th>
						<th scope="col">Proof</th>
						<th scope="col">Status</th>
						<th scope="col" class="text-right">Action</th>
					</tr>
				</thead>
				<tbody>
					{#each paginatedItems as item, index (item.id)}
						<tr
							class="data-table__row"
							onclick={() => goto(`/leave-requests/${item.id}`)}
							role="button"
							tabindex="0"
							aria-label="View leave request LV-{item.id}"
							onkeydown={(e) => e.key === 'Enter' && goto(`/leave-requests/${item.id}`)}
						>
							<td class="text-center font-mono text-xs text-muted-foreground">{((currentPage - 1) * pageSize) + index + 1}</td>
							<td class="data-table__id">
								<div class="font-mono text-xs font-semibold text-foreground">LV-{item.id}</div>
								<div class="text-[11px] text-muted-foreground font-normal">{formatDate(item.createdAt, '—')}</div>
							</td>
							<td>
								<span class="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border bg-muted/50 border-border text-foreground whitespace-nowrap">
									{item.leaveType === 'medical' ? 'Medical' : 'Non-Medical'}
								</span>
							</td>
							<td class="whitespace-nowrap">
								<div class="text-xs font-medium text-foreground">{formatLeaveDuration(item)}</div>
								<div class="text-[11px] text-muted-foreground font-mono mt-0.5">
									{formatDate(item.startDate, '—')}
									{#if item.endDate.slice(0, 10) !== item.startDate.slice(0, 10)}
										&rarr; {formatDate(item.endDate, '—')}
									{/if}
								</div>
							</td>
							<td class="max-w-[260px]">
								<p class="text-xs text-foreground truncate" title={item.description}>{item.description}</p>
								{#if item.reviewRemarks}
									<p class="text-[11px] text-muted-foreground truncate mt-0.5 italic" title={item.reviewRemarks}>
										HR: {item.reviewRemarks}
									</p>
								{/if}
								{#if item.walletTransactionId}
									<p class="text-[11px] font-semibold text-destructive font-mono mt-0.5">
										Wallet {item.walletAdjustmentType}: {formatAmount(item.walletImpactAmount)}
									</p>
								{/if}
							</td>
							<td class="whitespace-nowrap text-xs text-muted-foreground">
								{#if item.proofs.length === 0}
									<span>—</span>
								{:else}
									<span class="inline-flex items-center gap-1 text-foreground font-medium">
										<FileText class="h-3.5 w-3.5 text-primary" />
										<span>{item.proofs.length} {item.proofs.length === 1 ? 'file' : 'files'}</span>
									</span>
								{/if}
							</td>
							<td>
								<StatusBadge status={item.status} />
							</td>
							<td class="text-right whitespace-nowrap" onclick={(e) => e.stopPropagation()}>
								<div class="inline-flex items-center justify-end gap-1.5">
									{#if item.status === 'Pending'}
										<button
											type="button"
											onclick={() => handleCancel(item.id)}
											disabled={cancellingId === item.id}
											class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer disabled:opacity-50"
										>
											<XCircle class="h-3.5 w-3.5" />
											<span>{cancellingId === item.id ? 'Cancelling...' : 'Cancel'}</span>
										</button>
									{/if}
									<a
										href="/leave-requests/{item.id}"
										class="btn btn--outline btn--sm no-underline"
									>
										View
									</a>
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<!-- Mobile cards -->
		<div class="mobile-cards" aria-label="Leave requests">
			{#each paginatedItems as item, index (item.id)}
				<a href="/leave-requests/{item.id}" class="mobile-card">
					<div class="mobile-card__header">
						<div class="flex items-center gap-2">
							<span class="text-xs font-mono text-muted-foreground font-semibold">#{((currentPage - 1) * pageSize) + index + 1}</span>
							<div>
								<span class="mobile-card__id">LV-{item.id}</span>
								<span class="text-[10px] text-muted-foreground block font-normal">Submitted: {formatDate(item.createdAt, '—')}</span>
							</div>
						</div>
						<StatusBadge status={item.status} />
					</div>
					<p class="mobile-card__title">
						{item.leaveType === 'medical' ? 'Medical Leave' : 'Non-Medical Leave'} · {formatLeaveDuration(item)}
					</p>
					<p class="mobile-card__sub line-clamp-2">{item.description}</p>
					<div class="mobile-card__footer text-xs text-muted-foreground">
						<span>
							{formatDate(item.startDate, '—')}
							{#if item.endDate.slice(0, 10) !== item.startDate.slice(0, 10)}
								&rarr; {formatDate(item.endDate, '—')}
							{/if}
						</span>
						{#if item.proofs.length > 0}
							<span>{item.proofs.length} {item.proofs.length === 1 ? 'proof' : 'proofs'}</span>
						{/if}
					</div>
				</a>
			{/each}
		</div>

		<PaginationControls
			currentPage={currentPage}
			pageSize={pageSize}
			totalItems={displayItems.length}
			itemLabel="leave request"
			pageSizeOptions={[10, 15, 25, 50]}
			onPageChange={(p) => (currentPage = p)}
			onPageSizeChange={(sz) => { pageSize = sz; currentPage = 1; }}
		/>
	{/if}
</div>

<style>
	@import '$lib/theme/queue-styles.css';

	.text-right { text-align: right; }

	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.5rem 1rem;
		border-radius: 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		border: 1px solid transparent;
		cursor: pointer;
		transition: all 0.15s;
		font-family: inherit;
	}
	.btn--outline {
		background: transparent;
		border-color: hsl(var(--border));
		color: hsl(var(--foreground));
	}
	.btn--outline:hover:not(:disabled) {
		background: hsl(var(--muted));
	}
	.btn--outline:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.btn--sm {
		padding: 0.375rem 0.75rem;
		font-size: 0.8125rem;
	}
</style>
