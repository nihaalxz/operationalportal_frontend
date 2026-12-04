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
	import { formatDate } from '$lib/utils';

	let operators = $state<OperatorWorkloadOverviewResponse[]>([]);
	let isLoading = $state(true);
	let isRefreshing = $state(false);
	let searchQuery = $state('');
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
		expandedOperatorId = expandedOperatorId === opId ? null : opId;
	}
</script>

<svelte:head>
	<title>Operators & Workload — Texas Operational Portal</title>
</svelte:head>

<div class="command-center-page">
	{#if !$isOperationalAdmin}
		<div class="restricted-banner">
			<div class="restricted-icon">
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
				<button class="return-btn mt-3" onclick={() => goto('/dashboard')}>
					Return to Dashboard
				</button>
			</div>
		</div>
	{:else}
		<!-- Header -->
		<div class="page-header">
			<div class="header-left">
				<nav class="breadcrumb" aria-label="Breadcrumb">
					<a href="/dashboard">Home</a>
					<span class="breadcrumb-separator">/</span>
					<span class="breadcrumb-current">Operators & Workload</span>
				</nav>
				<div class="title-row">
					<h1 class="page-title">Operators Command Center</h1>
					<span class="role-badge">Supervisory View</span>
				</div>
				<p class="page-desc">
					Monitor real-time team workload, active claimed tasks, adjust capacity thresholds, and reassign work across all operators.
				</p>
			</div>

			<div class="header-right">
				<button
					class="action-btn action-btn--refresh"
					onclick={() => loadData(true)}
					disabled={isRefreshing || isLoading}
					aria-label="Refresh data"
				>
					<svg
						class="btn-icon"
						class:spinning={isRefreshing}
						width="16"
						height="16"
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
			<div class="toast-banner" role="status">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
					<polyline points="22 4 12 14.01 9 11.01" />
				</svg>
				<span>{toastMessage}</span>
			</div>
		{/if}

		{#if errorMessage}
			<div class="error-banner" role="alert">
				<span>{errorMessage}</span>
				<button class="retry-link" onclick={() => loadData()}>Try again</button>
			</div>
		{/if}

		<!-- Team KPI Strip -->
		<div class="kpi-grid">
			<div class="kpi-card">
				<div class="kpi-icon kpi-icon--blue">
					<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
						<circle cx="9" cy="7" r="4" />
						<path d="M23 21v-2a4 4 0 0 0-3-3.87" />
						<path d="M16 3.13a4 4 0 0 1 0 7.75" />
					</svg>
				</div>
				<div class="kpi-content">
					<span class="kpi-label">Active Operators</span>
					<span class="kpi-value">{operators.filter((o) => o.isActive).length}</span>
					<span class="kpi-sub">{operators.length} registered staff</span>
				</div>
			</div>

			<div class="kpi-card">
				<div class="kpi-icon kpi-icon--amber">
					<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<circle cx="12" cy="12" r="10" />
						<polyline points="12 6 12 12 16 14" />
					</svg>
				</div>
				<div class="kpi-content">
					<span class="kpi-label">Currently In-Flight</span>
					<span class="kpi-value">{totalActive}</span>
					<span class="kpi-sub">Across all 3 services</span>
				</div>
			</div>

			<div class="kpi-card">
				<div class="kpi-icon kpi-icon--green">
					<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
						<polyline points="22 4 12 14.01 9 11.01" />
					</svg>
				</div>
				<div class="kpi-content">
					<span class="kpi-label">Completed Today</span>
					<span class="kpi-value">{totalCompletedToday}</span>
					<span class="kpi-sub">Company-wide output</span>
				</div>
			</div>

			<div class="kpi-card">
				<div class="kpi-icon kpi-icon--purple">
					<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<line x1="18" y1="20" x2="18" y2="10" />
						<line x1="12" y1="20" x2="12" y2="4" />
						<line x1="6" y1="20" x2="6" y2="14" />
					</svg>
				</div>
				<div class="kpi-content">
					<span class="kpi-label">Team Capacity Load</span>
					<span class="kpi-value">{totalCapacity > 0 ? Math.round((totalActive / totalCapacity) * 100) : 0}%</span>
					<span class="kpi-sub">{totalActive} of {totalCapacity} slots used</span>
				</div>
			</div>
		</div>

		<!-- Toolbar / Search & View Switcher -->
		<div class="toolbar-wrap">
			<div class="search-box">
				<svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<circle cx="11" cy="11" r="8" />
					<line x1="21" y1="21" x2="16.65" y2="16.65" />
				</svg>
				<input
					type="search"
					placeholder="Search operators by name or email..."
					bind:value={searchQuery}
					class="search-input"
				/>
				{#if searchQuery}
					<button class="search-clear" onclick={() => (searchQuery = '')} aria-label="Clear search">×</button>
				{/if}
			</div>

			<div class="toolbar-right">
				<span class="toolbar-hint">
					Showing <strong>{filteredOperators.length}</strong> of <strong>{operators.length}</strong> operators
				</span>

				<!-- View Mode Switcher -->
				<div class="view-mode-group" role="group" aria-label="View mode">
					<button
						class="view-mode-btn"
						class:view-mode-btn--active={viewMode === 'table'}
						onclick={() => (viewMode = 'table')}
						title="Tabular View"
						aria-pressed={viewMode === 'table'}
					>
						<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
							<line x1="3" y1="6" x2="21" y2="6" />
							<line x1="3" y1="12" x2="21" y2="12" />
							<line x1="3" y1="18" x2="21" y2="18" />
						</svg>
						<span>Table View</span>
					</button>
					<button
						class="view-mode-btn"
						class:view-mode-btn--active={viewMode === 'cards'}
						onclick={() => (viewMode = 'cards')}
						title="Cards View"
						aria-pressed={viewMode === 'cards'}
					>
						<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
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
			<div class="loading-wrap">
				<div class="data-table-skeleton" aria-busy="true" aria-label="Loading operators table">
					{#each Array(5) as _}
						<div class="row-skeleton">
							{#each Array(7) as _}
								<div class="skeleton-block" style="width: {Math.random() * 40 + 30}%"></div>
							{/each}
						</div>
					{/each}
				</div>
			</div>
		{:else if filteredOperators.length === 0}
			<div class="empty-state">
				<div class="empty-icon">
					<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
						<circle cx="12" cy="12" r="10" />
						<line x1="12" y1="8" x2="12" y2="12" />
						<line x1="12" y1="16" x2="12.01" y2="16" />
					</svg>
				</div>
				<h3 class="font-bold text-base">No operators found</h3>
				<p class="text-sm text-muted-foreground mt-1">
					{searchQuery ? 'Try clearing your search query.' : 'No active operational staff recorded in the system.'}
				</p>
			</div>
		{:else if viewMode === 'table'}
			<!-- Tabular View -->
			<div class="table-wrap" role="region" aria-label="Operators workload table">
				<table class="data-table">
					<thead>
						<tr>
							<th scope="col" class="w-12 text-center">#</th>
							<th scope="col">Operator</th>
							<th scope="col">Role</th>
							<th scope="col">Status</th>
							<th scope="col">Visas Capacity</th>
							<th scope="col">VFS Capacity</th>
							<th scope="col">Holidays Capacity</th>
							<th scope="col" class="text-center">In-Flight</th>
							<th scope="col" class="text-center">Completed Today</th>
							<th scope="col" class="text-right">Actions</th>
						</tr>
					</thead>
					<tbody>
						{#each filteredOperators as op, idx (op.userId)}
							{@const totalOpActive = op.visaActive + op.vfsActive + op.holidayActive}
							{@const isExpanded = expandedOperatorId === op.userId}

							<tr
								class="data-table__row"
								class:row--expanded={isExpanded}
							>
								<!-- # -->
								<td class="text-center font-mono text-xs text-muted-foreground">{idx + 1}</td>

								<!-- Operator Profile -->
								<td>
									<div class="operator-profile-cell">
										<div class="avatar-circle-sm">
											{op.name ? op.name.charAt(0).toUpperCase() : 'U'}
										</div>
										<div class="min-w-0">
											<div class="font-bold text-sm text-foreground truncate">{op.name}</div>
											<div class="text-xs text-muted-foreground truncate">{op.email}</div>
										</div>
									</div>
								</td>

								<!-- Role -->
								<td>
									<span class="user-type-tag" class:user-type-tag--admin={op.userType.toLowerCase() === 'admin'}>
										{op.userType}
									</span>
								</td>

								<!-- Status -->
								<td>
									<span class="status-indicator" class:status-indicator--inactive={!op.isActive}>
										<span class="status-dot"></span>
										<span>{op.isActive ? 'Active' : 'Inactive'}</span>
									</span>
								</td>

								<!-- Visas Capacity -->
								<td>
									<div class="capacity-cell">
										<div class="capacity-stat">
											<span class="capacity-val font-semibold text-blue-600">{op.visaActive}</span>
											<span class="capacity-sep">/</span>
											<span class="capacity-max text-muted-foreground">{op.visaLimit}</span>
										</div>
										<div class="table-progress-track">
											<div
												class="table-progress-bar bg-blue-600"
												class:table-progress-bar--full={op.visaActive >= op.visaLimit}
												style="width: {getPercent(op.visaActive, op.visaLimit)}%"
											></div>
										</div>
									</div>
								</td>

								<!-- VFS Capacity -->
								<td>
									<div class="capacity-cell">
										<div class="capacity-stat">
											<span class="capacity-val font-semibold text-purple-600">{op.vfsActive}</span>
											<span class="capacity-sep">/</span>
											<span class="capacity-max text-muted-foreground">{op.vfsLimit}</span>
										</div>
										<div class="table-progress-track">
											<div
												class="table-progress-bar bg-purple-600"
												class:table-progress-bar--full={op.vfsActive >= op.vfsLimit}
												style="width: {getPercent(op.vfsActive, op.vfsLimit)}%"
											></div>
										</div>
									</div>
								</td>

								<!-- Holidays Capacity -->
								<td>
									<div class="capacity-cell">
										<div class="capacity-stat">
											<span class="capacity-val font-semibold text-emerald-600">{op.holidayActive}</span>
											<span class="capacity-sep">/</span>
											<span class="capacity-max text-muted-foreground">{op.holidayLimit}</span>
										</div>
										<div class="table-progress-track">
											<div
												class="table-progress-bar bg-emerald-600"
												class:table-progress-bar--full={op.holidayActive >= op.holidayLimit}
												style="width: {getPercent(op.holidayActive, op.holidayLimit)}%"
											></div>
										</div>
									</div>
								</td>

								<!-- Total In-Flight -->
								<td class="text-center">
									<span
										class="in-flight-badge"
										class:in-flight-badge--zero={totalOpActive === 0}
									>
										{totalOpActive} active
									</span>
								</td>

								<!-- Completed Today -->
								<td class="text-center">
									<span class="completed-today-badge">
										<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
											<polyline points="20 6 9 17 4 12" />
										</svg>
										<span>{op.completedTodayCount}</span>
									</span>
								</td>

								<!-- Actions -->
								<td class="text-right">
									<div class="table-action-btns">
										<button
											class="table-btn table-btn--tasks"
											class:table-btn--active={isExpanded}
											onclick={() => toggleExpand(op.userId)}
											title="View claimed tasks"
										>
											<span>Tasks ({totalOpActive})</span>
											<svg
												class="chevron-mini"
												class:rotated={isExpanded}
												width="13"
												height="13"
												viewBox="0 0 24 24"
												fill="none"
												stroke="currentColor"
												stroke-width="2.5"
											>
												<polyline points="6 9 12 15 18 9" />
											</svg>
										</button>

										<button
											class="table-btn table-btn--limits"
											onclick={() => openEditLimits(op)}
											title="Edit capacity limits"
										>
											<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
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
								<tr class="accordion-subrow">
									<td colspan="10" class="accordion-cell">
										<div class="tasks-drawer-inner">
											<div class="drawer-header">
												<div class="flex items-center gap-2">
													<span class="text-xs font-bold text-foreground uppercase tracking-wider">
														Active Tasks Claimed by {op.name}
													</span>
													<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary">
														{op.activeItems?.length || 0} claimed
													</span>
												</div>
												<span class="text-xs text-muted-foreground">
													Reassign or release tasks back to the queue immediately.
												</span>
											</div>

											{#if !op.activeItems || op.activeItems.length === 0}
												<div class="no-tasks-subrow">
													<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
														<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
														<polyline points="22 4 12 14.01 9 11.01" />
													</svg>
													<span>No active tasks in progress. Operator is currently free to take on new assignments.</span>
												</div>
											{:else}
												<div class="subtable-wrap">
													<table class="subtable">
														<thead>
															<tr>
																<th class="w-28">Service</th>
																<th>Application Ref</th>
																<th>Assigned Time</th>
																<th class="text-right">Administrative Actions</th>
															</tr>
														</thead>
														<tbody>
															{#each op.activeItems as item (item.assignmentId)}
																<tr>
																	<td>
																		<AssignmentBadge type={item.entityType} />
																	</td>
																	<td>
																		<a
																			href={getDetailRoute(item)}
																			class="subtask-link font-mono font-semibold"
																			title="Open application in detail view"
																		>
																			{item.entityDocumentNumber || `#${item.entityType}-${item.entityId}`}
																		</a>
																	</td>
																	<td class="text-xs text-muted-foreground font-mono">
																		{formatDate(item.assignedAt)}
																	</td>
																	<td class="text-right">
																		<div class="subtable-actions">
																			<button
																				class="mini-btn mini-btn--reassign"
																				onclick={() => openReassign(item, op)}
																				disabled={isActionLoading}
																				title="Reassign to another staff member"
																			>
																				Reassign
																			</button>
																			<button
																				class="mini-btn mini-btn--release"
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
											{/if}
										</div>
									</td>
								</tr>
							{/if}
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<!-- Cards View -->
			<div class="operators-grid">
				{#each filteredOperators as op (op.userId)}
					{@const totalOpActive = op.visaActive + op.vfsActive + op.holidayActive}
					{@const isExpanded = expandedOperatorId === op.userId}

					<div class="operator-card" class:operator-card--expanded={isExpanded}>
						<!-- Top card header -->
						<div class="card-head">
							<div class="card-user-info">
								<div class="avatar-circle">
									{op.name ? op.name.charAt(0).toUpperCase() : 'U'}
								</div>
								<div>
									<div class="flex items-center gap-2">
										<h2 class="operator-name">{op.name}</h2>
										<span class="user-type-tag" class:user-type-tag--admin={op.userType.toLowerCase() === 'admin'}>
											{op.userType}
										</span>
									</div>
									<div class="operator-email">{op.email}</div>
								</div>
							</div>

							<div class="card-head-actions">
								<button
									class="card-btn card-btn--limits"
									onclick={() => openEditLimits(op)}
									title="Change workload capacity limits for this operator"
								>
									<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
										<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
										<circle cx="12" cy="12" r="3" />
									</svg>
									<span>Limits</span>
								</button>
							</div>
						</div>

						<!-- Capacity meters -->
						<div class="meters-strip">
							<div class="meter-col">
								<div class="meter-label-row">
									<span class="meter-title text-blue-600">Visas</span>
									<span class="meter-stat"><strong>{op.visaActive}</strong> / {op.visaLimit}</span>
								</div>
								<div class="progress-track">
									<div
										class="progress-bar progress-bar--blue"
										class:progress-bar--full={op.visaActive >= op.visaLimit}
										style="width: {getPercent(op.visaActive, op.visaLimit)}%"
									></div>
								</div>
							</div>

							<div class="meter-col">
								<div class="meter-label-row">
									<span class="meter-title text-purple-600">VFS</span>
									<span class="meter-stat"><strong>{op.vfsActive}</strong> / {op.vfsLimit}</span>
								</div>
								<div class="progress-track">
									<div
										class="progress-bar progress-bar--purple"
										class:progress-bar--full={op.vfsActive >= op.vfsLimit}
										style="width: {getPercent(op.vfsActive, op.vfsLimit)}%"
									></div>
								</div>
							</div>

							<div class="meter-col">
								<div class="meter-label-row">
									<span class="meter-title text-emerald-600">Holidays</span>
									<span class="meter-stat"><strong>{op.holidayActive}</strong> / {op.holidayLimit}</span>
								</div>
								<div class="progress-track">
									<div
										class="progress-bar progress-bar--emerald"
										class:progress-bar--full={op.holidayActive >= op.holidayLimit}
										style="width: {getPercent(op.holidayActive, op.holidayLimit)}%"
									></div>
								</div>
							</div>
						</div>

						<!-- Output badge + Tasks toggle -->
						<div class="card-footer-strip">
							<div class="output-indicator">
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
									<polyline points="20 6 9 17 4 12" />
								</svg>
								<span><strong>{op.completedTodayCount}</strong> completed today</span>
							</div>

							<button
								class="toggle-tasks-btn"
								onclick={() => (expandedOperatorId = isExpanded ? null : op.userId)}
								aria-expanded={isExpanded}
							>
								<span>{isExpanded ? 'Hide Claimed Tasks' : `View Claimed Tasks (${totalOpActive})`}</span>
								<svg
									class="chevron-icon"
									class:rotated={isExpanded}
									width="14"
									height="14"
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
							<div class="active-tasks-drawer">
								{#if !op.activeItems || op.activeItems.length === 0}
									<div class="no-tasks-box">
										<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
											<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
											<polyline points="22 4 12 14.01 9 11.01" />
										</svg>
										<span>No active tasks in progress. Operator is ready for assignments.</span>
									</div>
								{:else}
									<div class="tasks-table-wrap">
										<table class="tasks-table">
											<thead>
												<tr>
													<th>Service</th>
													<th>Reference</th>
													<th>Assigned At</th>
													<th class="text-right">Admin Actions</th>
												</tr>
											</thead>
											<tbody>
												{#each op.activeItems as item (item.assignmentId)}
													<tr>
														<td>
															<AssignmentBadge type={item.entityType} />
														</td>
														<td>
															<a
																href={getDetailRoute(item)}
																class="task-ref-link"
																title="Open application details"
															>
																{item.entityDocumentNumber || `#${item.entityType}-${item.entityId}`}
															</a>
														</td>
														<td class="text-xs text-muted-foreground whitespace-nowrap">
															{formatDate(item.assignedAt)}
														</td>
														<td class="text-right">
															<div class="task-action-btns">
																<button
																	class="mini-btn mini-btn--reassign"
																	onclick={() => openReassign(item, op)}
																	disabled={isActionLoading}
																	title="Reassign to another operator"
																>
																	Reassign
																</button>
																<button
																	class="mini-btn mini-btn--release"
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
	<div class="modal-backdrop" onclick={closeEditLimits} role="presentation">
		<div
			class="modal-box"
			onclick={(e) => e.stopPropagation()}
			role="dialog"
			tabindex="-1"
			aria-labelledby="modal-title"
			aria-modal="true"
		>
			<div class="modal-header">
				<div>
					<h3 id="modal-title" class="text-lg font-bold">Edit Workload Capacity</h3>
					<p class="text-xs text-muted-foreground mt-0.5">
						Adjust concurrent processing limits for <strong>{editingLimitsOperator.name}</strong>
					</p>
				</div>
				<button class="modal-close" onclick={closeEditLimits} aria-label="Close modal">×</button>
			</div>

			<div class="modal-body">
				<div class="limit-input-group">
					<label for="visa-limit" class="limit-label">
						<span class="font-semibold text-blue-600">Visas Max Limit</span>
						<span class="text-xs text-muted-foreground">Current active: {editingLimitsOperator.visaActive}</span>
					</label>
					<input
						id="visa-limit"
						type="number"
						min="1"
						max="50"
						bind:value={editVisaLimit}
						class="limit-input"
					/>
				</div>

				<div class="limit-input-group">
					<label for="vfs-limit" class="limit-label">
						<span class="font-semibold text-purple-600">VFS Appointments Max Limit</span>
						<span class="text-xs text-muted-foreground">Current active: {editingLimitsOperator.vfsActive}</span>
					</label>
					<input
						id="vfs-limit"
						type="number"
						min="1"
						max="50"
						bind:value={editVfsLimit}
						class="limit-input"
					/>
				</div>

				<div class="limit-input-group">
					<label for="holiday-limit" class="limit-label">
						<span class="font-semibold text-emerald-600">Holiday Packages Max Limit</span>
						<span class="text-xs text-muted-foreground">Current active: {editingLimitsOperator.holidayActive}</span>
					</label>
					<input
						id="holiday-limit"
						type="number"
						min="1"
						max="50"
						bind:value={editHolidayLimit}
						class="limit-input"
					/>
				</div>
			</div>

			<div class="modal-footer">
				<button class="modal-btn modal-btn--secondary" onclick={closeEditLimits} disabled={isSavingLimits}>
					Cancel
				</button>
				<button class="modal-btn modal-btn--primary" onclick={saveLimits} disabled={isSavingLimits}>
					{isSavingLimits ? 'Saving...' : 'Save Limits'}
				</button>
			</div>
		</div>
	</div>
{/if}

<!-- Reassign Modal -->
{#if reassigningItem}
	<div class="modal-backdrop" onclick={closeReassign} role="presentation">
		<div
			class="modal-box"
			onclick={(e) => e.stopPropagation()}
			role="dialog"
			tabindex="-1"
			aria-labelledby="reassign-modal-title"
			aria-modal="true"
		>
			<div class="modal-header">
				<div>
					<h3 id="reassign-modal-title" class="text-lg font-bold">Reassign Application</h3>
					<p class="text-xs text-muted-foreground mt-0.5">
						Move <strong>{reassigningItem.item.entityDocumentNumber || `#${reassigningItem.item.entityId}`}</strong> ({reassigningItem.item.entityType})
						from <strong>{reassigningItem.currentOp.name}</strong>
					</p>
				</div>
				<button class="modal-close" onclick={closeReassign} aria-label="Close modal">×</button>
			</div>

			<div class="modal-body">
				<div class="limit-input-group">
					<label for="target-op" class="limit-label font-semibold">Select Destination Operator</label>
					<select
						id="target-op"
						class="limit-input"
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

				<div class="limit-input-group">
					<label for="reassign-reason" class="limit-label">Reason / Administrative Note (Optional)</label>
					<input
						id="reassign-reason"
						type="text"
						placeholder="e.g. Workload balancing, Operator leave, High priority handover"
						bind:value={reassignReason}
						class="limit-input"
					/>
				</div>
			</div>

			<div class="modal-footer">
				<button class="modal-btn modal-btn--secondary" onclick={closeReassign} disabled={isActionLoading}>
					Cancel
				</button>
				<button
					class="modal-btn modal-btn--primary"
					onclick={confirmReassign}
					disabled={isActionLoading || !reassignTargetUserId}
				>
					{isActionLoading ? 'Reassigning...' : 'Confirm Reassignment'}
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	@import '$lib/theme/queue-styles.css';

	.command-center-page {
		max-width: 1320px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		padding-bottom: 3rem;
	}

	.page-header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1.5rem;
		flex-wrap: wrap;
	}

	.breadcrumb {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.8125rem;
		color: hsl(var(--muted-foreground));
		margin-bottom: 0.375rem;
	}

	.breadcrumb a {
		color: inherit;
		text-decoration: none;
	}

	.breadcrumb a:hover {
		color: hsl(var(--foreground));
	}

	.breadcrumb-separator {
		opacity: 0.5;
	}

	.breadcrumb-current {
		color: hsl(var(--foreground));
		font-weight: 500;
	}

	.title-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		flex-wrap: wrap;
	}

	.page-title {
		font-size: 1.625rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: hsl(var(--foreground));
		margin: 0;
	}

	.role-badge {
		font-size: 0.75rem;
		font-weight: 700;
		padding: 0.2rem 0.6rem;
		border-radius: 9999px;
		background: hsl(215 89% 53% / 0.12);
		color: hsl(215 89% 45%);
		border: 1px solid hsl(215 89% 53% / 0.3);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.page-desc {
		font-size: 0.875rem;
		color: hsl(var(--muted-foreground));
		margin: 0.25rem 0 0;
		max-width: 760px;
	}

	.action-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.55rem 1rem;
		border-radius: 0.625rem;
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;
		border: 1px solid hsl(var(--border));
		background: hsl(var(--card));
		color: hsl(var(--foreground));
		transition: all 0.15s ease;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
	}

	.action-btn:hover:not(:disabled) {
		background: hsl(var(--accent));
	}

	.spinning {
		animation: spin 0.8s linear infinite;
	}

	@keyframes spin {
		from { transform: rotate(0deg); }
		to { transform: rotate(360deg); }
	}

	.toast-banner {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		padding: 0.75rem 1.25rem;
		border-radius: 0.75rem;
		background: hsl(142 76% 36% / 0.12);
		border: 1px solid hsl(142 76% 36% / 0.3);
		color: hsl(142 76% 28%);
		font-size: 0.875rem;
		font-weight: 600;
	}

	.error-banner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.75rem 1.25rem;
		border-radius: 0.75rem;
		background: hsl(0 84% 60% / 0.1);
		border: 1px solid hsl(0 84% 60% / 0.25);
		color: hsl(0 84% 45%);
		font-size: 0.875rem;
	}

	.retry-link {
		font-weight: 600;
		text-decoration: underline;
		cursor: pointer;
		background: none;
		border: none;
		color: inherit;
	}

	/* KPI Strip */
	.kpi-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 1rem;
	}

	.kpi-card {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 1.25rem;
		border-radius: 0.875rem;
		background: #ffffff;
		border: 1px solid hsl(var(--border));
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
	}

	.kpi-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 48px;
		height: 48px;
		border-radius: 0.75rem;
		flex-shrink: 0;
	}

	.kpi-icon--blue {
		background: hsl(215 89% 53% / 0.12);
		color: hsl(215 89% 45%);
	}
	.kpi-icon--amber {
		background: hsl(38 92% 50% / 0.12);
		color: hsl(38 92% 40%);
	}
	.kpi-icon--green {
		background: hsl(142 76% 36% / 0.12);
		color: hsl(142 76% 30%);
	}
	.kpi-icon--purple {
		background: hsl(270 70% 55% / 0.12);
		color: hsl(270 70% 45%);
	}

	.kpi-content {
		display: flex;
		flex-direction: column;
	}

	.kpi-label {
		font-size: 0.8125rem;
		font-weight: 600;
		color: hsl(var(--muted-foreground));
	}

	.kpi-value {
		font-size: 1.5rem;
		font-weight: 800;
		color: hsl(var(--foreground));
		line-height: 1.2;
		margin: 0.125rem 0;
	}

	.kpi-sub {
		font-size: 0.75rem;
		color: hsl(var(--muted-foreground));
	}

	/* Toolbar */
	.toolbar-wrap {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		flex-wrap: wrap;
	}

	.search-box {
		position: relative;
		flex: 1;
		max-width: 400px;
	}

	.search-icon {
		position: absolute;
		left: 0.875rem;
		top: 50%;
		transform: translateY(-50%);
		color: hsl(var(--muted-foreground));
		pointer-events: none;
	}

	.search-input {
		width: 100%;
		padding: 0.55rem 2rem 0.55rem 2.375rem;
		border-radius: 0.625rem;
		border: 1px solid hsl(var(--border));
		background: #ffffff;
		font-size: 0.875rem;
		outline: none;
		color: hsl(var(--foreground));
		transition: border-color 0.15s ease;
	}

	.search-input:focus {
		border-color: hsl(var(--primary));
		box-shadow: 0 0 0 3px hsl(var(--primary) / 0.1);
	}

	.search-clear {
		position: absolute;
		right: 0.625rem;
		top: 50%;
		transform: translateY(-50%);
		background: none;
		border: none;
		font-size: 1.125rem;
		color: hsl(var(--muted-foreground));
		cursor: pointer;
		line-height: 1;
	}

	.toolbar-right {
		display: flex;
		align-items: center;
		gap: 1rem;
		flex-wrap: wrap;
	}

	.toolbar-hint {
		font-size: 0.8125rem;
		color: hsl(var(--muted-foreground));
	}

	.view-mode-group {
		display: inline-flex;
		align-items: center;
		border: 1px solid hsl(var(--border));
		border-radius: 0.5rem;
		overflow: hidden;
		background: hsl(var(--card));
	}

	.view-mode-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.4rem 0.75rem;
		font-size: 0.75rem;
		font-weight: 600;
		background: transparent;
		color: hsl(var(--muted-foreground));
		border: none;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.view-mode-btn:hover {
		color: hsl(var(--foreground));
	}

	.view-mode-btn--active {
		background: hsl(var(--primary) / 0.12);
		color: hsl(var(--primary));
	}

	/* Table Layout */
	.table-wrap {
		background: #ffffff;
		border: 1px solid hsl(var(--border));
		border-radius: 0.875rem;
		overflow: hidden;
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
	}

	.data-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.875rem;
	}

	.data-table thead {
		background: hsl(var(--muted) / 0.35);
	}

	.data-table th {
		padding: 0.75rem 1rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: hsl(var(--muted-foreground));
		border-bottom: 1px solid hsl(var(--border));
		text-transform: uppercase;
		letter-spacing: 0.03em;
		white-space: nowrap;
	}

	.data-table td {
		padding: 0.875rem 1rem;
		border-bottom: 1px solid hsl(var(--border) / 0.5);
		vertical-align: middle;
	}

	.data-table__row {
		transition: background-color 0.12s ease;
	}

	.data-table__row:hover {
		background-color: hsl(var(--muted) / 0.25);
	}

	.data-table__row.row--expanded {
		background-color: hsl(var(--primary) / 0.03);
	}

	.operator-profile-cell {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.avatar-circle-sm {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background: hsl(var(--primary) / 0.12);
		color: hsl(var(--primary));
		display: flex;
		align-items: center;
		justify-content: center;
		font-weight: 700;
		font-size: 0.875rem;
		flex-shrink: 0;
	}

	.status-indicator {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: hsl(142 76% 32%);
	}

	.status-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: hsl(142 76% 36%);
	}

	.status-indicator--inactive {
		color: hsl(var(--muted-foreground));
	}

	.status-indicator--inactive .status-dot {
		background: hsl(var(--muted-foreground));
	}

	/* Capacity Cell */
	.capacity-cell {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 95px;
	}

	.capacity-stat {
		font-size: 0.8125rem;
	}

	.capacity-sep {
		color: hsl(var(--muted-foreground) / 0.6);
		margin: 0 0.15rem;
	}

	.table-progress-track {
		height: 4px;
		background: hsl(var(--muted));
		border-radius: 9999px;
		overflow: hidden;
		width: 100%;
	}

	.table-progress-bar {
		height: 100%;
		border-radius: 9999px;
		transition: width 0.3s ease;
	}

	.table-progress-bar--full {
		background-color: hsl(0 84% 60%) !important;
	}

	.in-flight-badge {
		display: inline-flex;
		padding: 0.2rem 0.65rem;
		border-radius: 9999px;
		font-size: 0.75rem;
		font-weight: 700;
		background: hsl(38 92% 50% / 0.15);
		color: hsl(38 92% 38%);
		border: 1px solid hsl(38 92% 50% / 0.3);
		white-space: nowrap;
	}

	.in-flight-badge--zero {
		background: hsl(var(--muted) / 0.4);
		color: hsl(var(--muted-foreground));
		border-color: hsl(var(--border));
	}

	.completed-today-badge {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.2rem 0.65rem;
		border-radius: 9999px;
		font-size: 0.75rem;
		font-weight: 700;
		background: hsl(142 76% 36% / 0.12);
		color: hsl(142 76% 30%);
		border: 1px solid hsl(142 76% 36% / 0.25);
		white-space: nowrap;
	}

	.table-action-btns {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		justify-content: flex-end;
	}

	.table-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.35rem 0.65rem;
		font-size: 0.75rem;
		font-weight: 600;
		border-radius: 0.5rem;
		border: 1px solid hsl(var(--border));
		background: #ffffff;
		cursor: pointer;
		transition: all 0.15s ease;
		color: hsl(var(--foreground));
	}

	.table-btn--tasks:hover,
	.table-btn--tasks.table-btn--active {
		background: hsl(var(--primary) / 0.1);
		border-color: hsl(var(--primary) / 0.4);
		color: hsl(var(--primary));
	}

	.table-btn--limits:hover {
		background: hsl(var(--muted));
		color: hsl(var(--foreground));
	}

	.chevron-mini {
		transition: transform 0.2s ease;
	}

	.chevron-mini.rotated {
		transform: rotate(180deg);
	}

	/* Accordion Sub-row */
	.accordion-subrow {
		background: hsl(var(--muted) / 0.15);
	}

	.accordion-cell {
		padding: 0 !important;
		border-bottom: 2px solid hsl(var(--border)) !important;
	}

	.tasks-drawer-inner {
		padding: 1.25rem 1.5rem;
		border-top: 1px dashed hsl(var(--border));
	}

	.drawer-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		margin-bottom: 0.875rem;
		flex-wrap: wrap;
	}

	.no-tasks-subrow {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		padding: 0.875rem 1rem;
		border-radius: 0.625rem;
		background: #ffffff;
		border: 1px solid hsl(var(--border));
		font-size: 0.8125rem;
		color: hsl(var(--muted-foreground));
	}

	.subtable-wrap {
		background: #ffffff;
		border: 1px solid hsl(var(--border));
		border-radius: 0.625rem;
		overflow: hidden;
	}

	.subtable {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.8125rem;
	}

	.subtable th {
		padding: 0.5rem 0.875rem;
		text-align: left;
		font-weight: 700;
		color: hsl(var(--muted-foreground));
		background: hsl(var(--muted) / 0.3);
		border-bottom: 1px solid hsl(var(--border));
		font-size: 0.6875rem;
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}

	.subtable td {
		padding: 0.625rem 0.875rem;
		border-bottom: 1px solid hsl(var(--border) / 0.4);
		vertical-align: middle;
	}

	.subtask-link {
		color: hsl(var(--primary));
		text-decoration: none;
	}

	.subtask-link:hover {
		text-decoration: underline;
	}

	.subtable-actions {
		display: inline-flex;
		gap: 0.375rem;
		justify-content: flex-end;
	}

	.mini-btn {
		font-size: 0.6875rem;
		font-weight: 600;
		padding: 0.25rem 0.55rem;
		border-radius: 0.375rem;
		border: 1px solid hsl(var(--border));
		background: #ffffff;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.mini-btn--reassign:hover:not(:disabled) {
		background: hsl(215 89% 53% / 0.1);
		border-color: hsl(215 89% 53%);
		color: hsl(215 89% 45%);
	}

	.mini-btn--release:hover:not(:disabled) {
		background: hsl(0 84% 60% / 0.1);
		border-color: hsl(0 84% 60%);
		color: hsl(0 84% 45%);
	}

	/* Cards View */
	.operators-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
		gap: 1.25rem;
	}

	@media (max-width: 640px) {
		.operators-grid {
			grid-template-columns: 1fr;
		}
	}

	.operator-card {
		background: #ffffff;
		border: 1px solid hsl(var(--border));
		border-radius: 0.875rem;
		padding: 1.25rem;
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
		display: flex;
		flex-direction: column;
		gap: 1.125rem;
		transition: border-color 0.15s ease, box-shadow 0.15s ease;
	}

	.operator-card:hover {
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
	}

	.operator-card--expanded {
		border-color: hsl(var(--primary) / 0.5);
	}

	.card-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 0.75rem;
	}

	.card-user-info {
		display: flex;
		align-items: center;
		gap: 0.875rem;
	}

	.avatar-circle {
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: hsl(var(--primary) / 0.1);
		color: hsl(var(--primary));
		display: flex;
		align-items: center;
		justify-content: center;
		font-weight: 700;
		font-size: 1.125rem;
		flex-shrink: 0;
	}

	.operator-name {
		font-size: 1rem;
		font-weight: 700;
		color: hsl(var(--foreground));
		margin: 0;
	}

	.operator-email {
		font-size: 0.75rem;
		color: hsl(var(--muted-foreground));
		margin-top: 0.125rem;
	}

	.user-type-tag {
		font-size: 0.6875rem;
		font-weight: 600;
		padding: 0.15rem 0.5rem;
		border-radius: 9999px;
		background: hsl(var(--muted));
		color: hsl(var(--muted-foreground));
		text-transform: uppercase;
	}

	.user-type-tag--admin {
		background: hsl(270 70% 55% / 0.12);
		color: hsl(270 70% 45%);
	}

	.card-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.35rem 0.65rem;
		font-size: 0.75rem;
		font-weight: 600;
		border-radius: 0.5rem;
		border: 1px solid hsl(var(--border));
		background: hsl(var(--card));
		color: hsl(var(--foreground));
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.card-btn:hover {
		background: hsl(var(--accent));
		border-color: hsl(var(--primary) / 0.3);
		color: hsl(var(--primary));
	}

	.meters-strip {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.75rem;
		background: hsl(var(--muted) / 0.3);
		padding: 0.875rem;
		border-radius: 0.625rem;
		border: 1px solid hsl(var(--border) / 0.6);
	}

	.meter-col {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.meter-label-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-size: 0.75rem;
	}

	.meter-title {
		font-weight: 700;
	}

	.meter-stat {
		color: hsl(var(--muted-foreground));
	}

	.progress-track {
		height: 6px;
		background: hsl(var(--muted));
		border-radius: 9999px;
		overflow: hidden;
	}

	.progress-bar {
		height: 100%;
		border-radius: 9999px;
		transition: width 0.3s ease;
	}

	.progress-bar--blue { background: hsl(215 89% 53%); }
	.progress-bar--purple { background: hsl(270 70% 55%); }
	.progress-bar--emerald { background: hsl(142 76% 36%); }

	.progress-bar--full {
		background: hsl(0 84% 60%) !important;
	}

	.card-footer-strip {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		border-top: 1px solid hsl(var(--border) / 0.6);
		padding-top: 0.75rem;
	}

	.output-indicator {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.75rem;
		color: hsl(142 76% 30%);
		font-weight: 500;
	}

	.toggle-tasks-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		background: none;
		border: none;
		font-size: 0.8125rem;
		font-weight: 600;
		color: hsl(var(--primary));
		cursor: pointer;
		padding: 0;
	}

	.toggle-tasks-btn:hover {
		text-decoration: underline;
	}

	.chevron-icon {
		transition: transform 0.2s ease;
	}

	.chevron-icon.rotated {
		transform: rotate(180deg);
	}

	.active-tasks-drawer {
		border-top: 1px solid hsl(var(--border));
		padding-top: 0.75rem;
		margin-top: -0.25rem;
	}

	.no-tasks-box {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		padding: 0.75rem;
		border-radius: 0.5rem;
		background: hsl(var(--muted) / 0.4);
		font-size: 0.75rem;
		color: hsl(var(--muted-foreground));
	}

	.tasks-table-wrap {
		overflow-x: auto;
	}

	.tasks-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.75rem;
	}

	.tasks-table th {
		text-align: left;
		padding: 0.375rem 0.5rem;
		font-weight: 600;
		color: hsl(var(--muted-foreground));
		border-bottom: 1px solid hsl(var(--border));
	}

	.tasks-table td {
		padding: 0.5rem;
		border-bottom: 1px solid hsl(var(--border) / 0.5);
		vertical-align: middle;
	}

	.task-ref-link {
		font-family: monospace;
		font-weight: 600;
		color: hsl(var(--primary));
		text-decoration: none;
	}

	.task-ref-link:hover {
		text-decoration: underline;
	}

	.task-action-btns {
		display: inline-flex;
		gap: 0.375rem;
	}

	/* Modals */
	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.45);
		backdrop-filter: blur(2px);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 50;
		padding: 1rem;
	}

	.modal-box {
		background: #ffffff;
		border-radius: 1rem;
		max-width: 480px;
		width: 100%;
		box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
		overflow: hidden;
		animation: modalFadeIn 0.2s ease;
		outline: none;
	}

	@keyframes modalFadeIn {
		from { opacity: 0; transform: scale(0.96); }
		to { opacity: 1; transform: scale(1); }
	}

	.modal-header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		padding: 1.25rem 1.5rem;
		border-bottom: 1px solid hsl(var(--border));
	}

	.modal-close {
		background: none;
		border: none;
		font-size: 1.5rem;
		line-height: 1;
		color: hsl(var(--muted-foreground));
		cursor: pointer;
	}

	.modal-body {
		padding: 1.25rem 1.5rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.limit-input-group {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.limit-label {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-size: 0.8125rem;
	}

	.limit-input {
		width: 100%;
		padding: 0.55rem 0.75rem;
		border-radius: 0.5rem;
		border: 1px solid hsl(var(--border));
		font-size: 0.875rem;
		outline: none;
		color: hsl(var(--foreground));
	}

	.limit-input:focus {
		border-color: hsl(var(--primary));
		box-shadow: 0 0 0 3px hsl(var(--primary) / 0.1);
	}

	.modal-footer {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		padding: 1rem 1.5rem;
		border-top: 1px solid hsl(var(--border));
		background: hsl(var(--muted) / 0.2);
	}

	.modal-btn {
		padding: 0.5rem 1.125rem;
		border-radius: 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;
		border: none;
		transition: all 0.15s ease;
	}

	.modal-btn--secondary {
		background: hsl(var(--card));
		border: 1px solid hsl(var(--border));
		color: hsl(var(--foreground));
	}

	.modal-btn--secondary:hover:not(:disabled) {
		background: hsl(var(--accent));
	}

	.modal-btn--primary {
		background: hsl(var(--primary));
		color: #ffffff;
	}

	.modal-btn--primary:hover:not(:disabled) {
		background: hsl(var(--primary) / 0.9);
	}

	.restricted-banner {
		display: flex;
		align-items: center;
		gap: 1.25rem;
		padding: 2rem;
		background: hsl(0 84% 60% / 0.08);
		border: 1px solid hsl(0 84% 60% / 0.25);
		border-radius: 1rem;
		color: hsl(0 84% 40%);
	}

	.restricted-icon {
		color: hsl(0 84% 50%);
	}

	.return-btn {
		display: inline-block;
		padding: 0.5rem 1rem;
		border-radius: 0.5rem;
		background: hsl(var(--primary));
		color: #ffffff;
		font-size: 0.8125rem;
		font-weight: 600;
		border: none;
		cursor: pointer;
	}

	.empty-state {
		text-align: center;
		padding: 3rem 1.5rem;
		background: #ffffff;
		border: 1px solid hsl(var(--border));
		border-radius: 0.875rem;
	}

	.empty-icon {
		color: hsl(var(--muted-foreground));
		margin-bottom: 0.5rem;
	}

	.loading-wrap {
		background: #ffffff;
		border: 1px solid hsl(var(--border));
		border-radius: 0.875rem;
		overflow: hidden;
	}
</style>
