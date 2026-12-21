<script lang="ts">
	import { onMount } from 'svelte';
	import {
		fetchViewHistoryItemEvents,
		fetchViewHistorySummary,
		fetchViewHistoryTimeline,
		type ViewHistoryQueryParams
	} from '$lib/features/view-history/api/view-history-api';
	import {
		ACTION_FILTER_OPTIONS,
		formatViewHistoryDateTime as formatDateTime,
		getViewHistoryEventMeta
	} from '$lib/features/view-history/event-meta';
	import { isOperationalAdmin } from '$lib/stores/auth';
	import type {
		ViewHistoryDetailEventsResponse,
		ViewHistoryEventItem,
		ViewHistoryMetrics,
		ViewHistorySummaryItem,
		ViewHistoryViewerOption
	} from '$lib/types/api';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import PaginationControls from '$lib/components/PaginationControls.svelte';
	import KpiCard from '$lib/components/KpiCard.svelte';
	import VisitTimelineChart from '$lib/features/view-history/components/VisitTimelineChart.svelte';

	import Eye from '@lucide/svelte/icons/eye';
	import ShieldAlert from '@lucide/svelte/icons/shield-alert';
	import Search from '@lucide/svelte/icons/search';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Clock from '@lucide/svelte/icons/clock';
	import Layers from '@lucide/svelte/icons/layers';
	import Users from '@lucide/svelte/icons/users';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import X from '@lucide/svelte/icons/x';
	import Calendar from '@lucide/svelte/icons/calendar';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import Bell from '@lucide/svelte/icons/bell';

	type ViewTab = 'summary' | 'timeline';
	type DatePreset = 'all' | 'today' | '7d' | '30d';

	const EMPTY_METRICS: ViewHistoryMetrics = {
		totalVisits: 0,
		uniqueApplicationsCount: 0,
		operatorVisitsCount: 0,
		receptionistVisitsCount: 0,
		activeViewersCount: 0
	};

	const SERVICE_ROUTES: Record<string, string> = {
		Visa: '/visas',
		VFS: '/vfs',
		Holiday: '/holidays'
	};

	const SERVICE_BADGES: Record<string, string> = {
		Visa: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
		VFS: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/25',
		Holiday: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
	};

	const ROLE_META: Record<string, { label: string; badgeClass: string }> = {
		Operations: {
			label: 'Operator',
			badgeClass: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25'
		},
		Receptionist: {
			label: 'Receptionist',
			badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
		},
		Admin: {
			label: 'Admin',
			badgeClass: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25'
		}
	};

	let activeTab = $state<ViewTab>('summary');
	let summaryItems = $state<ViewHistorySummaryItem[]>([]);
	let timelineItems = $state<ViewHistoryEventItem[]>([]);
	let totalCount = $state(0);
	let metrics = $state<ViewHistoryMetrics>({ ...EMPTY_METRICS });
	let viewers = $state<ViewHistoryViewerOption[]>([]);

	// Filters & paging
	let search = $state('');
	let serviceType = $state('');
	let role = $state('');
	let viewerUserId = $state('');
	let eventType = $state('');
	let fromDate = $state('');
	let toDate = $state('');
	let datePreset = $state<DatePreset>('all');
	let sort = $state('lastVisitedDesc');
	let page = $state(1);
	let pageSize = $state(20);

	let isLoading = $state(true);
	let errorMessage = $state('');

	// Detail timestamps modal
	let showEventsModal = $state(false);
	let eventsDetail = $state<ViewHistoryDetailEventsResponse | null>(null);
	let isLoadingEvents = $state(false);
	let eventsError = $state('');

	function getServiceHref(type: string, entityId: number): string {
		const base = SERVICE_ROUTES[type] ?? '/visas';
		return `${base}/${entityId}`;
	}

	function getServiceBadgeClass(type: string): string {
		return SERVICE_BADGES[type] ?? 'bg-muted text-foreground border-border';
	}

	function getRoleMeta(viewerRole: string) {
		return (
			ROLE_META[viewerRole] ?? {
				label: viewerRole,
				badgeClass: 'bg-muted text-foreground border-border'
			}
		);
	}

	function getBahrainDateIso(offsetDays = 0): string {
		const now = new Date();
		const shifted = new Date(now.getTime() + 3 * 60 * 60 * 1000 + offsetDays * 86400000);
		return shifted.toISOString().slice(0, 10);
	}

	function applyDatePreset(preset: DatePreset) {
		datePreset = preset;
		if (preset === 'all') {
			fromDate = '';
			toDate = '';
		} else if (preset === 'today') {
			const today = getBahrainDateIso(0);
			fromDate = today;
			toDate = today;
		} else if (preset === '7d') {
			fromDate = getBahrainDateIso(-6);
			toDate = getBahrainDateIso(0);
		} else {
			fromDate = getBahrainDateIso(-29);
			toDate = getBahrainDateIso(0);
		}
		page = 1;
		void loadData();
	}

	function buildQueryParams(): ViewHistoryQueryParams {
		return {
			serviceType: serviceType || undefined,
			role: role || undefined,
			viewerUserId: viewerUserId || undefined,
			eventType: activeTab === 'timeline' ? eventType || undefined : undefined,
			search: search.trim() || undefined,
			fromDate: fromDate || undefined,
			toDate: toDate || undefined,
			sort: activeTab === 'summary' ? sort : 'lastVisitedDesc',
			page,
			pageSize
		};
	}

	async function loadData() {
		if (!$isOperationalAdmin) {
			isLoading = false;
			return;
		}

		isLoading = true;
		errorMessage = '';
		try {
			const params = buildQueryParams();
			if (activeTab === 'summary') {
				const res = await fetchViewHistorySummary(params);
				summaryItems = res.items;
				totalCount = res.totalCount;
				metrics = res.metrics;
				viewers = res.viewers;
			} else {
				const res = await fetchViewHistoryTimeline(params);
				timelineItems = res.items;
				totalCount = res.totalCount;
				metrics = res.metrics;
				viewers = res.viewers;
			}
		} catch (err: any) {
			errorMessage = err?.message || 'Unable to load application view history.';
		} finally {
			isLoading = false;
		}
	}

	function handleFilterChange() {
		page = 1;
		void loadData();
	}

	function resetFilters() {
		search = '';
		serviceType = '';
		role = '';
		viewerUserId = '';
		eventType = '';
		fromDate = '';
		toDate = '';
		datePreset = 'all';
		sort = 'lastVisitedDesc';
		page = 1;
		void loadData();
	}

	function switchTab(nextTab: ViewTab) {
		if (activeTab === nextTab) return;
		activeTab = nextTab;
		page = 1;
		void loadData();
	}

	async function openTimestampsModal(summaryId: number) {
		showEventsModal = true;
		isLoadingEvents = true;
		eventsError = '';
		eventsDetail = null;
		try {
			eventsDetail = await fetchViewHistoryItemEvents(summaryId);
		} catch (err: any) {
			eventsError = err?.message || 'Failed to load visit timestamps.';
		} finally {
			isLoadingEvents = false;
		}
	}

	function closeTimestampsModal() {
		showEventsModal = false;
		eventsDetail = null;
		eventsError = '';
	}

	const filteredViewers = $derived(
		role ? viewers.filter((v) => v.role.toLowerCase() === role.toLowerCase()) : viewers
	);

	const hasActiveFilters = $derived(
		Boolean(search.trim() || serviceType || role || viewerUserId || eventType || fromDate || toDate)
	);

	onMount(() => {
		void loadData();
	});
</script>

<svelte:head>
	<title>View History | Texas Operations</title>
</svelte:head>

{#if !$isOperationalAdmin}
	<div class="rounded-xl border border-rose-500/30 bg-rose-500/10 p-8 text-center">
		<div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300">
			<ShieldAlert class="h-6 w-6" />
		</div>
		<h2 class="text-lg font-semibold text-foreground">Operations Admin Access Required</h2>
		<p class="mt-1 text-xs text-muted-foreground">
			Application view history and staff inspection logs are restricted to Operations Admin users.
		</p>
	</div>
{:else}
	<div class="space-y-6">
		<!-- Header -->
		<div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-5">
			<div>
				<h1 class="text-2xl font-bold tracking-tight text-foreground">Application View History</h1>
			</div>

			<button
				type="button"
				onclick={() => void loadData()}
				disabled={isLoading}
				class="inline-flex shrink-0 items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-border bg-card hover:bg-muted text-foreground transition-colors cursor-pointer disabled:opacity-50"
			>
				<RefreshCw class="w-4 h-4 {isLoading ? 'animate-spin' : ''}" />
				<span>Refresh</span>
			</button>
		</div>

		<!-- KPI Summary Cards -->
		<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
			<KpiCard
				variant="light"
				tone="indigo"
				title="Total Visits"
				subtitle="{metrics.activeViewersCount} active {metrics.activeViewersCount === 1 ? 'staff member' : 'staff'}"
				value={metrics.totalVisits}
			>
				{#snippet icon()}
					<Eye class="w-5 h-5" />
				{/snippet}
			</KpiCard>

			<KpiCard
				variant="light"
				tone="amber"
				title="Bookings Viewed"
				subtitle="Unique applications"
				value={metrics.uniqueApplicationsCount}
			>
				{#snippet icon()}
					<Layers class="w-5 h-5" />
				{/snippet}
			</KpiCard>

			<KpiCard
				variant="light"
				tone="sky"
				title="Operator Visits"
				subtitle="Operations team"
				value={metrics.operatorVisitsCount}
			>
				{#snippet icon()}
					<Users class="w-5 h-5" />
				{/snippet}
			</KpiCard>

			<KpiCard
				variant="light"
				tone="violet"
				title="Reception Visits"
				subtitle="Reception desk"
				value={metrics.receptionistVisitsCount}
			>
				{#snippet icon()}
					<Bell class="w-5 h-5" />
				{/snippet}
			</KpiCard>
		</div>

		<!-- View Mode Toggle & Filters -->
		<div class="bg-card border border-border rounded-xl p-4 shadow-xs space-y-4">
			<div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-border pb-4">
				<div class="w-full sm:w-auto flex sm:inline-flex rounded-lg bg-muted p-1">
					<button
						type="button"
						onclick={() => switchTab('summary')}
						class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer {activeTab === 'summary'
							? 'bg-card text-foreground shadow-xs'
							: 'text-muted-foreground hover:text-foreground'}"
					>
						<Layers class="w-3.5 h-3.5 shrink-0" />
						<span>By Application &amp; Staff</span>
					</button>
					<button
						type="button"
						onclick={() => switchTab('timeline')}
						class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer {activeTab === 'timeline'
							? 'bg-card text-foreground shadow-xs'
							: 'text-muted-foreground hover:text-foreground'}"
					>
						<ListOrdered class="w-3.5 h-3.5 shrink-0" />
						<span>Chronological Log</span>
					</button>
				</div>

				<div class="flex flex-wrap items-center gap-1.5 lg:justify-end">
					{#each [
						{ id: 'all', label: 'All Time' },
						{ id: 'today', label: 'Today' },
						{ id: '7d', label: 'Last 7 Days' },
						{ id: '30d', label: 'Last 30 Days' }
					] as preset (preset.id)}
						<button
							type="button"
							onclick={() => applyDatePreset(preset.id as DatePreset)}
							class="rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer {datePreset === preset.id
								? 'border-rose-500/30 bg-rose-500/15 text-rose-700 dark:text-rose-300'
								: 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'}"
						>
							{preset.label}
						</button>
					{/each}
				</div>
			</div>

			<form
				onsubmit={(e) => {
					e.preventDefault();
					handleFilterChange();
				}}
				class="space-y-3"
			>
				<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
					<div
						class="sm:col-span-2 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 focus-within:ring-2 focus-within:ring-primary/20 {activeTab === 'summary'
							? 'lg:col-span-4'
							: 'lg:col-span-6'}"
					>
						<Search class="w-4 h-4 shrink-0 text-muted-foreground" />
						<input
							type="text"
							bind:value={search}
							placeholder="Search ref #, passport no, customer, or staff..."
							class="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none"
						/>
					</div>

					<select
						bind:value={serviceType}
						onchange={handleFilterChange}
						aria-label="Filter by service"
						class="lg:col-span-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/20"
					>
						<option value="">All Services</option>
						<option value="Visa">Visa</option>
						<option value="VFS">VFS Appointment</option>
						<option value="Holiday">Holiday Package</option>
					</select>

					<select
						bind:value={role}
						onchange={() => {
							if (viewerUserId && !filteredViewers.some((v) => String(v.userId) === viewerUserId)) {
								viewerUserId = '';
							}
							handleFilterChange();
						}}
						aria-label="Filter by role"
						class="lg:col-span-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/20"
					>
						<option value="">All Roles</option>
						<option value="Operations">Operator</option>
						<option value="Receptionist">Receptionist</option>
						<option value="Admin">Admin</option>
					</select>

					<select
						bind:value={viewerUserId}
						onchange={handleFilterChange}
						aria-label="Filter by staff member"
						class="lg:col-span-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/20"
					>
						<option value="">All Staff Members</option>
						{#each filteredViewers as v (v.userId)}
							<option value={String(v.userId)}>{v.name} ({getRoleMeta(v.role).label})</option>
						{/each}
					</select>

					{#if activeTab === 'summary'}
						<select
							bind:value={sort}
							onchange={handleFilterChange}
							aria-label="Sort results"
							class="lg:col-span-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/20"
						>
							<option value="lastVisitedDesc">Latest Viewed First</option>
							<option value="mostVisited">Most Visited First</option>
							<option value="firstVisitedDesc">First Viewed First</option>
						</select>
					{:else}
						<select
							bind:value={eventType}
							onchange={handleFilterChange}
							aria-label="Filter by action"
							class="lg:col-span-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/20"
						>
							<option value="">All Actions</option>
							{#each ACTION_FILTER_OPTIONS as opt (opt.value)}
								<option value={opt.value}>{opt.label}</option>
							{/each}
						</select>
					{/if}
				</div>

				<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border/60">
					<div class="flex flex-col sm:flex-row sm:items-center gap-2">
						<div class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground shrink-0">
							<Calendar class="w-3.5 h-3.5" />
							<span>Date Range:</span>
						</div>

						<div class="grid grid-cols-[1fr_auto_1fr] sm:flex items-center gap-2">
							<input
								type="date"
								bind:value={fromDate}
								onchange={() => {
									datePreset = 'all';
									handleFilterChange();
								}}
								aria-label="From date"
								class="w-full sm:w-auto rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/20"
							/>
							<span class="text-xs text-muted-foreground text-center">to</span>
							<input
								type="date"
								bind:value={toDate}
								onchange={() => {
									datePreset = 'all';
									handleFilterChange();
								}}
								aria-label="To date"
								class="w-full sm:w-auto rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/20"
							/>
						</div>
					</div>

					<div class="flex items-center gap-2 sm:justify-end">
						{#if hasActiveFilters}
							<button
								type="button"
								onclick={resetFilters}
								class="inline-flex items-center justify-center gap-1 rounded-lg border border-border bg-muted/50 hover:bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors cursor-pointer"
							>
								<X class="w-3.5 h-3.5" />
								<span>Reset</span>
							</button>
						{/if}
						<button
							type="submit"
							class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 px-4 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
						>
							<Search class="w-3.5 h-3.5" />
							<span>Apply Filters</span>
						</button>
					</div>
				</div>
			</form>
		</div>

		{#if errorMessage}
			<div class="p-4 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium" role="alert">
				{errorMessage}
			</div>
		{/if}

		<!-- Results Section -->
		<div class="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
			{#if isLoading}
				<div class="flex flex-col items-center justify-center px-6 py-14 text-muted-foreground">
					<RefreshCw class="mb-2 h-6 w-6 animate-spin text-rose-700 dark:text-rose-400" />
					<p class="text-xs font-medium">Loading view history...</p>
				</div>
			{:else if activeTab === 'summary'}
				{#if summaryItems.length === 0}
					<div class="px-6 py-14 text-center space-y-1.5">
						<Eye class="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
						<p class="text-sm font-semibold text-foreground">No application visits recorded yet</p>
						<p class="text-xs text-muted-foreground max-w-md mx-auto">
							Visits appear here whenever an Operator or Receptionist opens a Visa, VFS, or Holiday application.
						</p>
					</div>
				{:else}
					<!-- Desktop Table -->
					<div class="hidden overflow-x-auto md:block">
						<table class="w-full text-left border-collapse text-xs">
							<thead>
								<tr class="border-b border-border bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
									<th class="py-3 px-4 font-bold">Application</th>
									<th class="py-3 px-4 font-bold">Service</th>
									<th class="py-3 px-4 font-bold">Staff Member</th>
									<th class="py-3 px-4 font-bold">Latest Status</th>
									<th class="py-3 px-4 font-bold">First Viewed</th>
									<th class="py-3 px-4 font-bold">Last Viewed</th>
									<th class="py-3 px-4 font-bold text-center">Visits</th>
									<th class="py-3 px-4 font-bold text-right">Actions</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-border">
								{#each summaryItems as row (row.summaryId)}
									{@const roleMeta = getRoleMeta(row.viewerRole)}
									<tr class="hover:bg-muted/25 transition-colors">
										<td class="py-3.5 px-4">
											<a
												href={getServiceHref(row.serviceType, row.entityId)}
												class="inline-flex items-center gap-1 font-mono font-bold text-primary hover:underline whitespace-nowrap"
											>
												{row.documentNumber || `#${row.entityId}`}
												<ExternalLink class="w-3 h-3 opacity-70" />
											</a>
											{#if row.passportNumber}
												<div class="mt-0.5 text-[11px] font-mono text-foreground/80">
													Passport: {row.passportNumber}
												</div>
											{/if}
											{#if row.customerName}
												<div class="mt-0.5 text-[11px] text-muted-foreground">{row.customerName}</div>
											{/if}
										</td>
										<td class="py-3.5 px-4 whitespace-nowrap">
											<span class="inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold {getServiceBadgeClass(row.serviceType)}">
												{row.serviceType}
											</span>
										</td>
										<td class="py-3.5 px-4">
											<div class="font-semibold text-foreground">{row.viewerName}</div>
											<span class="mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold {roleMeta.badgeClass}">
												{roleMeta.label}
											</span>
										</td>
										<td class="py-3.5 px-4 whitespace-nowrap">
											{#if row.lastProcessingStatus}
												<StatusBadge status={row.lastProcessingStatus} />
											{:else}
												<span class="text-xs text-muted-foreground">—</span>
											{/if}
										</td>
										<td class="py-3.5 px-4 whitespace-nowrap text-muted-foreground">
											{formatDateTime(row.firstViewedAtUtc)}
										</td>
										<td class="py-3.5 px-4 whitespace-nowrap font-medium text-foreground">
											{formatDateTime(row.lastViewedAtUtc)}
										</td>
										<td class="py-3.5 px-4 text-center whitespace-nowrap">
											<div class="inline-flex flex-col items-center gap-1">
												<span class="inline-flex min-w-[2rem] items-center justify-center rounded-full bg-foreground px-2.5 py-0.5 text-[11px] font-bold text-background">
													{row.visitCount}
												</span>
												{#if (row.portalCheckCount ?? 0) > 0}
													<span class="inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300" title={row.lastPortalCheckedAtUtc ? `Last portal check: ${formatDateTime(row.lastPortalCheckedAtUtc)}` : undefined}>
														{row.portalCheckCount} {row.portalCheckCount === 1 ? 'check' : 'checks'}
													</span>
												{/if}
											</div>
										</td>
										<td class="py-3.5 px-4 text-right whitespace-nowrap">
											<button
												type="button"
												onclick={() => void openTimestampsModal(row.summaryId)}
												class="inline-flex items-center gap-1 rounded-lg border border-border bg-card hover:bg-muted px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors cursor-pointer"
											>
												<Clock class="w-3.5 h-3.5" />
												<span>Timestamps</span>
											</button>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>

					<!-- Mobile Cards -->
					<div class="divide-y divide-border md:hidden">
						{#each summaryItems as row (row.summaryId)}
							{@const roleMeta = getRoleMeta(row.viewerRole)}
							<div class="space-y-3 p-4">
								<div class="flex items-start justify-between gap-2">
									<div class="min-w-0">
										<div class="flex flex-wrap items-center gap-1.5">
											<span class="inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold {getServiceBadgeClass(row.serviceType)}">
												{row.serviceType}
											</span>
											<a
												href={getServiceHref(row.serviceType, row.entityId)}
												class="inline-flex items-center gap-1 font-mono text-sm font-bold text-primary hover:underline"
											>
												{row.documentNumber || `#${row.entityId}`}
												<ExternalLink class="w-3 h-3" />
											</a>
										</div>
										{#if row.passportNumber}
											<p class="mt-0.5 truncate font-mono text-[11px] text-foreground/80">
												Passport: {row.passportNumber}
											</p>
										{/if}
										{#if row.customerName}
											<p class="mt-0.5 truncate text-xs text-muted-foreground">{row.customerName}</p>
										{/if}
									</div>
									<div class="flex items-center gap-1.5 shrink-0">
										{#if (row.portalCheckCount ?? 0) > 0}
											<span class="inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
												{row.portalCheckCount} {row.portalCheckCount === 1 ? 'check' : 'checks'}
											</span>
										{/if}
										<span class="inline-flex items-center rounded-full bg-foreground px-2.5 py-0.5 text-[11px] font-bold text-background">
											{row.visitCount} {row.visitCount === 1 ? 'visit' : 'visits'}
										</span>
									</div>
								</div>

								<div class="flex flex-wrap items-center justify-between gap-2 text-xs">
									<div class="flex items-center gap-1.5">
										<span class="font-semibold text-foreground">{row.viewerName}</span>
										<span class="inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold {roleMeta.badgeClass}">
											{roleMeta.label}
										</span>
									</div>
									{#if row.lastProcessingStatus}
										<StatusBadge status={row.lastProcessingStatus} />
									{/if}
								</div>

								<div class="grid grid-cols-2 gap-2 rounded-lg bg-muted/50 border border-border/60 p-2.5 text-[11px]">
									<div>
										<span class="block text-muted-foreground">First Viewed</span>
										<span class="font-medium text-foreground">{formatDateTime(row.firstViewedAtUtc)}</span>
									</div>
									<div>
										<span class="block text-muted-foreground">Last Viewed</span>
										<span class="font-semibold text-foreground">{formatDateTime(row.lastViewedAtUtc)}</span>
									</div>
								</div>

								<div class="flex justify-end">
									<button
										type="button"
										onclick={() => void openTimestampsModal(row.summaryId)}
										class="inline-flex items-center gap-1 rounded-lg border border-border bg-card hover:bg-muted px-3 py-1.5 text-xs font-medium text-foreground cursor-pointer"
									>
										<Clock class="w-3.5 h-3.5" />
										<span>View All Timestamps</span>
									</button>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			{:else}
				{#if timelineItems.length === 0}
					<div class="px-6 py-14 text-center space-y-1.5">
						<Clock class="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
						<p class="text-sm font-semibold text-foreground">No individual visit events match the selected filters</p>
						<p class="text-xs text-muted-foreground max-w-md mx-auto">
							Try adjusting the date range, service type, or staff filter above.
						</p>
					</div>
				{:else}
					<!-- Chronological Desktop Table -->
					<div class="hidden overflow-x-auto md:block">
						<table class="w-full text-left border-collapse text-xs">
							<thead>
								<tr class="border-b border-border bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
									<th class="py-3 px-4 font-bold">Date &amp; Time (Bahrain)</th>
									<th class="py-3 px-4 font-bold">Application</th>
									<th class="py-3 px-4 font-bold">Service</th>
									<th class="py-3 px-4 font-bold">Staff Member</th>
									<th class="py-3 px-4 font-bold">Action</th>
									<th class="py-3 px-4 font-bold">Status at Visit</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-border">
								{#each timelineItems as ev (ev.id)}
									{@const roleMeta = getRoleMeta(ev.viewerRole)}
									{@const eventMeta = getViewHistoryEventMeta(ev.eventType)}
									<tr class="hover:bg-muted/25 transition-colors">
										<td class="py-3.5 px-4 font-semibold whitespace-nowrap text-foreground">
											{formatDateTime(ev.viewedAtUtc)}
										</td>
										<td class="py-3.5 px-4">
											<a
												href={getServiceHref(ev.serviceType, ev.entityId)}
												class="inline-flex items-center gap-1 font-mono font-bold text-primary hover:underline whitespace-nowrap"
											>
												{ev.documentNumber || `#${ev.entityId}`}
												<ExternalLink class="w-3 h-3 opacity-70" />
											</a>
											{#if ev.passportNumber}
												<div class="mt-0.5 text-[11px] font-mono text-foreground/80">
													Passport: {ev.passportNumber}
												</div>
											{/if}
											{#if ev.customerName}
												<div class="mt-0.5 text-[11px] text-muted-foreground">{ev.customerName}</div>
											{/if}
										</td>
										<td class="py-3.5 px-4 whitespace-nowrap">
											<span class="inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold {getServiceBadgeClass(ev.serviceType)}">
												{ev.serviceType}
											</span>
										</td>
										<td class="py-3.5 px-4 whitespace-nowrap">
											<span class="font-semibold text-foreground">{ev.viewerName}</span>
											<span class="ml-2 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold {roleMeta.badgeClass}">
												{roleMeta.label}
											</span>
										</td>
										<td class="py-3.5 px-4 whitespace-nowrap">
											<span class="inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold {eventMeta.badgeClass}">
												{eventMeta.label}
											</span>
										</td>
										<td class="py-3.5 px-4 whitespace-nowrap">
											{#if ev.processingStatusAtView}
												<StatusBadge status={ev.processingStatusAtView} />
											{:else}
												<span class="text-xs text-muted-foreground">—</span>
											{/if}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>

					<!-- Chronological Mobile Cards -->
					<div class="divide-y divide-border md:hidden">
						{#each timelineItems as ev (ev.id)}
							{@const roleMeta = getRoleMeta(ev.viewerRole)}
							{@const eventMeta = getViewHistoryEventMeta(ev.eventType)}
							<div class="space-y-2 p-4">
								<div class="flex items-center justify-between gap-2 text-xs">
									<span class="font-semibold text-foreground">{formatDateTime(ev.viewedAtUtc)}</span>
									<span class="inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold {getServiceBadgeClass(ev.serviceType)}">
										{ev.serviceType}
									</span>
								</div>
								<div class="flex items-center justify-between gap-2">
									<div class="min-w-0">
										<a
											href={getServiceHref(ev.serviceType, ev.entityId)}
											class="inline-flex items-center gap-1 font-mono text-sm font-bold text-primary hover:underline"
										>
											{ev.documentNumber || `#${ev.entityId}`}
											<ExternalLink class="w-3 h-3" />
										</a>
										{#if ev.passportNumber}
											<p class="mt-0.5 truncate font-mono text-[11px] text-foreground/80">
												Passport: {ev.passportNumber}
											</p>
										{/if}
										{#if ev.customerName}
											<p class="truncate text-xs text-muted-foreground">{ev.customerName}</p>
										{/if}
									</div>
									{#if ev.processingStatusAtView}
										<StatusBadge status={ev.processingStatusAtView} />
									{/if}
								</div>
								<div class="flex items-center justify-between gap-2 text-xs">
									<div class="flex items-center gap-1.5">
										<span class="font-medium text-foreground">{ev.viewerName}</span>
										<span class="inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold {roleMeta.badgeClass}">
											{roleMeta.label}
										</span>
									</div>
									<span class="inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold {eventMeta.badgeClass}">
										{eventMeta.label}
									</span>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			{/if}

			{#if !isLoading && totalCount > 0}
				<div class="border-t border-border px-4 py-3">
					<PaginationControls
						currentPage={page}
						{pageSize}
						totalItems={totalCount}
						itemLabel={activeTab === 'summary' ? 'records' : 'events'}
						pageSizeOptions={[10, 20, 50]}
						onPageChange={(nextPage) => {
							page = nextPage;
							void loadData();
						}}
						onPageSizeChange={(nextSize) => {
							pageSize = nextSize;
							page = 1;
							void loadData();
						}}
					/>
				</div>
			{/if}
		</div>
	</div>

	<!-- Visit Timestamps Modal -->
	{#if showEventsModal}
		<div
			class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
			role="dialog"
			aria-modal="true"
		>
			<div class="max-h-[88vh] w-full max-w-2xl overflow-hidden rounded-xl border border-border bg-card shadow-xl">
				<div class="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
					<div>
						<h3 class="text-base font-bold text-foreground">Visit Timestamps</h3>
						{#if eventsDetail}
							<p class="mt-0.5 text-xs text-muted-foreground">
								{eventsDetail.summary.documentNumber || `${eventsDetail.summary.serviceType} #${eventsDetail.summary.entityId}`}
								{#if eventsDetail.summary.passportNumber}
									· Passport: <span class="font-mono font-medium text-foreground">{eventsDetail.summary.passportNumber}</span>
								{/if}
								· Viewed by <span class="font-semibold text-foreground">{eventsDetail.summary.viewerName}</span>
								({eventsDetail.summary.visitCount} total)
							</p>
						{/if}
					</div>
					<button
						type="button"
						onclick={closeTimestampsModal}
						aria-label="Close modal"
						class="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
					>
						<X class="w-5 h-5" />
					</button>
				</div>

				<div class="max-h-[68vh] overflow-y-auto p-5">
					{#if isLoadingEvents}
						<div class="flex items-center justify-center py-10 text-xs text-muted-foreground">
							<RefreshCw class="mr-2 h-4 w-4 animate-spin text-rose-700 dark:text-rose-400" />
							Loading visit log...
						</div>
					{:else if eventsError}
						<div class="rounded-lg border border-destructive/25 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
							{eventsError}
						</div>
					{:else if eventsDetail}
						<div class="mb-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 rounded-lg bg-muted/50 border border-border/60 p-3 text-xs">
							<div>
								<span class="block text-muted-foreground">First Viewed</span>
								<span class="font-semibold text-foreground">{formatDateTime(eventsDetail.summary.firstViewedAtUtc)}</span>
							</div>
							<div>
								<span class="block text-muted-foreground">Last Viewed</span>
								<span class="font-semibold text-foreground">{formatDateTime(eventsDetail.summary.lastViewedAtUtc)}</span>
							</div>
							<div class="col-span-2 sm:col-span-1">
								<span class="block text-muted-foreground">Govt Portal Checks</span>
								<span class="font-semibold text-foreground">{eventsDetail.summary.portalCheckCount ?? 0}</span>
								{#if eventsDetail.summary.lastPortalCheckedAtUtc}
									<span class="block text-[11px] text-muted-foreground">Last: {formatDateTime(eventsDetail.summary.lastPortalCheckedAtUtc)}</span>
								{:else}
									<span class="block text-[11px] text-muted-foreground">None logged yet</span>
								{/if}
							</div>
						</div>

						<VisitTimelineChart events={eventsDetail.events} />
					{/if}
				</div>

				<div class="flex items-center justify-end gap-2 border-t border-border bg-muted/30 px-5 py-3">
					{#if eventsDetail}
						<a
							href={getServiceHref(eventsDetail.summary.serviceType, eventsDetail.summary.entityId)}
							class="inline-flex items-center gap-1 rounded-lg border border-border bg-card hover:bg-muted px-3 py-1.5 text-xs font-semibold text-primary"
						>
							<span>Open Application</span>
							<ExternalLink class="w-3.5 h-3.5" />
						</a>
					{/if}
					<button
						type="button"
						onclick={closeTimestampsModal}
						class="rounded-lg bg-foreground px-3.5 py-1.5 text-xs font-semibold text-background hover:opacity-90 cursor-pointer"
					>
						Close
					</button>
				</div>
			</div>
		</div>
	{/if}
{/if}
