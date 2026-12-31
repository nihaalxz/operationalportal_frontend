<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { isOperationalAdmin } from '$lib/stores/auth';
	import {
		fetchOperatorsOverview,
		releaseAssignment,
		reassignAssignment,
		updateOperatorWorkloadLimits
	} from '$lib/features/assignments/api/assignments-api';
	import type {
		OperatorWorkloadOverviewResponse,
		OperatorActiveItemResponse
	} from '$lib/types/api';
	import AssignmentBadge from '$lib/features/assignments/components/AssignmentBadge.svelte';
	import KpiCard from '$lib/components/KpiCard.svelte';
	import { formatDate } from '$lib/utils';

	let operators = $state<OperatorWorkloadOverviewResponse[]>([]);
	let isLoading = $state(true);
	let isRefreshing = $state(false);
	let searchQuery = $state('');
	let taskSearchQuery = $state('');
	let errorMessage = $state('');
	let toastMessage = $state('');
	let viewMode = $state<'table' | 'cards'>('table');

	let expandedOperatorId = $state<number | null>(null);

	// Limit modal state
	let editingLimitsOperator = $state<OperatorWorkloadOverviewResponse | null>(null);
	let editVisaLimit = $state(3);
	let editVfsLimit = $state(3);
	let editHolidayLimit = $state(3);
	let isSavingLimits = $state(false);

	// Reassign modal state
	let reassigningItem = $state<{
		item: OperatorActiveItemResponse;
		currentOp: OperatorWorkloadOverviewResponse;
	} | null>(null);
	let reassignTargetUserId = $state<number>(0);
	let reassignReason = $state('');
	let isActionLoading = $state(false);

	async function loadData(showRefresh = false) {
		if (showRefresh) {
			isRefreshing = true;
		} else {
			isLoading = true;
		}
		errorMessage = '';
		try {
			operators = await fetchOperatorsOverview();
		} catch (err: any) {
			errorMessage = err?.message || 'Failed to load operators overview.';
		} finally {
			isLoading = false;
			isRefreshing = false;
		}
	}

	onMount(() => {
		loadData();
	});

	function showToast(msg: string) {
		toastMessage = msg;
		setTimeout(() => {
			if (toastMessage === msg) toastMessage = '';
		}, 4000);
	}

	const filteredOperators = $derived(
		operators.filter((op) => {
			if (!searchQuery.trim()) return true;
			const q = searchQuery.toLowerCase();
			return (
				op.name.toLowerCase().includes(q) ||
				op.email.toLowerCase().includes(q) ||
				op.userType.toLowerCase().includes(q)
			);
		})
	);

	const totalActive = $derived(
		operators.reduce((acc, o) => acc + o.visaActive + o.vfsActive + o.holidayActive, 0)
	);

	const totalCapacity = $derived(
		operators.reduce((acc, o) => acc + o.visaLimit + o.vfsLimit + o.holidayLimit, 0)
	);

	const totalCompletedToday = $derived(
		operators.reduce((acc, o) => acc + o.completedTodayCount, 0)
	);

	function openEditLimits(op: OperatorWorkloadOverviewResponse) {
		editingLimitsOperator = op;
		editVisaLimit = op.visaLimit;
		editVfsLimit = op.vfsLimit;
		editHolidayLimit = op.holidayLimit;
	}

	function closeEditLimits() {
		editingLimitsOperator = null;
	}

	async function saveLimits() {
		if (!editingLimitsOperator) return;
		isSavingLimits = true;
		try {
			await updateOperatorWorkloadLimits(editingLimitsOperator.userId, [
				{ entityType: 'VISA', maxLimit: editVisaLimit },
				{ entityType: 'VFS', maxLimit: editVfsLimit },
				{ entityType: 'HOLIDAY', maxLimit: editHolidayLimit }
			]);
			showToast(`Updated capacity limits for ${editingLimitsOperator.name}`);
			closeEditLimits();
			await loadData(true);
		} catch (err: any) {
			errorMessage = err?.message || 'Failed to update workload limits.';
		} finally {
			isSavingLimits = false;
		}
	}

	function openReassign(item: OperatorActiveItemResponse, currentOp: OperatorWorkloadOverviewResponse) {
		reassigningItem = { item, currentOp };
		reassignTargetUserId = 0;
		reassignReason = '';
	}

	function closeReassign() {
		reassigningItem = null;
	}

	async function confirmReassign() {
		if (!reassigningItem || !reassignTargetUserId) return;
		isActionLoading = true;
		try {
			await reassignAssignment(
				reassigningItem.item.assignmentId,
				reassignTargetUserId,
				reassignReason || 'Reassigned from Command Center'
			);
			showToast(`Reassigned ${reassigningItem.item.entityDocumentNumber || 'task'} successfully`);
			closeReassign();
			await loadData(true);
		} catch (err: any) {
			showToast(err?.message || 'Failed to reassign task');
		} finally {
			isActionLoading = false;
		}
	}

	async function handleRelease(item: OperatorActiveItemResponse, opName: string) {
		if (!confirm(`Are you sure you want to release ${item.entityDocumentNumber || 'this task'} from ${opName}? It will return to the unclaimed pending queue.`)) {
			return;
		}
		isActionLoading = true;
		try {
			await releaseAssignment(item.assignmentId, 'Released by Operational Admin');
			showToast(`Released ${item.entityDocumentNumber || 'task'} back to pending queue`);
			await loadData(true);
		} catch (err: any) {
			showToast(err?.message || 'Failed to release task');
		} finally {
			isActionLoading = false;
		}
	}

	function getDetailRoute(item: OperatorActiveItemResponse): string {
		const type = (item.entityType || '').toUpperCase();
		if (type.includes('VISA')) return `/visas/${item.entityId}`;
		if (type.includes('VFS')) return `/vfs/${item.entityId}`;
		if (type.includes('HOLIDAY')) return `/holidays/${item.entityId}`;
		return '#';
	}

	function getPercent(active: number, limit: number): number {
		if (limit <= 0) return 0;
		return Math.min(100, Math.round((active / limit) * 100));
	}

	function toggleExpand(opId: number) {
		if (expandedOperatorId === opId) {
			expandedOperatorId = null;
			taskSearchQuery = '';
		} else {
			expandedOperatorId = opId;
			taskSearchQuery = '';
		}
	}

	function filterActiveItems(items: OperatorActiveItemResponse[] | undefined | null): OperatorActiveItemResponse[] {
		if (!items || items.length === 0) return [];
		const q = taskSearchQuery.trim().toLowerCase();
		if (!q) return items;
		return items.filter(
			(i) =>
				(i.entityDocumentNumber && i.entityDocumentNumber.toLowerCase().includes(q)) ||
				(i.entityType && i.entityType.toLowerCase().includes(q)) ||
				String(i.entityId).includes(q)
		);
	}
</script>

<svelte:head>
	<title>Operators & Workload — Texas Operational Portal</title>
</svelte:head>

<div class="max-w-7xl mx-auto space-y-6 pb-10">
	{#if !$isOperationalAdmin}
		<div class="flex flex-col sm:flex-row sm:items-center gap-4 p-6 sm:p-8 rounded-2xl border border-destructive/25 bg-destructive/10 text-destructive">
			<div class="shrink-0">
				<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<circle cx="12" cy="12" r="10" />
					<line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
				</svg>
			</div>
			<div>
				<h2 class="text-lg font-bold">Access Restricted</h2>
				<p class="text-sm text-muted-foreground mt-0.5">
					The Operators Command Center is restricted to Operations Administrators.
				</p>
				<button
					class="mt-3 inline-flex items-center px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
					onclick={() => goto('/dashboard')}
				>
					Return to Dashboard
				</button>
			</div>
		</div>
	{:else}
		<!-- Header -->
		<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border/60">
			<div class="space-y-1.5 min-w-0">
				<nav class="flex items-center gap-2 text-xs text-muted-foreground" aria-label="Breadcrumb">
					<a href="/dashboard" class="hover:text-foreground transition-colors">Home</a>
					<span class="opacity-50">/</span>
					<span class="text-foreground font-medium">Operators & Workload</span>
				</nav>
				<div class="flex items-center gap-2.5 flex-wrap">
					<h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
						Operators Command Center
					</h1>
					<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-blue-500/12 text-blue-600 dark:text-blue-400 border border-blue-500/25 whitespace-nowrap">
						Supervisory View
					</span>
				</div>
				<p class="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
					Monitor real-time team workload, active claimed tasks, adjust capacity thresholds, and reassign work across all operators.
				</p>
			</div>

			<div class="flex items-center justify-end shrink-0">
				<button
					class="inline-flex items-center gap-2 h-9 px-4 rounded-xl border border-border bg-card text-foreground text-xs font-semibold shadow-xs hover:bg-accent transition-colors cursor-pointer disabled:opacity-50"
					onclick={() => loadData(true)}
					disabled={isRefreshing || isLoading}
					aria-label="Refresh data"
				>
					<svg
						class={['w-3.5 h-3.5', isRefreshing ? 'animate-spin' : ''].join(' ')}
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
					>
						<polyline points="23 4 23 10 17 10" />
						<polyline points="1 20 1 14 7 14" />
						<path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
					</svg>
					<span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
				</button>
			</div>
		</div>

		<!-- Toast notification -->
		{#if toastMessage}
			<div
				class="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-sm font-semibold"
				role="status"
			>
				<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
					<polyline points="22 4 12 14.01 9 11.01" />
				</svg>
				<span>{toastMessage}</span>
			</div>
		{/if}

		{#if errorMessage}
			<div
				class="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-sm"
				role="alert"
			>
				<span>{errorMessage}</span>
				<button class="text-xs font-semibold underline cursor-pointer shrink-0" onclick={() => loadData()}>
					Try again
				</button>
			</div>
		{/if}

		<!-- Team KPI Strip -->
		<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
			<KpiCard
				variant="light"
				tone="blue"
				title="Active Operators"
				subtitle="{operators.length} registered staff"
				value={operators.filter((o) => o.isActive).length}
			>
				{#snippet icon()}
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
						<circle cx="9" cy="7" r="4" />
						<path d="M23 21v-2a4 4 0 0 0-3-3.87" />
						<path d="M16 3.13a4 4 0 0 1 0 7.75" />
					</svg>
				{/snippet}
			</KpiCard>

			<KpiCard
				variant="light"
				tone="amber"
				title="Currently In-Flight"
				subtitle="Across all 3 services"
				value={totalActive}
			>
				{#snippet icon()}
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<circle cx="12" cy="12" r="10" />
						<polyline points="12 6 12 12 16 14" />
					</svg>
				{/snippet}
			</KpiCard>

			<KpiCard
				variant="light"
				tone="emerald"
				title="Completed Today"
				subtitle="Company-wide output"
				value={totalCompletedToday}
			>
				{#snippet icon()}
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
						<polyline points="22 4 12 14.01 9 11.01" />
					</svg>
				{/snippet}
			</KpiCard>

			<KpiCard
				variant="light"
				tone="violet"
				title="Team Capacity Load"
				subtitle="{totalActive} of {totalCapacity} slots used"
				value="{totalCapacity > 0 ? Math.round((totalActive / totalCapacity) * 100) : 0}%"
			>
				{#snippet icon()}
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<line x1="18" y1="20" x2="18" y2="10" />
						<line x1="12" y1="20" x2="12" y2="4" />
						<line x1="6" y1="20" x2="6" y2="14" />
					</svg>
				{/snippet}
			</KpiCard>
		</div>

		<!-- Toolbar / Search & View Switcher -->
		<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
			<div class="relative w-full sm:max-w-sm">
				<svg
					class="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
				>
					<circle cx="11" cy="11" r="8" />
					<line x1="21" y1="21" x2="16.65" y2="16.65" />
				</svg>
				<input
					type="search"
					placeholder="Search operators by name or email..."
					bind:value={searchQuery}
					class="w-full h-9.5 pl-9 pr-8 rounded-xl border border-border bg-card text-foreground text-xs sm:text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
				/>
				{#if searchQuery}
					<button
						type="button"
						class="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-base leading-none cursor-pointer"
						onclick={() => (searchQuery = '')}
						aria-label="Clear search"
					>
						×
					</button>
				{/if}
			</div>

			<div class="flex items-center justify-between sm:justify-end gap-3 flex-wrap">
				<span class="text-xs text-muted-foreground">
					Showing <strong class="text-foreground">{filteredOperators.length}</strong> of
					<strong class="text-foreground">{operators.length}</strong> operators
				</span>

				<!-- View Mode Switcher (Hidden on small screens where card layout is always used) -->
				<div class="hidden md:inline-flex items-center border border-border rounded-xl p-0.5 bg-card shadow-xs" role="group" aria-label="View mode">
					<button
						type="button"
						class={[
							'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
							viewMode === 'table'
								? 'bg-primary/12 text-primary'
								: 'text-muted-foreground hover:text-foreground'
						].join(' ')}
						onclick={() => (viewMode = 'table')}
						title="Tabular View"
						aria-pressed={viewMode === 'table'}
					>
						<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
							<line x1="3" y1="6" x2="21" y2="6" />
							<line x1="3" y1="12" x2="21" y2="12" />
							<line x1="3" y1="18" x2="21" y2="18" />
						</svg>
						<span>Table View</span>
					</button>
					<button
						type="button"
						class={[
							'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
							viewMode === 'cards'
								? 'bg-primary/12 text-primary'
								: 'text-muted-foreground hover:text-foreground'
						].join(' ')}
						onclick={() => (viewMode = 'cards')}
						title="Cards View"
						aria-pressed={viewMode === 'cards'}
					>
						<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
							<rect x="3" y="3" width="7" height="7" />
							<rect x="14" y="3" width="7" height="7" />
							<rect x="14" y="14" width="7" height="7" />
							<rect x="3" y="14" width="7" height="7" />
						</svg>
						<span>Cards View</span>
					</button>
				</div>
			</div>
		</div>

		{#if isLoading}
			<div class="bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
				<div class="divide-y divide-border/50" aria-busy="true" aria-label="Loading operators table">
					{#each Array(5) as _}
						<div class="flex items-center gap-4 px-5 py-4 animate-pulse">
							<div class="w-8 h-4 bg-muted rounded"></div>
							<div class="w-40 h-4 bg-muted rounded"></div>
							<div class="w-20 h-4 bg-muted rounded"></div>
							<div class="flex-1 h-4 bg-muted rounded"></div>
							<div class="w-24 h-4 bg-muted rounded"></div>
						</div>
					{/each}
				</div>
			</div>
		{:else if filteredOperators.length === 0}
			<div class="bg-card border border-border rounded-2xl p-12 text-center shadow-xs">
				<div class="w-12 h-12 rounded-full bg-muted/60 text-muted-foreground flex items-center justify-center mx-auto mb-3">
					<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
						<circle cx="12" cy="12" r="10" />
						<line x1="12" y1="8" x2="12" y2="12" />
						<line x1="12" y1="16" x2="12.01" y2="16" />
					</svg>
				</div>
				<h3 class="font-bold text-base text-foreground">No operators found</h3>
				<p class="text-xs sm:text-sm text-muted-foreground mt-1">
					{searchQuery ? 'Try clearing your search query.' : 'No active operational staff recorded in the system.'}
				</p>
			</div>
		{:else}
			<!-- Desktop Tabular View -->
			{#if viewMode === 'table'}
				<div class="hidden md:block bg-card border border-border rounded-2xl shadow-xs overflow-hidden">
					<div class="overflow-x-auto" role="region" aria-label="Operators workload table">
						<table class="w-full min-w-[980px] border-collapse text-sm">
							<thead class="bg-muted/40 border-b border-border">
								<tr class="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
									<th scope="col" class="px-3.5 py-3 w-12 text-center">#</th>
									<th scope="col" class="px-4 py-3 text-left min-w-[220px]">Operator</th>
									<th scope="col" class="px-3.5 py-3 text-center whitespace-nowrap">Role</th>
									<th scope="col" class="px-3.5 py-3 text-center whitespace-nowrap">Status</th>
									<th scope="col" class="px-3.5 py-3 text-left whitespace-nowrap min-w-[115px]">Visas Capacity</th>
									<th scope="col" class="px-3.5 py-3 text-left whitespace-nowrap min-w-[115px]">VFS Capacity</th>
									<th scope="col" class="px-3.5 py-3 text-left whitespace-nowrap min-w-[115px]">Holidays Capacity</th>
									<th scope="col" class="px-3.5 py-3 text-center whitespace-nowrap">In-Flight</th>
									<th scope="col" class="px-3.5 py-3 text-center whitespace-nowrap">Completed Today</th>
									<th scope="col" class="px-4 py-3 text-right whitespace-nowrap">Actions</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-border/50">
								{#each filteredOperators as op, idx (op.userId)}
									{@const totalOpActive = op.visaActive + op.vfsActive + op.holidayActive}
									{@const isExpanded = expandedOperatorId === op.userId}
									{@const visibleTasks = filterActiveItems(op.activeItems)}

									<tr class={['transition-colors hover:bg-muted/25', isExpanded ? 'bg-primary/[0.03]' : ''].join(' ')}>
										<!-- # -->
										<td class="px-3.5 py-3.5 text-center font-mono text-xs text-muted-foreground tabular-nums">
											{idx + 1}
										</td>

										<!-- Operator Profile -->
										<td class="px-4 py-3.5">
											<div class="flex items-center gap-3 min-w-0">
												<div class="w-8.5 h-8.5 rounded-full bg-primary/12 text-primary flex items-center justify-center font-bold text-xs shrink-0">
													{op.name ? op.name.charAt(0).toUpperCase() : 'U'}
												</div>
												<div class="min-w-0">
													<div class="font-semibold text-sm text-foreground truncate">{op.name}</div>
													<div class="text-xs text-muted-foreground truncate">{op.email}</div>
												</div>
											</div>
										</td>

										<!-- Role -->
										<td class="px-3.5 py-3.5 text-center whitespace-nowrap">
											<span
												class={[
													'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide',
													op.userType.toLowerCase() === 'admin'
														? 'bg-purple-500/12 text-purple-600 dark:text-purple-400'
														: 'bg-muted text-muted-foreground'
												].join(' ')}
											>
												{op.userType}
											</span>
										</td>

										<!-- Status -->
										<td class="px-3.5 py-3.5 text-center whitespace-nowrap">
											<span
												class={[
													'inline-flex items-center gap-1.5 text-xs font-semibold',
													op.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
												].join(' ')}
											>
												<span class={['w-1.5 h-1.5 rounded-full', op.isActive ? 'bg-emerald-500' : 'bg-muted-foreground'].join(' ')}></span>
												<span>{op.isActive ? 'Active' : 'Inactive'}</span>
											</span>
										</td>

										<!-- Visas Capacity -->
										<td class="px-3.5 py-3.5">
											<div class="flex flex-col gap-1.5 min-w-[95px]">
												<div class="flex items-baseline gap-1 text-xs tabular-nums">
													<span class="font-bold text-blue-600 dark:text-blue-400">{op.visaActive}</span>
													<span class="text-muted-foreground/60">/</span>
													<span class="text-muted-foreground">{op.visaLimit}</span>
												</div>
												<div class="h-1.5 w-full bg-muted rounded-full overflow-hidden">
													<div
														class={[
															'h-full rounded-full transition-all duration-300',
															op.visaActive >= op.visaLimit ? 'bg-rose-500' : 'bg-blue-600'
														].join(' ')}
														style="width: {getPercent(op.visaActive, op.visaLimit)}%"
													></div>
												</div>
											</div>
										</td>

										<!-- VFS Capacity -->
										<td class="px-3.5 py-3.5">
											<div class="flex flex-col gap-1.5 min-w-[95px]">
												<div class="flex items-baseline gap-1 text-xs tabular-nums">
													<span class="font-bold text-purple-600 dark:text-purple-400">{op.vfsActive}</span>
													<span class="text-muted-foreground/60">/</span>
													<span class="text-muted-foreground">{op.vfsLimit}</span>
												</div>
												<div class="h-1.5 w-full bg-muted rounded-full overflow-hidden">
													<div
														class={[
															'h-full rounded-full transition-all duration-300',
															op.vfsActive >= op.vfsLimit ? 'bg-rose-500' : 'bg-purple-600'
														].join(' ')}
														style="width: {getPercent(op.vfsActive, op.vfsLimit)}%"
													></div>
												</div>
											</div>
										</td>

										<!-- Holidays Capacity -->
										<td class="px-3.5 py-3.5">
											<div class="flex flex-col gap-1.5 min-w-[95px]">
												<div class="flex items-baseline gap-1 text-xs tabular-nums">
													<span class="font-bold text-emerald-600 dark:text-emerald-400">{op.holidayActive}</span>
													<span class="text-muted-foreground/60">/</span>
													<span class="text-muted-foreground">{op.holidayLimit}</span>
												</div>
												<div class="h-1.5 w-full bg-muted rounded-full overflow-hidden">
													<div
														class={[
															'h-full rounded-full transition-all duration-300',
															op.holidayActive >= op.holidayLimit ? 'bg-rose-500' : 'bg-emerald-600'
														].join(' ')}
														style="width: {getPercent(op.holidayActive, op.holidayLimit)}%"
													></div>
												</div>
											</div>
										</td>

										<!-- Total In-Flight -->
										<td class="px-3.5 py-3.5 text-center whitespace-nowrap">
											<span
												class={[
													'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border tabular-nums',
													totalOpActive === 0
														? 'bg-muted/50 text-muted-foreground border-border'
														: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
												].join(' ')}
											>
												{totalOpActive} active
											</span>
										</td>

										<!-- Completed Today -->
										<td class="px-3.5 py-3.5 text-center whitespace-nowrap">
											<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 tabular-nums">
												<svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
													<polyline points="20 6 9 17 4 12" />
												</svg>
												<span>{op.completedTodayCount}</span>
											</span>
										</td>

										<!-- Actions -->
										<td class="px-4 py-3.5 text-right whitespace-nowrap">
											<div class="inline-flex items-center justify-end gap-2">
												<button
													type="button"
													class={[
														'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums whitespace-nowrap',
														isExpanded
															? 'bg-primary/12 border-primary/40 text-primary'
															: 'bg-background border-border text-foreground hover:bg-primary/10 hover:border-primary/40 hover:text-primary'
													].join(' ')}
													onclick={() => toggleExpand(op.userId)}
													title="View claimed tasks"
												>
													<span>Tasks ({totalOpActive})</span>
													<svg
														class={['w-3.5 h-3.5 transition-transform duration-200', isExpanded ? 'rotate-180' : ''].join(' ')}
														viewBox="0 0 24 24"
														fill="none"
														stroke="currentColor"
														stroke-width="2.5"
													>
														<polyline points="6 9 12 15 18 9" />
													</svg>
												</button>

												<button
													type="button"
													class="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold border border-border bg-background text-foreground hover:bg-muted transition-colors cursor-pointer whitespace-nowrap"
													onclick={() => openEditLimits(op)}
													title="Edit capacity limits"
												>
													<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
														<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
														<circle cx="12" cy="12" r="3" />
													</svg>
													<span>Limits</span>
												</button>
											</div>
										</td>
									</tr>

									<!-- Expandable Accordion Sub-row -->
									{#if isExpanded}
										<tr class="bg-muted/20">
											<td colspan="10" class="p-0 border-b-2 border-border">
												<div class="px-6 py-4 border-t border-dashed border-border space-y-3">
													<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
														<div class="flex items-center gap-2 flex-wrap">
															<span class="text-xs font-bold text-foreground uppercase tracking-wider">
																Active Tasks Claimed by {op.name}
															</span>
															<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary/12 text-primary tabular-nums">
																{op.activeItems?.length || 0} claimed
															</span>
															{#if taskSearchQuery && visibleTasks.length !== (op.activeItems?.length || 0)}
																<span class="text-xs text-muted-foreground">
																	({visibleTasks.length} matching)
																</span>
															{/if}
														</div>

														<div class="flex items-center gap-3 flex-wrap">
															{#if (op.activeItems?.length || 0) > 5}
																<input
																	type="search"
																	placeholder="Filter document no or ID..."
																	bind:value={taskSearchQuery}
																	class="h-8 px-3 rounded-lg border border-border bg-card text-foreground text-xs outline-none focus:border-primary w-56"
																/>
															{/if}
															<span class="text-xs text-muted-foreground">
																Reassign or release tasks back to the queue immediately.
															</span>
														</div>
													</div>

													{#if !op.activeItems || op.activeItems.length === 0}
														<div class="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-card border border-border text-xs text-muted-foreground">
															<svg class="w-4 h-4 text-emerald-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
																<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
																<polyline points="22 4 12 14.01 9 11.01" />
															</svg>
															<span>No active tasks in progress. Operator is currently free to take on new assignments.</span>
														</div>
													{:else if visibleTasks.length === 0}
														<div class="px-4 py-6 rounded-xl bg-card border border-border text-center text-xs text-muted-foreground">
															No claimed tasks matching "{taskSearchQuery}".
														</div>
													{:else}
														<div class="bg-card border border-border rounded-xl overflow-hidden">
															<div class="max-h-[400px] overflow-y-auto">
																<table class="w-full border-collapse text-xs">
																	<thead class="sticky top-0 z-10 bg-muted/90 backdrop-blur-xs border-b border-border">
																		<tr class="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
																			<th class="px-4 py-2.5 text-left w-28">Service</th>
																			<th class="px-4 py-2.5 text-left">Application Ref</th>
																			<th class="px-4 py-2.5 text-left whitespace-nowrap">Assigned Time</th>
																			<th class="px-4 py-2.5 text-right whitespace-nowrap">Administrative Actions</th>
																		</tr>
																	</thead>
																	<tbody class="divide-y divide-border/50">
																		{#each visibleTasks as item (item.assignmentId)}
																			<tr class="hover:bg-muted/20 transition-colors">
																				<td class="px-4 py-2.5 text-left whitespace-nowrap">
																					<AssignmentBadge type={item.entityType} />
																				</td>
																				<td class="px-4 py-2.5 text-left">
																					<a
																						href={getDetailRoute(item)}
																						class="font-mono font-semibold text-primary hover:underline"
																						title="Open application in detail view"
																					>
																						{item.entityDocumentNumber || `#${item.entityType}-${item.entityId}`}
																					</a>
																				</td>
																				<td class="px-4 py-2.5 text-left text-muted-foreground font-mono whitespace-nowrap">
																					{formatDate(item.assignedAt)}
																				</td>
																				<td class="px-4 py-2.5 text-right whitespace-nowrap">
																					<div class="inline-flex items-center justify-end gap-1.5">
																						<button
																							type="button"
																							class="px-2.5 py-1 rounded-md text-[11px] font-semibold border border-border bg-background text-foreground hover:bg-blue-500/10 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer disabled:opacity-50"
																							onclick={() => openReassign(item, op)}
																							disabled={isActionLoading}
																							title="Reassign to another staff member"
																						>
																							Reassign
																						</button>
																						<button
																							type="button"
																							class="px-2.5 py-1 rounded-md text-[11px] font-semibold border border-border bg-background text-foreground hover:bg-rose-500/10 hover:border-rose-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-50"
																							onclick={() => handleRelease(item, op.name)}
																							disabled={isActionLoading}
																							title="Release task back to unclaimed queue"
																						>
																							Release
																						</button>
																					</div>
																				</td>
																			</tr>
																		{/each}
																	</tbody>
																</table>
															</div>
														</div>
													{/if}
												</div>
											</td>
										</tr>
									{/if}
								{/each}
							</tbody>
						</table>
					</div>
				</div>
			{/if}

			<!-- Cards View (Always shown on < md screens, and on desktop when Cards View is selected) -->
			<div class={viewMode === 'cards' ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4' : 'grid grid-cols-1 gap-4 md:hidden'}>
				{#each filteredOperators as op (op.userId)}
					{@const totalOpActive = op.visaActive + op.vfsActive + op.holidayActive}
					{@const isExpanded = expandedOperatorId === op.userId}
					{@const visibleTasks = filterActiveItems(op.activeItems)}

					<div
						class={[
							'bg-card border rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4 transition-all hover:shadow-md',
							isExpanded ? 'border-primary/50 md:col-span-2 xl:col-span-3' : 'border-border'
						].join(' ')}
					>
						<!-- Top card header -->
						<div class="flex items-start justify-between gap-3">
							<div class="flex items-center gap-3 min-w-0 flex-1">
								<div class="w-11 h-11 rounded-full bg-primary/12 text-primary flex items-center justify-center font-bold text-base shrink-0">
									{op.name ? op.name.charAt(0).toUpperCase() : 'U'}
								</div>
								<div class="min-w-0 flex-1">
									<div class="flex items-center gap-2 flex-wrap">
										<h2 class="text-sm sm:text-base font-bold text-foreground truncate">{op.name}</h2>
										<span
											class={[
												'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide shrink-0',
												op.userType.toLowerCase() === 'admin'
													? 'bg-purple-500/12 text-purple-600 dark:text-purple-400'
													: 'bg-muted text-muted-foreground'
											].join(' ')}
										>
											{op.userType}
										</span>
									</div>
									<div class="text-xs text-muted-foreground truncate mt-0.5">{op.email}</div>
								</div>
							</div>

							<button
								type="button"
								class="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold border border-border bg-background text-foreground hover:bg-accent hover:border-primary/30 hover:text-primary transition-colors cursor-pointer shrink-0 whitespace-nowrap"
								onclick={() => openEditLimits(op)}
								title="Change workload capacity limits for this operator"
							>
								<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
									<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
									<circle cx="12" cy="12" r="3" />
								</svg>
								<span>Limits</span>
							</button>
						</div>

						<!-- Capacity meters -->
						<div class="grid grid-cols-3 gap-3 bg-muted/35 p-3 rounded-xl border border-border/60">
							<div class="flex flex-col gap-1.5 min-w-0">
								<div class="flex items-baseline justify-between gap-1 text-xs">
									<span class="font-bold text-blue-600 dark:text-blue-400">Visas</span>
									<span class="text-muted-foreground tabular-nums whitespace-nowrap">
										<strong class="text-foreground">{op.visaActive}</strong>/{op.visaLimit}
									</span>
								</div>
								<div class="h-1.5 bg-muted rounded-full overflow-hidden">
									<div
										class={['h-full rounded-full transition-all duration-300', op.visaActive >= op.visaLimit ? 'bg-rose-500' : 'bg-blue-600'].join(' ')}
										style="width: {getPercent(op.visaActive, op.visaLimit)}%"
									></div>
								</div>
							</div>

							<div class="flex flex-col gap-1.5 min-w-0">
								<div class="flex items-baseline justify-between gap-1 text-xs">
									<span class="font-bold text-purple-600 dark:text-purple-400">VFS</span>
									<span class="text-muted-foreground tabular-nums whitespace-nowrap">
										<strong class="text-foreground">{op.vfsActive}</strong>/{op.vfsLimit}
									</span>
								</div>
								<div class="h-1.5 bg-muted rounded-full overflow-hidden">
									<div
										class={['h-full rounded-full transition-all duration-300', op.vfsActive >= op.vfsLimit ? 'bg-rose-500' : 'bg-purple-600'].join(' ')}
										style="width: {getPercent(op.vfsActive, op.vfsLimit)}%"
									></div>
								</div>
							</div>

							<div class="flex flex-col gap-1.5 min-w-0">
								<div class="flex items-baseline justify-between gap-1 text-xs">
									<span class="font-bold text-emerald-600 dark:text-emerald-400">Holidays</span>
									<span class="text-muted-foreground tabular-nums whitespace-nowrap">
										<strong class="text-foreground">{op.holidayActive}</strong>/{op.holidayLimit}
									</span>
								</div>
								<div class="h-1.5 bg-muted rounded-full overflow-hidden">
									<div
										class={['h-full rounded-full transition-all duration-300', op.holidayActive >= op.holidayLimit ? 'bg-rose-500' : 'bg-emerald-600'].join(' ')}
										style="width: {getPercent(op.holidayActive, op.holidayLimit)}%"
									></div>
								</div>
							</div>
						</div>

						<!-- Output badge + Tasks toggle -->
						<div class="flex items-center justify-between gap-3 pt-3 border-t border-border/60">
							<div class="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
								<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
									<polyline points="20 6 9 17 4 12" />
								</svg>
								<span><strong>{op.completedTodayCount}</strong> completed today</span>
							</div>

							<button
								type="button"
								class="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer tabular-nums whitespace-nowrap"
								onclick={() => toggleExpand(op.userId)}
								aria-expanded={isExpanded}
							>
								<span>{isExpanded ? 'Hide Claimed Tasks' : `View Claimed Tasks (${totalOpActive})`}</span>
								<svg
									class={['w-3.5 h-3.5 transition-transform duration-200', isExpanded ? 'rotate-180' : ''].join(' ')}
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
								>
									<polyline points="6 9 12 15 18 9" />
								</svg>
							</button>
						</div>

						<!-- Collapsible Active Tasks Panel -->
						{#if isExpanded}
							<div class="pt-3 border-t border-border space-y-2.5">
								{#if !op.activeItems || op.activeItems.length === 0}
									<div class="flex items-center gap-2 p-3 rounded-xl bg-muted/40 text-xs text-muted-foreground">
										<svg class="w-4 h-4 text-emerald-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
											<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
											<polyline points="22 4 12 14.01 9 11.01" />
										</svg>
										<span>No active tasks in progress. Operator is ready for assignments.</span>
									</div>
								{:else}
									{#if op.activeItems.length > 5}
										<div class="flex items-center justify-between gap-2">
											<input
												type="search"
												placeholder="Filter document no or ID..."
												bind:value={taskSearchQuery}
												class="h-8 px-3 rounded-lg border border-border bg-background text-foreground text-xs outline-none focus:border-primary w-full sm:w-64"
											/>
											<span class="text-[11px] text-muted-foreground shrink-0 tabular-nums">
												{visibleTasks.length} / {op.activeItems.length}
											</span>
										</div>
									{/if}
									<div class="max-h-[360px] overflow-auto border border-border rounded-xl">
										<table class="w-full min-w-[480px] border-collapse text-xs">
											<thead class="sticky top-0 z-10 bg-muted/90 backdrop-blur-xs border-b border-border">
												<tr class="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
													<th class="px-3 py-2 text-left">Service</th>
													<th class="px-3 py-2 text-left">Reference</th>
													<th class="px-3 py-2 text-left whitespace-nowrap">Assigned At</th>
													<th class="px-3 py-2 text-right whitespace-nowrap">Admin Actions</th>
												</tr>
											</thead>
											<tbody class="divide-y divide-border/50">
												{#each visibleTasks as item (item.assignmentId)}
													<tr class="hover:bg-muted/20">
														<td class="px-3 py-2 text-left whitespace-nowrap">
															<AssignmentBadge type={item.entityType} />
														</td>
														<td class="px-3 py-2 text-left">
															<a
																href={getDetailRoute(item)}
																class="font-mono font-semibold text-primary hover:underline"
																title="Open application details"
															>
																{item.entityDocumentNumber || `#${item.entityType}-${item.entityId}`}
															</a>
														</td>
														<td class="px-3 py-2 text-left text-muted-foreground font-mono whitespace-nowrap">
															{formatDate(item.assignedAt)}
														</td>
														<td class="px-3 py-2 text-right whitespace-nowrap">
															<div class="inline-flex items-center justify-end gap-1.5">
																<button
																	type="button"
																	class="px-2 py-1 rounded-md text-[11px] font-semibold border border-border bg-background text-foreground hover:bg-blue-500/10 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer disabled:opacity-50"
																	onclick={() => openReassign(item, op)}
																	disabled={isActionLoading}
																	title="Reassign to another operator"
																>
																	Reassign
																</button>
																<button
																	type="button"
																	class="px-2 py-1 rounded-md text-[11px] font-semibold border border-border bg-background text-foreground hover:bg-rose-500/10 hover:border-rose-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-50"
																	onclick={() => handleRelease(item, op.name)}
																	disabled={isActionLoading}
																	title="Release task back to unclaimed pending queue"
																>
																	Release
																</button>
															</div>
														</td>
													</tr>
												{/each}
											</tbody>
										</table>
									</div>
								{/if}
							</div>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	{/if}
</div>

<!-- Edit Limits Modal -->
{#if editingLimitsOperator}
	<div class="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4" onclick={closeEditLimits} role="presentation">
		<div
			class="bg-card text-card-foreground border border-border rounded-2xl max-w-md w-full shadow-2xl overflow-hidden outline-none"
			onclick={(e) => e.stopPropagation()}
			role="dialog"
			tabindex="-1"
			aria-labelledby="modal-title"
			aria-modal="true"
		>
			<div class="flex items-start justify-between px-6 py-4 border-b border-border">
				<div>
					<h3 id="modal-title" class="text-base font-bold text-foreground">Edit Workload Capacity</h3>
					<p class="text-xs text-muted-foreground mt-0.5">
						Adjust concurrent processing limits for <strong class="text-foreground">{editingLimitsOperator.name}</strong>
					</p>
				</div>
				<button
					type="button"
					class="text-muted-foreground hover:text-foreground text-xl leading-none cursor-pointer"
					onclick={closeEditLimits}
					aria-label="Close modal"
				>
					×
				</button>
			</div>

			<div class="p-6 space-y-4">
				<div class="space-y-1.5">
					<label for="visa-limit" class="flex items-center justify-between text-xs">
						<span class="font-semibold text-blue-600 dark:text-blue-400">Visas Max Limit</span>
						<span class="text-muted-foreground tabular-nums">Current active: {editingLimitsOperator.visaActive}</span>
					</label>
					<input
						id="visa-limit"
						type="number"
						min="1"
						max="1000"
						bind:value={editVisaLimit}
						class="w-full h-9.5 px-3 rounded-lg border border-border bg-background text-foreground text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
					/>
				</div>

				<div class="space-y-1.5">
					<label for="vfs-limit" class="flex items-center justify-between text-xs">
						<span class="font-semibold text-purple-600 dark:text-purple-400">VFS Appointments Max Limit</span>
						<span class="text-muted-foreground tabular-nums">Current active: {editingLimitsOperator.vfsActive}</span>
					</label>
					<input
						id="vfs-limit"
						type="number"
						min="1"
						max="1000"
						bind:value={editVfsLimit}
						class="w-full h-9.5 px-3 rounded-lg border border-border bg-background text-foreground text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
					/>
				</div>

				<div class="space-y-1.5">
					<label for="holiday-limit" class="flex items-center justify-between text-xs">
						<span class="font-semibold text-emerald-600 dark:text-emerald-400">Holiday Packages Max Limit</span>
						<span class="text-muted-foreground tabular-nums">Current active: {editingLimitsOperator.holidayActive}</span>
					</label>
					<input
						id="holiday-limit"
						type="number"
						min="1"
						max="1000"
						bind:value={editHolidayLimit}
						class="w-full h-9.5 px-3 rounded-lg border border-border bg-background text-foreground text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
					/>
				</div>
			</div>

			<div class="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-border bg-muted/20">
				<button
					type="button"
					class="px-4 py-2 rounded-lg border border-border bg-card text-foreground text-xs font-semibold hover:bg-accent transition-colors cursor-pointer disabled:opacity-50"
					onclick={closeEditLimits}
					disabled={isSavingLimits}
				>
					Cancel
				</button>
				<button
					type="button"
					class="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
					onclick={saveLimits}
					disabled={isSavingLimits}
				>
					{isSavingLimits ? 'Saving...' : 'Save Limits'}
				</button>
			</div>
		</div>
	</div>
{/if}

<!-- Reassign Modal -->
{#if reassigningItem}
	<div class="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4" onclick={closeReassign} role="presentation">
		<div
			class="bg-card text-card-foreground border border-border rounded-2xl max-w-md w-full shadow-2xl overflow-hidden outline-none"
			onclick={(e) => e.stopPropagation()}
			role="dialog"
			tabindex="-1"
			aria-labelledby="reassign-modal-title"
			aria-modal="true"
		>
			<div class="flex items-start justify-between px-6 py-4 border-b border-border">
				<div>
					<h3 id="reassign-modal-title" class="text-base font-bold text-foreground">Reassign Application</h3>
					<p class="text-xs text-muted-foreground mt-0.5">
						Move <strong class="text-foreground">{reassigningItem.item.entityDocumentNumber || `#${reassigningItem.item.entityId}`}</strong> ({reassigningItem.item.entityType})
						from <strong class="text-foreground">{reassigningItem.currentOp.name}</strong>
					</p>
				</div>
				<button
					type="button"
					class="text-muted-foreground hover:text-foreground text-xl leading-none cursor-pointer"
					onclick={closeReassign}
					aria-label="Close modal"
				>
					×
				</button>
			</div>

			<div class="p-6 space-y-4">
				<div class="space-y-1.5">
					<label for="target-op" class="block text-xs font-semibold text-foreground">Select Destination Operator</label>
					<select
						id="target-op"
						class="w-full h-9.5 px-3 rounded-lg border border-border bg-background text-foreground text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
						bind:value={reassignTargetUserId}
					>
						<option value={0}>-- Choose Operator --</option>
						{#each operators.filter((o) => o.userId !== reassigningItem?.currentOp.userId) as op}
							<option value={op.userId}>
								{op.name} ({op.userType}) — {op.visaActive + op.vfsActive + op.holidayActive} active tasks
							</option>
						{/each}
					</select>
				</div>

				<div class="space-y-1.5">
					<label for="reassign-reason" class="block text-xs font-semibold text-foreground">Reason / Administrative Note (Optional)</label>
					<input
						id="reassign-reason"
						type="text"
						placeholder="e.g. Workload balancing, Operator leave, High priority handover"
						bind:value={reassignReason}
						class="w-full h-9.5 px-3 rounded-lg border border-border bg-background text-foreground text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
					/>
				</div>
			</div>

			<div class="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-border bg-muted/20">
				<button
					type="button"
					class="px-4 py-2 rounded-lg border border-border bg-card text-foreground text-xs font-semibold hover:bg-accent transition-colors cursor-pointer disabled:opacity-50"
					onclick={closeReassign}
					disabled={isActionLoading}
				>
					Cancel
				</button>
				<button
					type="button"
					class="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
					onclick={confirmReassign}
					disabled={isActionLoading || !reassignTargetUserId}
				>
					{isActionLoading ? 'Reassigning...' : 'Confirm Reassignment'}
				</button>
			</div>
		</div>
	</div>
{/if}
