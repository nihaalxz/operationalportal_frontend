<script lang="ts">
	import { onMount } from 'svelte';
	import AssignmentBadge from './AssignmentBadge.svelte';
	import StartProcessingButton from './StartProcessingButton.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import GroupVisaBadge from '$lib/components/GroupVisaBadge.svelte';
	import { formatAmount, formatDate } from '$lib/utils';
	import type { PendingQueueItem } from '../types/assignment-types';
	import { fetchWorkloadSummary, fetchOperatorsOverview, adminAssignOperation } from '../api/assignments-api';
	import type { OperatorWorkloadSummary } from '../api/assignments-api';
	import type { OperatorWorkloadOverviewResponse } from '$lib/types/api';
	import { isOperationalAdmin } from '$lib/stores/auth';

	let {
		items = [],
		isLoading = false,
		startIndex = 0,
		showService = true,
		onClaimError,
		onClaimSuccess
	}: {
		items: PendingQueueItem[];
		isLoading?: boolean;
		startIndex?: number;
		showService?: boolean;
		onClaimError?: (msg: string) => void;
		onClaimSuccess?: () => void;
	} = $props();

	let workload = $state<OperatorWorkloadSummary | null>(null);
	let operators = $state<OperatorWorkloadOverviewResponse[]>([]);
	let assigningKey = $state<string | null>(null);

	async function loadWorkload() {
		workload = await fetchWorkloadSummary();
	}

	async function loadOperators() {
		if ($isOperationalAdmin) {
			operators = await fetchOperatorsOverview();
		}
	}

	onMount(() => {
		loadWorkload();
		loadOperators();
	});

	function getOperatorCurrentCount(op: OperatorWorkloadOverviewResponse, entityType: string): string {
		const type = entityType.toUpperCase();
		if (type.includes('VISA')) return `${op.visaActive}/${op.visaLimit}`;
		if (type.includes('VFS')) return `${op.vfsActive}/${op.vfsLimit}`;
		if (type.includes('HOLIDAY')) return `${op.holidayActive}/${op.holidayLimit}`;
		return '';
	}

	async function handleAdminAssign(item: PendingQueueItem, targetUserIdStr: string) {
		if (!targetUserIdStr) return;
		const targetUserId = parseInt(targetUserIdStr, 10);
		if (isNaN(targetUserId) || targetUserId <= 0) return;

		const key = `${item.entityType}_${item.entityId}`;
		assigningKey = key;
		try {
			await adminAssignOperation(
				item.entityType,
				item.entityId,
				targetUserId,
				item.refNo
			);
			await loadOperators();
			if (onClaimSuccess) onClaimSuccess();
		} catch (err: any) {
			if (onClaimError) {
				onClaimError(err?.message || 'Failed to assign application');
			}
		} finally {
			assigningKey = null;
		}
	}

	function checkLimit(entityType: string): { isLimitReached: boolean; limitText: string } {
		if (!workload) return { isLimitReached: false, limitText: '' };

		const type = entityType.toUpperCase();
		if (type.includes('VISA')) {
			const reached = workload.visaActiveCount >= workload.visaMaxLimit;
			return { isLimitReached: reached, limitText: `${workload.visaActiveCount}/${workload.visaMaxLimit}` };
		}
		if (type.includes('VFS')) {
			const reached = workload.vfsActiveCount >= workload.vfsMaxLimit;
			return { isLimitReached: reached, limitText: `${workload.vfsActiveCount}/${workload.vfsMaxLimit}` };
		}
		if (type.includes('HOLIDAY')) {
			const reached = workload.holidayActiveCount >= workload.holidayMaxLimit;
			return { isLimitReached: reached, limitText: `${workload.holidayActiveCount}/${workload.holidayMaxLimit}` };
		}
		return { isLimitReached: false, limitText: '' };
	}
</script>

{#if $isOperationalAdmin}
	<div class="capacity-banner capacity-banner--admin">
		<div class="capacity-title">
			<div class="capacity-title__icon capacity-title__icon--admin">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
					<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
					<circle cx="9" cy="7" r="4" />
					<path d="M22 21v-2a4 4 0 0 0-3-3.87" />
					<path d="M16 3.13a4 4 0 0 1 0 7.75" />
				</svg>
			</div>
			<div>
				<span>Operational Admin Control</span>
				<span class="block text-xs font-normal text-muted-foreground mt-0.5">
					Assign pending tasks to specific operators below.
				</span>
			</div>
		</div>
		<div class="admin-banner-actions">
			<a href="/operators" class="admin-manage-btn">
				<span>View Operators Workload</span>
				<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
				</svg>
			</a>
		</div>
	</div>
{:else if workload}
	<div class="capacity-banner">
		<div class="capacity-title">
			<div class="capacity-title__icon">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
					<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
				</svg>
			</div>
			<span>Your Active Workload Capacity:</span>
		</div>
		<div class="capacity-pills">
			<span class="capacity-pill capacity-pill--visa" class:capacity-pill--full={workload.visaActiveCount >= workload.visaMaxLimit}>
				<span class="pill-label">Visas:</span> <strong>{workload.visaActiveCount}/{workload.visaMaxLimit}</strong> active
			</span>
			<span class="capacity-pill capacity-pill--vfs" class:capacity-pill--full={workload.vfsActiveCount >= workload.vfsMaxLimit}>
				<span class="pill-label">VFS:</span> <strong>{workload.vfsActiveCount}/{workload.vfsMaxLimit}</strong> active
			</span>
			<span class="capacity-pill capacity-pill--holiday" class:capacity-pill--full={workload.holidayActiveCount >= workload.holidayMaxLimit}>
				<span class="pill-label">Holidays:</span> <strong>{workload.holidayActiveCount}/{workload.holidayMaxLimit}</strong> active
			</span>
		</div>
	</div>
{/if}

{#if isLoading}
	<div class="data-table-skeleton" aria-busy="true" aria-label="Loading pending queue">
		{#each Array(5) as _}
			<div class="row-skeleton">
				{#each Array(7) as _}
					<div class="skeleton-block" style="width: {Math.random() * 40 + 30}%"></div>
				{/each}
			</div>
		{/each}
	</div>
{:else if items.length === 0}
	<div class="empty-state" role="status">
		<div class="empty-state__icon" aria-hidden="true">
			<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
				<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/>
				<path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>
			</svg>
		</div>
		<p class="empty-state__title">Queue Clear! No Pending Applications</p>
		<p class="empty-state__hint">All incoming applications have been claimed by operators or processed.</p>
	</div>
{:else}
	<!-- Desktop Table -->
	<div class="table-wrap" role="region" aria-label="Pending applications inbox">
		<table class="data-table">
			<thead>
				<tr>
					<th scope="col" class="w-12 text-center">#</th>
					{#if showService}
						<th scope="col">Service</th>
					{/if}
					<th scope="col">Ref No</th>
					<th scope="col">Head</th>
					<th scope="col">Applicant</th>
					<th scope="col">Country</th>
					<th scope="col">Visa Details</th>
					<th scope="col">Passport No</th>
					<th scope="col">Status</th>
					<th scope="col" class="text-right">Action</th>
				</tr>
			</thead>
			<tbody>
				{#each items as item, index (item.entityType + '_' + (item.refNo || item.id))}
					<tr class="data-table__row">
						<td class="text-center font-mono text-xs text-muted-foreground">{startIndex + index + 1}</td>
						{#if showService}
							<td>
								<AssignmentBadge type={item.entityType} />
							</td>
						{/if}
						<td class="data-table__id">
							<div class="flex items-center gap-1.5 flex-wrap">
								<span class="font-mono text-xs font-semibold">{item.refNo}</span>
								{#if item.entityType === 'VISA'}
									<GroupVisaBadge
										isGroupVisa={item.isGroupVisa}
										groupTotalCount={item.groupTotalCount}
										groupSequence={item.groupSequence}
									/>
								{/if}
							</div>
							<div class="text-[11px] text-muted-foreground font-normal">{formatDate(item.createdAt)}</div>
						</td>
						<td class="data-table__primary">
							<div class="font-medium text-foreground">{item.customer}</div>
							{#if item.salesmanName}
								<div class="text-[11px] text-muted-foreground font-normal flex items-center gap-1 mt-0.5">
									<span class="text-muted-foreground/70">Sales:</span>
									<span class="font-medium text-foreground/80">{item.salesmanName}</span>
								</div>
							{/if}
						</td>
						<td>
							<div class="font-medium text-foreground">{item.applicantFirstName || item.passenger || '—'}</div>
						</td>
						<td class="text-foreground">{item.country || item.destination}</td>
						<td class="text-xs text-muted-foreground">
							<div>{item.visaPackDetails || item.details}</div>
							{#if item.narration}
								<div
									class="mt-1 inline-flex items-center gap-1 max-w-[230px] rounded px-1.5 py-0.5 text-[11px] font-medium bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25 truncate"
									title={item.narration}
								>
									Note: {item.narration}
								</div>
							{/if}
						</td>
						<td class="font-mono text-xs">{item.passportNo || '—'}</td>
						<td>
							<StatusBadge status={item.processingStatus} />
						</td>
						<td class="text-right">
							<div class="action-cell-wrap">
								{#if $isOperationalAdmin && operators.length > 0}
									<select
										class="assign-select"
										disabled={assigningKey === `${item.entityType}_${item.entityId}`}
										onchange={(e) => {
											handleAdminAssign(item, e.currentTarget.value);
											e.currentTarget.value = '';
										}}
										aria-label="Assign to operator"
									>
										<option value="">Assign to...</option>
										{#each operators as op}
											<option value={op.userId}>
												{op.name} ({getOperatorCurrentCount(op, item.entityType)})
											</option>
										{/each}
									</select>
								{/if}
								{#if !$isOperationalAdmin}
									<StartProcessingButton
										entityType={item.entityType}
										entityId={item.entityId}
										refNo={item.refNo}
										detailUrl={item.detailUrl}
										isLimitReached={checkLimit(item.entityType).isLimitReached}
										limitText={checkLimit(item.entityType).limitText}
										isGroupVisa={Boolean(item.isGroupVisa)}
										groupTotalCount={item.groupTotalCount ?? null}
										onSuccess={() => { loadWorkload(); loadOperators(); if (onClaimSuccess) onClaimSuccess(); }}
										onError={onClaimError}
									/>
								{/if}
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<!-- Mobile Cards -->
	<div class="mobile-cards" aria-label="Pending applications cards">
		{#each items as item, index (item.entityType + '_' + (item.refNo || item.id))}
			<div class="mobile-card">
				<div class="mobile-card__header mobile-queue-card__header">
					<div class="mobile-queue-card__id-group">
						<span class="text-xs font-mono text-muted-foreground font-semibold shrink-0">#{startIndex + index + 1}</span>
						{#if showService}
							<AssignmentBadge type={item.entityType} />
						{/if}
						<div class="min-w-0">
							<div class="flex items-center gap-1.5 flex-wrap">
								<span class="mobile-card__id block truncate">{item.refNo}</span>
								{#if item.entityType === 'VISA'}
									<GroupVisaBadge
										isGroupVisa={item.isGroupVisa}
										groupTotalCount={item.groupTotalCount}
										groupSequence={item.groupSequence}
									/>
								{/if}
							</div>
							<span class="text-[10px] text-muted-foreground block font-normal">Submitted: {formatDate(item.createdAt)}</span>
						</div>
					</div>
					<div class="shrink-0">
						<StatusBadge status={item.processingStatus} />
					</div>
				</div>
				<div class="space-y-0.5 mb-2">
					<p class="mobile-card__title">{item.customer}</p>
					{#if item.salesmanName}
						<span class="text-xs text-muted-foreground block">Sales: {item.salesmanName}</span>
					{/if}
				</div>
				<div class="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 mb-1.5">
					{#if item.applicantFirstName}
						<span>Applicant: <strong class="text-foreground">{item.applicantFirstName}</strong></span>
					{/if}
					<span>Country: <strong class="text-foreground">{item.country || item.destination}</strong></span>
					{#if item.passportNo && item.passportNo !== '—'}
						<span>Passport: <strong class="font-mono text-foreground">{item.passportNo}</strong></span>
					{/if}
				</div>
				<p class="mobile-card__sub">{item.visaPackDetails || item.details}</p>
				{#if item.narration}
					<p class="text-xs bg-amber-500/10 border border-amber-500/25 text-amber-900 dark:text-amber-200 rounded-md px-2.5 py-1.5 mb-2 whitespace-pre-wrap">
						<strong>Note:</strong> {item.narration}
					</p>
				{/if}
				<div class="mobile-queue-card__footer">
					{#if $isOperationalAdmin && operators.length > 0}
						<div class="mobile-assign-row">
							<label for="mobile-assign-{item.entityType}-{item.entityId}" class="mobile-assign-label">Assign to</label>
							<select
								id="mobile-assign-{item.entityType}-{item.entityId}"
								class="assign-select mobile-assign-select"
								disabled={assigningKey === `${item.entityType}_${item.entityId}`}
								onchange={(e) => {
									handleAdminAssign(item, e.currentTarget.value);
									e.currentTarget.value = '';
								}}
								aria-label="Assign to operator"
							>
								<option value="">Select Operator...</option>
								{#each operators as op}
									<option value={op.userId}>
										{op.name} ({getOperatorCurrentCount(op, item.entityType)})
									</option>
								{/each}
							</select>
						</div>
					{/if}
					{#if !$isOperationalAdmin}
						<StartProcessingButton
							entityType={item.entityType}
							entityId={item.entityId}
							refNo={item.refNo}
							detailUrl={item.detailUrl}
							fullWidth={true}
							isLimitReached={checkLimit(item.entityType).isLimitReached}
							limitText={checkLimit(item.entityType).limitText}
							isGroupVisa={Boolean(item.isGroupVisa)}
							groupTotalCount={item.groupTotalCount ?? null}
							onSuccess={() => { loadWorkload(); loadOperators(); if (onClaimSuccess) onClaimSuccess(); }}
							onError={onClaimError}
						/>
					{/if}
				</div>
			</div>
		{/each}
	</div>
{/if}

<style>
	@import '$lib/theme/queue-styles.css';

	.text-right { text-align: right; }

	.capacity-banner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.875rem;
		padding: 1rem 1.25rem;
		background: hsl(var(--card));
		border: 1px solid hsl(var(--border));
		border-radius: 0.875rem;
		margin-bottom: 1.25rem;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
	}

	.capacity-title {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		font-size: 1rem;
		font-weight: 700;
		color: hsl(var(--foreground));
	}

	.capacity-title__icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		border-radius: 0.5rem;
		background: hsl(var(--primary) / 0.1);
		color: hsl(var(--primary));
	}

	.capacity-pills {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.625rem;
	}

	.capacity-pill {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.875rem;
		font-weight: 600;
		padding: 0.4rem 0.875rem;
		border-radius: 0.625rem;
		background: hsl(var(--muted) / 0.5);
		border: 1px solid hsl(var(--border));
		color: hsl(var(--foreground));
		transition: all 0.15s ease;
	}

	.capacity-pill .pill-label {
		font-weight: 600;
	}

	.capacity-pill--visa {
		background: hsl(215 89% 53% / 0.08);
		border-color: hsl(215 89% 53% / 0.25);
		color: hsl(215 89% 45%);
	}
	.capacity-pill--visa strong {
		color: hsl(215 89% 38%);
	}

	.capacity-pill--vfs {
		background: hsl(270 70% 55% / 0.08);
		border-color: hsl(270 70% 55% / 0.25);
		color: hsl(270 70% 45%);
	}
	.capacity-pill--vfs strong {
		color: hsl(270 70% 38%);
	}

	.capacity-pill--holiday {
		background: hsl(160 84% 39% / 0.08);
		border-color: hsl(160 84% 39% / 0.25);
		color: hsl(160 84% 30%);
	}
	.capacity-pill--holiday strong {
		color: hsl(160 84% 22%);
	}

	.capacity-pill.capacity-pill--full {
		background: hsl(0 84% 60% / 0.12);
		border-color: hsl(0 84% 60% / 0.35);
		color: hsl(0 72% 45%);
		font-weight: 700;
	}
	.capacity-pill.capacity-pill--full strong {
		color: hsl(0 84% 38%);
	}

	.empty-state {
		text-align: center;
		padding: 3rem 1.25rem;
		background: hsl(var(--card));
		border: 1px solid hsl(var(--border));
		border-radius: 0.875rem;
	}
	.empty-state__icon {
		color: hsl(var(--muted-foreground));
		margin-bottom: 0.75rem;
	}
	.empty-state__title {
		font-size: 1.125rem;
		font-weight: 700;
		color: hsl(var(--foreground));
		margin: 0 0 0.375rem;
	}
	.empty-state__hint {
		font-size: 0.875rem;
		color: hsl(var(--muted-foreground));
		margin: 0;
	}

	.action-cell-wrap {
		display: inline-flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem;
	}

	.assign-select {
		padding: 0.35rem 0.65rem;
		font-size: 0.75rem;
		font-weight: 500;
		border-radius: 0.5rem;
		border: 1px solid hsl(var(--border));
		background: hsl(var(--card));
		color: hsl(var(--foreground));
		outline: none;
		cursor: pointer;
		max-width: 170px;
		transition: all 0.15s ease;
	}

	.assign-select:hover:not(:disabled) {
		border-color: hsl(var(--primary));
	}

	.assign-select:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.capacity-banner--admin {
		border-left: 4px solid hsl(var(--primary));
		background: hsl(var(--primary) / 0.03);
	}

	.capacity-title__icon--admin {
		background: hsl(var(--primary) / 0.15);
	}

	.admin-banner-actions {
		display: flex;
		align-items: center;
	}

	.admin-manage-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.8125rem;
		font-weight: 600;
		color: hsl(var(--primary));
		background: hsl(var(--primary) / 0.1);
		padding: 0.45rem 0.875rem;
		border-radius: 0.5rem;
		text-decoration: none;
		transition: all 0.15s ease;
	}

	.admin-manage-btn:hover {
		background: hsl(var(--primary) / 0.2);
	}

	.mobile-assign-row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		min-width: 0;
	}

	.mobile-assign-label {
		font-size: 0.75rem;
		font-weight: 500;
		color: hsl(var(--muted-foreground));
		white-space: nowrap;
		flex-shrink: 0;
	}

	.mobile-assign-select {
		flex: 1;
		min-width: 0;
		max-width: none;
		height: 2.375rem;
		font-size: 0.8125rem;
	}

	.mobile-queue-card__header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.mobile-queue-card__id-group {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		min-width: 0;
		flex: 1;
	}

	.mobile-queue-card__footer {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.625rem;
		padding-top: 0.75rem;
		margin-top: 0.25rem;
		border-top: 1px solid hsl(var(--border) / 0.5);
	}

	@media (max-width: 639px) {
		.admin-banner-actions {
			width: 100%;
		}
		.admin-manage-btn {
			width: 100%;
			justify-content: center;
		}
		.capacity-title {
			font-size: 0.9375rem;
			align-items: flex-start;
		}
		.capacity-pill {
			font-size: 0.8125rem;
			padding: 0.35rem 0.75rem;
		}
	}
</style>
