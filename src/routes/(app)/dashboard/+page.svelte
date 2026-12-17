<script lang="ts">
	import { onMount } from 'svelte';
	import { apiFetch } from '$lib/api/api-client';
	import { NetworkError, DownstreamUnavailableError, TimeoutError } from '$lib/api/problem-details';
	import type { DashboardSummaryResponse, OperatorWorkloadOverviewResponse } from '$lib/types/api';
	import { hasPermission, isOperationalAdmin } from '$lib/stores/auth';
	import { refreshPendingCount, getPendingCounts } from '$lib/features/assignments/stores/assignment-store.svelte';
	import { fetchOperatorsOverview } from '$lib/features/assignments/api/assignments-api';
	import { Button } from '$lib/components/ui/button';
	import { cn } from '$lib/utils';

	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Inbox from '@lucide/svelte/icons/inbox';
	import Clock from '@lucide/svelte/icons/clock';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import FileText from '@lucide/svelte/icons/file-text';
	import Calendar from '@lucide/svelte/icons/calendar';
	import Map from '@lucide/svelte/icons/map';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Users from '@lucide/svelte/icons/users';

	let data = $state<DashboardSummaryResponse | null>(null);
	let teamOverview = $state<OperatorWorkloadOverviewResponse[]>([]);
	let isLoading = $state(true);
	let isRefreshing = $state(false);
	let errorMessage = $state('');
	let lastUpdated = $state<string | null>(null);

	async function loadDashboard(showRefreshing = false) {
		if (showRefreshing) {
			isRefreshing = true;
		} else {
			isLoading = true;
		}
		errorMessage = '';
		try {
			const [dashboardData] = await Promise.all([
				apiFetch<DashboardSummaryResponse>('/api/dashboard/summary'),
				refreshPendingCount().catch(() => null),
				$isOperationalAdmin ? fetchOperatorsOverview().then(res => teamOverview = res).catch(() => null) : Promise.resolve(null)
			]);
			data = dashboardData;
			lastUpdated =
				new Intl.DateTimeFormat('en-US', {
					hour: '2-digit',
					minute: '2-digit',
					second: '2-digit',
					hour12: true,
					timeZone: 'Asia/Bahrain'
				}).format(new Date()) + ' AST';
		} catch (err) {
			if (err instanceof DownstreamUnavailableError || err instanceof TimeoutError) {
				errorMessage = 'The data service is temporarily unavailable. Operational figures may be incomplete.';
			} else if (err instanceof NetworkError) {
				errorMessage = 'Unable to connect. Please check your network connection.';
			} else {
				errorMessage = 'Failed to load dashboard data. Please retry.';
			}
		} finally {
			isLoading = false;
			isRefreshing = false;
		}
	}

	onMount(() => {
		loadDashboard();
		const interval = setInterval(() => {
			if (!isLoading && !isRefreshing) {
				loadDashboard(true);
			}
		}, 30000);
		return () => clearInterval(interval);
	});

	const pendingBreakdown = $derived(getPendingCounts());

	const unassignedVisasCount = $derived(
		pendingBreakdown.hasLoaded
			? pendingBreakdown.visas
			: Math.max(0, (data?.pendingVisasCount ?? 0) - (data?.underReviewVisasCount ?? 0))
	);

	const unassignedVfsCount = $derived(
		pendingBreakdown.hasLoaded
			? pendingBreakdown.vfs
			: Math.max(0, (data?.pendingVfsCount ?? 0) - (data?.processingVfsCount ?? 0))
	);

	const unassignedHolidaysCount = $derived(
		pendingBreakdown.hasLoaded
			? pendingBreakdown.holidays
			: Math.max(0, (data?.pendingHolidaysCount ?? 0) - (data?.processingHolidaysCount ?? 0))
	);

	const totalUnderReview = $derived(
		(data?.underReviewVisasCount ?? 0) +
		(data?.processingVfsCount ?? 0) +
		(data?.processingHolidaysCount ?? 0)
	);

	const heroPendingCount = $derived(
		pendingBreakdown.hasLoaded
			? pendingBreakdown.total
			: (data?.pendingUnassignedCount ?? (unassignedVisasCount + unassignedVfsCount + unassignedHolidaysCount))
	);

	const heroActiveWorkload = $derived(
		data?.myOperationsCount !== undefined && data?.myOperationsCount !== null
			? data.myOperationsCount
			: totalUnderReview
	);

	const completedToday = $derived(data?.completedTodayCount ?? 0);

	const serviceCards = $derived.by(() => {
		const cards = [];

		if (hasPermission('visas')) {
			cards.push({
				title: 'Visa Applications',
				subtitle: 'Entry & Express Visa Services',
				icon: FileText,
				viewAllHref: '/visas',
				viewAllLabel: 'View all visa applications',
				pendingHref: '/pending-applications?service=visa',
				pendingCount: unassignedVisasCount,
				activeCount: data?.underReviewVisasCount ?? 0,
				cardHoverBorder: 'hover:border-sky-500/40',
				iconWrapClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
				viewAllClass: 'text-sky-600 hover:text-sky-500',
				pendingTileHover: 'hover:bg-amber-500/5 hover:border-amber-500/30',
				pendingBadge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20',
				pendingCountHover: 'group-hover:text-amber-600',
				activeTileHover: 'hover:bg-sky-500/5 hover:border-sky-500/30',
				activeBadge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/20',
				activeCountHover: 'group-hover:text-sky-600'
			});
		}

		if (hasPermission('vfs')) {
			cards.push({
				title: 'VFS Appointments',
				subtitle: 'Biometrics & Slot Booking',
				icon: Calendar,
				viewAllHref: '/vfs',
				viewAllLabel: 'View all VFS appointments',
				pendingHref: '/pending-applications?service=vfs',
				pendingCount: unassignedVfsCount,
				activeCount: data?.processingVfsCount ?? 0,
				cardHoverBorder: 'hover:border-amber-500/40',
				iconWrapClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
				viewAllClass: 'text-amber-600 hover:text-amber-500',
				pendingTileHover: 'hover:bg-amber-500/5 hover:border-amber-500/30',
				pendingBadge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20',
				pendingCountHover: 'group-hover:text-amber-600',
				activeTileHover: 'hover:bg-amber-500/5 hover:border-amber-500/30',
				activeBadge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20',
				activeCountHover: 'group-hover:text-amber-600'
			});
		}

		if (hasPermission('holidays')) {
			cards.push({
				title: 'Holiday Packages',
				subtitle: 'Custom Tours & Itineraries',
				icon: Map,
				viewAllHref: '/holidays',
				viewAllLabel: 'View all holiday packages',
				pendingHref: '/pending-applications?service=holiday',
				pendingCount: unassignedHolidaysCount,
				activeCount: data?.processingHolidaysCount ?? 0,
				cardHoverBorder: 'hover:border-emerald-500/40',
				iconWrapClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
				viewAllClass: 'text-emerald-600 hover:text-emerald-500',
				pendingTileHover: 'hover:bg-emerald-500/5 hover:border-emerald-500/30',
				pendingBadge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
				pendingCountHover: 'group-hover:text-emerald-600',
				activeTileHover: 'hover:bg-emerald-500/5 hover:border-emerald-500/30',
				activeBadge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
				activeCountHover: 'group-hover:text-emerald-600'
			});
		}

		return cards;
	});
</script>

<svelte:head>
	<title>Dashboard — Texas Operational Portal</title>
</svelte:head>

<div class="space-y-5 sm:space-y-8 max-w-7xl mx-auto pb-4 sm:pb-12">
	<!-- Page Header matching Accounts Portal -->
	<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-border/60">
		<div class="space-y-1.5">
			<div class="flex items-center justify-between sm:justify-start gap-2.5 flex-wrap">
				<h1 class="text-xl sm:text-3xl font-bold tracking-tight text-foreground">Operations Command Center</h1>
				<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full text-[11px] sm:text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap shrink-0">
					<span class="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-emerald-500 animate-pulse"></span>
					Live Operations
				</span>
			</div>
			<p class="text-xs sm:text-sm text-muted-foreground leading-relaxed">
				Real-time monitoring of application queues, operator claims, and fulfillment throughput.
			</p>
		</div>

		<div class="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto pt-1 sm:pt-0">
			{#if lastUpdated}
				<span class="text-[11px] sm:text-xs text-muted-foreground">Updated {lastUpdated}</span>
			{:else}
				<span class="sm:hidden"></span>
			{/if}
			<Button
				variant="outline"
				class="h-9 px-3.5 sm:px-4 rounded-xl cursor-pointer flex items-center gap-2 text-xs font-semibold shadow-xs shrink-0"
				onclick={() => loadDashboard(true)}
				disabled={isLoading || isRefreshing}
			>
				<RefreshCw class={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')} />
				<span>{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
			</Button>
		</div>
	</div>

	{#if errorMessage && data}
		<div class="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 sm:p-4 flex items-center justify-between gap-3 text-xs sm:text-sm text-amber-700 dark:text-amber-400" role="alert">
			<div class="flex items-center gap-2">
				<CircleAlert class="h-4 w-4 shrink-0" />
				<span>{errorMessage}</span>
			</div>
			<Button variant="ghost" size="sm" class="h-7 text-xs font-semibold text-amber-700 dark:text-amber-300 shrink-0" onclick={() => loadDashboard(true)}>
				Retry
			</Button>
		</div>
	{/if}

	{#if isLoading}
		<!-- Loading Skeletons -->
		<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
			{#each Array(3) as _}
				<div class="h-36 sm:h-48 rounded-2xl bg-card border border-border p-5 sm:p-6 animate-pulse flex flex-col justify-between">
					<div class="h-4 w-32 bg-muted rounded"></div>
					<div class="h-9 w-20 bg-muted rounded"></div>
					<div class="h-4 w-40 bg-muted rounded"></div>
				</div>
			{/each}
		</div>
		<div class="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
			{#each Array(3) as _}
				<div class="h-60 sm:h-72 rounded-2xl bg-card border border-border p-5 sm:p-6 animate-pulse space-y-4">
					<div class="h-6 w-36 bg-muted rounded"></div>
					<div class="grid grid-cols-2 gap-3 sm:gap-4 h-36 sm:h-44">
						<div class="bg-muted/50 rounded-xl"></div>
						<div class="bg-muted/50 rounded-xl"></div>
					</div>
				</div>
			{/each}
		</div>
	{:else if errorMessage && !data}
		<div class="rounded-xl border border-destructive/30 bg-destructive/10 p-6 sm:p-8 text-center space-y-3" role="alert">
			<CircleAlert class="h-10 w-10 text-destructive mx-auto" />
			<h3 class="text-sm font-bold text-foreground">Operational Data Unavailable</h3>
			<p class="text-xs text-muted-foreground max-w-md mx-auto">{errorMessage}</p>
			<Button variant="default" class="mt-2" onclick={() => loadDashboard()}>
				Retry Load
			</Button>
		</div>
	{:else if data}
		<!-- Top 3 KPI Metrics Grid -->
		<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
			<!-- Pending Inbox Queue -->
			<a
				href="/pending-applications"
				class="bg-card border border-border hover:border-amber-500/50 rounded-2xl p-4 sm:p-7 shadow-xs transition-all hover:shadow-md flex flex-col justify-between group relative overflow-hidden sm:min-h-[210px]"
			>
				<div class="flex items-center justify-between gap-2">
					<span class="text-xs font-bold text-muted-foreground uppercase tracking-wider">Pending Inbox</span>
					<div class="p-2 sm:p-2.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl group-hover:scale-105 transition-transform">
						<Inbox class="h-4.5 w-4.5 sm:h-5 sm:w-5" />
					</div>
				</div>
				<div class="my-2.5 sm:my-4">
					<div class="text-3xl sm:text-4xl font-extrabold font-mono tracking-tight text-foreground">{heroPendingCount}</div>
					<p class="text-xs sm:text-sm text-muted-foreground mt-1 sm:mt-1.5">Unassigned applications in queue</p>
				</div>
				<div class="pt-3 sm:pt-4 border-t border-border/50 flex items-center justify-between text-xs sm:text-sm font-semibold text-amber-600 dark:text-amber-400">
					<span>Claim Applications</span>
					<ArrowRight class="h-4 w-4 group-hover:translate-x-1 transition-transform" />
				</div>
			</a>

			<!-- Active Workload -->
			<a
				href={$isOperationalAdmin ? '/operators' : '/active-applications'}
				class="bg-card border border-border hover:border-sky-500/50 rounded-2xl p-4 sm:p-7 shadow-xs transition-all hover:shadow-md flex flex-col justify-between group relative overflow-hidden sm:min-h-[210px]"
			>
				<div class="flex items-center justify-between gap-2">
					<span class="text-xs font-bold text-muted-foreground uppercase tracking-wider">
						{$isOperationalAdmin ? 'Active In-Flight' : 'Active Workload'}
					</span>
					<div class="p-2 sm:p-2.5 bg-sky-500/10 text-sky-600 dark:text-sky-400 rounded-xl group-hover:scale-105 transition-transform">
						<Clock class="h-4.5 w-4.5 sm:h-5 sm:w-5" />
					</div>
				</div>
				<div class="my-2.5 sm:my-4">
					<div class="text-3xl sm:text-4xl font-extrabold font-mono tracking-tight text-foreground">{heroActiveWorkload}</div>
					<p class="text-xs sm:text-sm text-muted-foreground mt-1 sm:mt-1.5">
						{$isOperationalAdmin ? 'Total tasks in-flight company-wide' : 'Applications under review'}
					</p>
				</div>
				<div class="pt-3 sm:pt-4 border-t border-border/50 flex items-center justify-between text-xs sm:text-sm font-semibold text-sky-600 dark:text-sky-400">
					<span>{$isOperationalAdmin ? 'View Operators & Tasks' : 'My Active Tasks'}</span>
					<ArrowRight class="h-4 w-4 group-hover:translate-x-1 transition-transform" />
				</div>
			</a>

			<!-- Completed Today -->
			<a
				href="/completed-applications?filter=today"
				class="bg-card border border-border hover:border-emerald-500/50 rounded-2xl p-4 sm:p-7 shadow-xs transition-all hover:shadow-md flex flex-col justify-between group relative overflow-hidden sm:col-span-2 lg:col-span-1 sm:min-h-[210px]"
			>
				<div class="flex items-center justify-between gap-2">
					<span class="text-xs font-bold text-muted-foreground uppercase tracking-wider">Completed Today</span>
					<div class="p-2 sm:p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl group-hover:scale-105 transition-transform">
						<CircleCheck class="h-4.5 w-4.5 sm:h-5 sm:w-5" />
					</div>
				</div>
				<div class="my-2.5 sm:my-4">
					<div class="text-3xl sm:text-4xl font-extrabold font-mono tracking-tight text-foreground">{completedToday}</div>
					<p class="text-xs sm:text-sm text-muted-foreground mt-1 sm:mt-1.5">
						{$isOperationalAdmin ? 'Operations finished today (all operators)' : 'Operations finished today'}
					</p>
				</div>
				<div class="pt-3 sm:pt-4 border-t border-border/50 flex items-center justify-between text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400">
					<span>View Today's Log</span>
					<ArrowRight class="h-4 w-4 group-hover:translate-x-1 transition-transform" />
				</div>
			</a>
		</div>

		{#if $isOperationalAdmin}
			<!-- Operations Admin: Team Workload Supervisory Card -->
			<div class="bg-card border border-border hover:border-blue-500/40 rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 transition-all">
				<div class="space-y-2.5 flex-1 min-w-0">
					<div class="flex flex-wrap items-center justify-between sm:justify-start gap-2">
						<div class="flex items-center gap-2 min-w-0">
							<div class="p-1.5 sm:p-2 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-lg shrink-0">
								<Users class="h-4.5 w-4.5 sm:h-5 sm:w-5" />
							</div>
							<h2 class="text-sm sm:text-base font-bold text-foreground leading-snug">Operational Team Workload</h2>
						</div>
						<span class="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/20 whitespace-nowrap shrink-0">
							Admin Supervisory
						</span>
					</div>
					<p class="text-xs sm:text-sm text-muted-foreground leading-relaxed">
						{teamOverview.length} operational staff members registered. Monitor active claims vs capacity, adjust limits, or route tasks.
					</p>
					{#if teamOverview.length > 0}
						<div class="grid grid-cols-1 sm:flex sm:flex-wrap gap-2 pt-1">
							{#each teamOverview as op (op.userId)}
								{@const activeCount = op.visaActive + op.vfsActive + op.holidayActive}
								<a
									href="/operators"
									class="flex items-center justify-between sm:justify-start gap-2 px-3 py-2 sm:py-1 rounded-xl sm:rounded-lg bg-muted/45 hover:bg-muted/75 border border-border/80 text-xs font-medium transition-colors"
								>
									<span class="flex items-center gap-2 min-w-0">
										<span class="w-2 h-2 rounded-full shrink-0 {activeCount > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/40'}"></span>
										<span class="font-semibold text-foreground truncate">{op.name}<span class="hidden sm:inline">:</span></span>
									</span>
									<span class="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
										<span class="px-1.5 py-0.5 sm:p-0 rounded bg-background/80 sm:bg-transparent border border-border/60 sm:border-0 text-foreground sm:text-muted-foreground font-semibold sm:font-normal">
											{activeCount} active
										</span>
										<span class="text-emerald-600 dark:text-emerald-400">({op.completedTodayCount} done today)</span>
									</span>
								</a>
							{/each}
						</div>
					{/if}
				</div>

				<div class="flex items-center shrink-0 w-full md:w-auto pt-1 md:pt-0">
					<a
						href="/operators"
						class="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 rounded-xl text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
					>
						<span>Open Command Center</span>
						<ArrowRight class="h-4 w-4" />
					</a>
				</div>
			</div>
		{/if}

		<!-- Service Modules Section Cards -->
		{#if serviceCards.length > 0}
			<div class="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
				{#each serviceCards as card (card.viewAllHref)}
					{@const CardIcon = card.icon}
					<div class={cn('bg-card border border-border rounded-2xl shadow-xs overflow-hidden flex flex-col justify-between transition-all sm:min-h-[260px]', card.cardHoverBorder)}>
						<div class="p-4 sm:p-5 border-b border-border/50 flex items-center justify-between gap-2.5">
							<div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
								<div class={cn('p-2 sm:p-2.5 rounded-xl shrink-0', card.iconWrapClass)}>
									<CardIcon class="h-4.5 w-4.5 sm:h-5 sm:w-5" />
								</div>
								<div class="min-w-0">
									<h2 class="text-sm sm:text-base font-bold text-foreground truncate">{card.title}</h2>
									<p class="text-[11px] sm:text-xs text-muted-foreground truncate">{card.subtitle}</p>
								</div>
							</div>
							<a
								href={card.viewAllHref}
								class={cn('text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1 whitespace-nowrap shrink-0', card.viewAllClass)}
								aria-label={card.viewAllLabel}
							>
								View All
								<ArrowRight class="h-3.5 w-3.5" />
							</a>
						</div>

						<div class="p-4 sm:p-5 grid grid-cols-2 gap-3 sm:gap-4">
							<a
								href={card.pendingHref}
								class={cn('bg-muted/40 border border-border/70 rounded-xl p-3.5 sm:p-5 flex flex-col justify-between transition-all group cursor-pointer min-h-[118px] sm:min-h-[140px]', card.pendingTileHover)}
							>
								<div class="flex items-center justify-between gap-1.5">
									<span class={cn('px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md text-[11px] sm:text-xs font-bold border', card.pendingBadge)}>
										Pending
									</span>
									<span class={cn('font-mono text-2xl sm:text-3xl font-extrabold text-foreground transition-colors', card.pendingCountHover)}>
										{card.pendingCount}
									</span>
								</div>
								<div class="mt-3 sm:mt-4">
									<p class="text-xs sm:text-sm font-semibold text-foreground">Awaiting Claim</p>
									<span class={cn('text-[11px] sm:text-xs text-muted-foreground transition-colors flex items-center gap-1 mt-0.5 sm:mt-1 font-medium', card.pendingCountHover)}>
										Claim queue &rarr;
									</span>
								</div>
							</a>

							<a
								href={card.viewAllHref}
								class={cn('bg-muted/40 border border-border/70 rounded-xl p-3.5 sm:p-5 flex flex-col justify-between transition-all group cursor-pointer min-h-[118px] sm:min-h-[140px]', card.activeTileHover)}
							>
								<div class="flex items-center justify-between gap-1.5">
									<span class={cn('px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md text-[11px] sm:text-xs font-bold border', card.activeBadge)}>
										Workload
									</span>
									<span class={cn('font-mono text-2xl sm:text-3xl font-extrabold text-foreground transition-colors', card.activeCountHover)}>
										{card.activeCount}
									</span>
								</div>
								<div class="mt-3 sm:mt-4">
									<p class="text-xs sm:text-sm font-semibold text-foreground">My Active Tasks</p>
									<span class={cn('text-[11px] sm:text-xs text-muted-foreground transition-colors flex items-center gap-1 mt-0.5 sm:mt-1 font-medium', card.activeCountHover)}>
										Manage tasks &rarr;
									</span>
								</div>
							</a>
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div class="rounded-xl border border-border bg-card p-8 sm:p-10 text-center space-y-2">
				<ShieldCheck class="h-10 w-10 text-muted-foreground mx-auto" />
				<h3 class="text-sm font-bold text-foreground">No Accessible Modules</h3>
				<p class="text-xs text-muted-foreground">Your account does not currently have permissions assigned for any operational modules.</p>
			</div>
		{/if}
	{/if}
</div>
