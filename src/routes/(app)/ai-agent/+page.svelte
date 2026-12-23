<script lang="ts">
	import { onMount } from 'svelte';
	import { isOperationalAdmin } from '$lib/stores/auth';
	import {
		getVisaAgentActions,
		getVisaAgentHealth,
		getVisaAgentRuns,
		getVisaAgentStatistics,
		testVisaAgentConnection,
		type VisaAgentActionItem,
		type VisaAgentHealthResponse,
		type VisaAgentRunItem,
		type VisaAgentStatisticsResponse,
		type VisaAgentTestConnectionResponse
	} from '$lib/features/visa-agent/api/visa-agent-api';
	import KpiCard from '$lib/components/KpiCard.svelte';
	import PaginationControls from '$lib/components/PaginationControls.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/components/ui/card';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as Alert from '$lib/components/ui/alert';

	import Bot from '@lucide/svelte/icons/bot';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import PlugZap from '@lucide/svelte/icons/plug-zap';
	import ShieldAlert from '@lucide/svelte/icons/shield-alert';
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import AlertCircle from '@lucide/svelte/icons/alert-circle';
	import Cpu from '@lucide/svelte/icons/cpu';
	import Activity from '@lucide/svelte/icons/activity';
	import Clock from '@lucide/svelte/icons/clock';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Loader2 from '@lucide/svelte/icons/loader-2';

	type ActiveTab = 'runs' | 'actions';

	let activeTab = $state<ActiveTab>('runs');
	let loading = $state(true);
	let testingConnection = $state(false);
	let errorMsg = $state('');

	let health = $state<VisaAgentHealthResponse | null>(null);
	let stats = $state<VisaAgentStatisticsResponse | null>(null);
	let testResult = $state<VisaAgentTestConnectionResponse | null>(null);

	let runs = $state<VisaAgentRunItem[]>([]);
	let runsTotal = $state(0);
	let runsPage = $state(1);
	let runsPageSize = $state(15);
	let runsStatusFilter = $state('');

	let actions = $state<VisaAgentActionItem[]>([]);
	let actionsTotal = $state(0);
	let actionsPage = $state(1);
	let actionsPageSize = $state(15);
	let actionsStatusFilter = $state('Pending');

	function formatUtc(dt?: string | null): string {
		if (!dt) return 'Never';
		try {
			const parsed = new Date(dt);
			if (Number.isNaN(parsed.getTime())) return dt;
			return new Intl.DateTimeFormat('en-GB', {
				timeZone: 'Asia/Bahrain',
				dateStyle: 'medium',
				timeStyle: 'short'
			}).format(parsed);
		} catch {
			return dt;
		}
	}

	async function loadOverview() {
		loading = true;
		errorMsg = '';
		try {
			const [healthRes, statsRes, runsRes, actionsRes] = await Promise.all([
				getVisaAgentHealth(),
				getVisaAgentStatistics(),
				getVisaAgentRuns({ page: runsPage, pageSize: runsPageSize, status: runsStatusFilter }),
				getVisaAgentActions({ page: actionsPage, pageSize: actionsPageSize, status: actionsStatusFilter })
			]);
			health = healthRes;
			stats = statsRes;
			runs = runsRes.items;
			runsTotal = runsRes.totalCount;
			actions = actionsRes.items;
			actionsTotal = actionsRes.totalCount;
		} catch (err: any) {
			errorMsg = err?.detail || err?.message || 'Failed to load AI Agent administration data.';
		} finally {
			loading = false;
		}
	}

	async function loadRuns() {
		try {
			const res = await getVisaAgentRuns({
				page: runsPage,
				pageSize: runsPageSize,
				status: runsStatusFilter
			});
			runs = res.items;
			runsTotal = res.totalCount;
		} catch (err: any) {
			errorMsg = err?.detail || err?.message || 'Failed to load execution history.';
		}
	}

	async function loadActions() {
		try {
			const res = await getVisaAgentActions({
				page: actionsPage,
				pageSize: actionsPageSize,
				status: actionsStatusFilter
			});
			actions = res.items;
			actionsTotal = res.totalCount;
		} catch (err: any) {
			errorMsg = err?.detail || err?.message || 'Failed to load agent actions.';
		}
	}

	async function handleTestConnection() {
		testingConnection = true;
		errorMsg = '';
		try {
			testResult = await testVisaAgentConnection();
			health = await getVisaAgentHealth();
		} catch (err: any) {
			errorMsg = err?.detail || err?.message || 'Failed to test Ollama connection.';
		} finally {
			testingConnection = false;
		}
	}

	onMount(() => {
		if ($isOperationalAdmin) {
			loadOverview();
		} else {
			loading = false;
		}
	});
</script>

{#if !$isOperationalAdmin}
	<div class="max-w-xl mx-auto mt-10">
		<Alert.Root variant="destructive">
			<ShieldAlert class="h-4 w-4" />
			<Alert.Title>Administrator Access Required</Alert.Title>
			<Alert.Description class="text-xs mt-1">
				Only Operations Administrators can view AI Agent diagnostics, configuration, and execution runs.
			</Alert.Description>
		</Alert.Root>
	</div>
{:else}
	<div class="space-y-6">
		<!-- Header -->
		<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
			<div>
				<h1 class="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
					<Bot class="h-6 w-6 text-primary" />
					<span>AI Agent Administration</span>
				</h1>
				<p class="text-xs text-muted-foreground mt-1">
					Phase 1 &amp; 2 foundation — Ollama runtime connectivity, safety guardrails, execution logs, and pending visa review proposals.
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<Button
					variant="outline"
					size="sm"
					onclick={loadOverview}
					disabled={loading}
					class="gap-1.5 text-xs cursor-pointer"
				>
					<RefreshCw class="h-3.5 w-3.5 {loading ? 'animate-spin' : ''}" />
					<span>Refresh</span>
				</Button>
				<Button
					size="sm"
					onclick={handleTestConnection}
					disabled={testingConnection}
					class="gap-1.5 text-xs cursor-pointer"
				>
					{#if testingConnection}
						<Loader2 class="h-3.5 w-3.5 animate-spin" />
						<span>Testing Ollama...</span>
					{:else}
						<PlugZap class="h-3.5 w-3.5" />
						<span>Test Connection</span>
					{/if}
				</Button>
			</div>
		</div>

		{#if errorMsg}
			<Alert.Root variant="destructive">
				<AlertCircle class="h-4 w-4" />
				<Alert.Title>Request Error</Alert.Title>
				<Alert.Description class="text-xs mt-1">{errorMsg}</Alert.Description>
			</Alert.Root>
		{/if}

		{#if testResult}
			<Alert.Root variant={testResult.success ? 'default' : 'destructive'}>
				{#if testResult.success}
					<CheckCircle2 class="h-4 w-4 text-emerald-600" />
				{:else}
					<AlertCircle class="h-4 w-4" />
				{/if}
				<Alert.Title class="text-xs font-semibold">
					Connection Test {testResult.success ? 'Succeeded' : 'Notice'} ({testResult.latencyMs} ms)
				</Alert.Title>
				<Alert.Description class="text-xs mt-1">{testResult.message}</Alert.Description>
			</Alert.Root>
		{/if}

		{#if loading && !health}
			<div class="grid grid-cols-1 md:grid-cols-3 gap-4">
				<Skeleton class="h-28 w-full" />
				<Skeleton class="h-28 w-full" />
				<Skeleton class="h-28 w-full" />
			</div>
			<Skeleton class="h-64 w-full" />
		{:else if health}
			<!-- Runtime & Model Status Strip -->
			<div class="grid grid-cols-1 md:grid-cols-3 gap-4">
				<Card>
					<CardHeader class="pb-2">
						<CardDescription class="text-xs">Agent State</CardDescription>
						<CardTitle class="text-base flex items-center justify-between">
							<span>{health.agentEnabled ? 'Enabled' : 'Disabled (Safe Mode)'}</span>
							<Badge variant={health.agentEnabled ? 'default' : 'secondary'}>
								{health.status}
							</Badge>
						</CardTitle>
					</CardHeader>
					<CardContent class="text-[11px] text-muted-foreground">
						Human approval required: <strong class="text-foreground">{health.configuration.requireHumanApproval ? 'Yes' : 'No'}</strong>
					</CardContent>
				</Card>

				<Card>
					<CardHeader class="pb-2">
						<CardDescription class="text-xs">Ollama Connectivity</CardDescription>
						<CardTitle class="text-base flex items-center justify-between">
							<span>{health.ollamaReachable ? 'Reachable' : 'Unavailable'}</span>
							<Badge variant={health.ollamaReachable ? 'default' : 'destructive'}>
								{health.ollamaReachable ? 'Online' : 'Offline'}
							</Badge>
						</CardTitle>
					</CardHeader>
					<CardContent class="text-[11px] text-muted-foreground truncate" title={health.message ?? ''}>
						{health.message || 'No connection details available.'}
					</CardContent>
				</Card>

				<Card>
					<CardHeader class="pb-2">
						<CardDescription class="text-xs">Configured Model</CardDescription>
						<CardTitle class="text-base flex items-center justify-between gap-2">
							<span class="font-mono text-sm truncate">{health.configuredModel}</span>
							<Badge variant={health.configuredModelAvailable ? 'default' : 'outline'}>
								{health.configuredModelAvailable ? 'Available' : 'Missing'}
							</Badge>
						</CardTitle>
					</CardHeader>
					<CardContent class="text-[11px] text-muted-foreground">
						{#if health.availableModels.length > 0}
							Installed: {health.availableModels.join(', ')}
						{:else}
							No models reported by Ollama.
						{/if}
					</CardContent>
				</Card>
			</div>

			<!-- KPI Summary -->
			<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
				<KpiCard
					tone="indigo"
					title="Total Agent Runs"
					value={stats?.totalRuns ?? 0}
					subtitle="{stats?.successfulRuns ?? 0} completed · {stats?.failedRuns ?? 0} failed"
				>
					{#snippet icon()}
						<Activity class="h-4 w-4" />
					{/snippet}
				</KpiCard>

				<KpiCard
					tone="amber"
					title="Pending Actions"
					value={stats?.pendingActionsCount ?? 0}
					subtitle="{stats?.confirmedActionsCount ?? 0} confirmed · {stats?.dismissedActionsCount ?? 0} dismissed"
				>
					{#snippet icon()}
						<ListChecks class="h-4 w-4" />
					{/snippet}
				</KpiCard>

				<KpiCard
					tone="rose"
					title="Failed Tasks"
					value={stats?.failedTasksCount ?? 0}
					subtitle="{stats?.processedSourcesCount ?? 0} processed sources"
				>
					{#snippet icon()}
						<TriangleAlert class="h-4 w-4" />
					{/snippet}
				</KpiCard>

				<KpiCard
					tone="blue"
					title="Monitored Visas"
					value={stats?.monitoredApplicationsCount ?? 0}
					subtitle="{stats?.applicationsNeedingManualReviewCount ?? 0} needing manual review"
				>
					{#snippet icon()}
						<Clock class="h-4 w-4" />
					{/snippet}
				</KpiCard>
			</div>

			<!-- Monitoring & Safety Configuration Overview -->
			<Card>
				<CardHeader class="pb-3">
					<CardTitle class="text-sm flex items-center gap-2">
						<Cpu class="h-4 w-4 text-primary" />
						<span>Monitoring &amp; Safety Configuration Overview</span>
					</CardTitle>
					<CardDescription class="text-xs">
						Non-sensitive runtime configuration active on the Operations server (last checked {formatUtc(health.checkedAtUtc)}).
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 text-xs">
						<div class="p-2.5 rounded-lg bg-muted/40 border border-border">
							<div class="text-[11px] text-muted-foreground">Email Monitoring</div>
							<div class="font-semibold mt-0.5">{health.configuration.monitoringEnabled ? 'Enabled' : 'Disabled (Phase 3)'}</div>
						</div>
						<div class="p-2.5 rounded-lg bg-muted/40 border border-border">
							<div class="text-[11px] text-muted-foreground">Poll Interval / Batch</div>
							<div class="font-semibold mt-0.5">{health.configuration.intervalMinutes} min · Batch {health.configuration.batchSize}</div>
						</div>
						<div class="p-2.5 rounded-lg bg-muted/40 border border-border">
							<div class="text-[11px] text-muted-foreground">Ollama Limits</div>
							<div class="font-semibold mt-0.5">{health.configuration.timeoutSeconds}s · Ctx {health.configuration.contextLength}</div>
						</div>
						<div class="p-2.5 rounded-lg bg-muted/40 border border-border">
							<div class="text-[11px] text-muted-foreground">Inference Concurrency</div>
							<div class="font-semibold mt-0.5">Max {health.configuration.maxConcurrentRequests}</div>
						</div>
						<div class="p-2.5 rounded-lg bg-muted/40 border border-border">
							<div class="text-[11px] text-muted-foreground">Auto-Mutations</div>
							<div class="font-semibold mt-0.5 flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
								<ShieldCheck class="h-3.5 w-3.5" />
								<span>
									{health.configuration.allowAutomaticVisaApproval || health.configuration.allowAutomaticVisaRejection ? 'Custom' : 'Strictly Blocked'}
								</span>
							</div>
						</div>
					</div>
				</CardContent>
			</Card>

			<!-- Runs & Actions Tabs -->
			<Card>
				<CardHeader class="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
					<div class="flex items-center gap-2">
						<Button
							type="button"
							size="sm"
							variant={activeTab === 'runs' ? 'default' : 'outline'}
							onclick={() => activeTab = 'runs'}
							class="text-xs cursor-pointer"
						>
							Execution History ({runsTotal})
						</Button>
						<Button
							type="button"
							size="sm"
							variant={activeTab === 'actions' ? 'default' : 'outline'}
							onclick={() => activeTab = 'actions'}
							class="text-xs cursor-pointer"
						>
							Proposed Actions ({actionsTotal})
						</Button>
					</div>

					<div class="flex items-center gap-2 text-xs">
						{#if activeTab === 'runs'}
							<select
								aria-label="Filter run status"
								bind:value={runsStatusFilter}
								onchange={() => { runsPage = 1; loadRuns(); }}
								class="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
							>
								<option value="">All Run Statuses</option>
								<option value="Running">Running</option>
								<option value="Completed">Completed</option>
								<option value="Failed">Failed</option>
								<option value="Skipped">Skipped</option>
							</select>
						{:else}
							<select
								aria-label="Filter action status"
								bind:value={actionsStatusFilter}
								onchange={() => { actionsPage = 1; loadActions(); }}
								class="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
							>
								<option value="">All Action Statuses</option>
								<option value="Pending">Pending</option>
								<option value="Confirmed">Confirmed</option>
								<option value="Dismissed">Dismissed</option>
								<option value="Failed">Failed</option>
							</select>
						{/if}
					</div>
				</CardHeader>

				<CardContent>
					{#if activeTab === 'runs'}
						{#if runs.length === 0}
							<div class="py-10 text-center text-xs text-muted-foreground">
								No agent execution runs recorded yet. Automated background runs will appear here once Phase 3 monitoring is enabled.
							</div>
						{:else}
							<div class="overflow-x-auto">
								<table class="w-full text-xs text-left">
									<thead class="border-b border-border text-muted-foreground">
										<tr>
											<th class="py-2 pr-3 font-semibold">Run</th>
											<th class="py-2 pr-3 font-semibold">Type</th>
											<th class="py-2 pr-3 font-semibold">Status</th>
											<th class="py-2 pr-3 font-semibold">Started (UTC/BH)</th>
											<th class="py-2 pr-3 font-semibold">Duration</th>
											<th class="py-2 pr-3 font-semibold">Counts (P / S / F)</th>
											<th class="py-2 font-semibold">Notes</th>
										</tr>
									</thead>
									<tbody class="divide-y divide-border">
										{#each runs as run (run.id)}
											<tr>
												<td class="py-2.5 pr-3 font-mono">#{run.id}</td>
												<td class="py-2.5 pr-3 font-medium">{run.runType}</td>
												<td class="py-2.5 pr-3">
													<Badge variant={run.status === 'Failed' ? 'destructive' : run.status === 'Completed' ? 'default' : 'secondary'}>
														{run.status}
													</Badge>
												</td>
												<td class="py-2.5 pr-3 whitespace-nowrap">{formatUtc(run.startedAtUtc)}</td>
												<td class="py-2.5 pr-3">{run.durationMs != null ? `${run.durationMs} ms` : '—'}</td>
												<td class="py-2.5 pr-3 font-mono">{run.processedCount} / {run.successfulCount} / {run.failedCount}</td>
												<td class="py-2.5 text-muted-foreground max-w-xs truncate">{run.errorSummary || run.correlationId}</td>
											</tr>
										{/each}
									</tbody>
								</table>
							</div>

							<div class="mt-4">
								<PaginationControls
									currentPage={runsPage}
									pageSize={runsPageSize}
									totalItems={runsTotal}
									itemLabel="run"
									onPageChange={(p) => { runsPage = p; loadRuns(); }}
									onPageSizeChange={(s) => { runsPageSize = s; runsPage = 1; loadRuns(); }}
								/>
							</div>
						{/if}
					{:else if actions.length === 0}
						<div class="py-10 text-center text-xs text-muted-foreground">
							No proposed visa actions match the current filter.
						</div>
					{:else}
						<div class="overflow-x-auto">
							<table class="w-full text-xs text-left">
								<thead class="border-b border-border text-muted-foreground">
									<tr>
										<th class="py-2 pr-3 font-semibold">Action</th>
										<th class="py-2 pr-3 font-semibold">Visa</th>
										<th class="py-2 pr-3 font-semibold">Proposed</th>
										<th class="py-2 pr-3 font-semibold">Confidence</th>
										<th class="py-2 pr-3 font-semibold">Status</th>
										<th class="py-2 font-semibold">Created</th>
									</tr>
								</thead>
								<tbody class="divide-y divide-border">
									{#each actions as act (act.id)}
										<tr>
											<td class="py-2.5 pr-3 font-medium">{act.actionType}</td>
											<td class="py-2.5 pr-3 font-mono">
												<a href={`/visas/${act.entityId}`} class="text-primary hover:underline">
													{act.serviceType} #{act.entityId}{act.applicantId ? ` (App ${act.applicantId})` : ''}
												</a>
											</td>
											<td class="py-2.5 pr-3">{act.proposedValue}</td>
											<td class="py-2.5 pr-3 font-mono">{(act.confidenceScore * 100).toFixed(0)}%</td>
											<td class="py-2.5 pr-3">
												<Badge variant={act.status === 'Pending' ? 'secondary' : act.status === 'Failed' ? 'destructive' : 'default'}>
													{act.status}
												</Badge>
											</td>
											<td class="py-2.5 whitespace-nowrap">{formatUtc(act.createdAtUtc)}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>

						<div class="mt-4">
							<PaginationControls
								currentPage={actionsPage}
								pageSize={actionsPageSize}
								totalItems={actionsTotal}
								itemLabel="action"
								onPageChange={(p) => { actionsPage = p; loadActions(); }}
								onPageSizeChange={(s) => { actionsPageSize = s; actionsPage = 1; loadActions(); }}
							/>
						</div>
					{/if}
				</CardContent>
			</Card>
		{/if}
	</div>
{/if}
