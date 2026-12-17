<script lang="ts">
	import type { ViewHistoryEventItem } from '$lib/types/api';
	import { formatDateTime } from '$lib/utils';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import BarChart3 from '@lucide/svelte/icons/bar-chart-3';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import Eye from '@lucide/svelte/icons/eye';

	interface Props {
		events: ViewHistoryEventItem[];
	}

	let { events }: Props = $props();

	type ChartMode = 'activity' | 'status';
	type EventFilter = 'all' | 'portal_checks';

	let chartMode = $state<ChartMode>('activity');
	let filterMode = $state<EventFilter>('all');
	let hoveredBucketIdx = $state<number | null>(null);
	let selectedEventId = $state<number | null>(null);

	const portalCheckCount = $derived(
		events.filter((ev) => ev.eventType === 'PortalCheck').length
	);

	const visibleEvents = $derived(
		filterMode === 'portal_checks'
			? events.filter((ev) => ev.eventType === 'PortalCheck')
			: events
	);

	const chronologicalEvents = $derived(
		[...visibleEvents].sort(
			(a, b) => new Date(a.viewedAtUtc).getTime() - new Date(b.viewedAtUtc).getTime()
		)
	);

	const visitNumberById = $derived.by(() => {
		const map = new Map<number, number>();
		const total = events.length;
		events.forEach((ev, idx) => {
			map.set(ev.id, total - idx);
		});
		return map;
	});

	const BAHRAIN_OFFSET_MS = 3 * 60 * 60 * 1000;

	function formatBahrainBucketLabel(utcMs: number, stepMs: number): string {
		const date = new Date(utcMs);
		if (stepMs >= 24 * 60 * 60 * 1000) {
			return new Intl.DateTimeFormat('en-GB', {
				timeZone: 'Asia/Bahrain',
				day: '2-digit',
				month: 'short'
			}).format(date);
		}
		return new Intl.DateTimeFormat('en-GB', {
			timeZone: 'Asia/Bahrain',
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		}).format(date);
	}

	function formatBahrainRange(startUtcMs: number, endUtcMs: number): string {
		const s = new Date(startUtcMs);
		const e = new Date(endUtcMs);
		const fmtTime = (d: Date) =>
			new Intl.DateTimeFormat('en-GB', {
				timeZone: 'Asia/Bahrain',
				hour: '2-digit',
				minute: '2-digit',
				hour12: false
			}).format(d);
		const fmtDate = (d: Date) =>
			new Intl.DateTimeFormat('en-GB', {
				timeZone: 'Asia/Bahrain',
				day: '2-digit',
				month: 'short'
			}).format(d);
		return `${fmtDate(s)}, ${fmtTime(s)} – ${fmtTime(e)} AST`;
	}

	function formatTimeOnlyBahrain(iso: string): string {
		const date = new Date(iso);
		if (Number.isNaN(date.getTime())) return '—';
		return new Intl.DateTimeFormat('en-GB', {
			timeZone: 'Asia/Bahrain',
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		}).format(date);
	}

	function formatDurationGap(ms: number): string {
		if (ms < 0) ms = 0;
		const totalSeconds = Math.floor(ms / 1000);
		if (totalSeconds < 60) return '<1m';
		const totalMinutes = Math.floor(totalSeconds / 60);
		if (totalMinutes < 60) return `${totalMinutes}m`;
		const hours = Math.floor(totalMinutes / 60);
		const minutes = totalMinutes % 60;
		if (hours < 24) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
		const days = Math.floor(hours / 24);
		const remHours = hours % 24;
		return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
	}

	// -------------------------------------------------------------------------
	// 1. Stacked Bar Chart: Visits Over Time (Page Views + Govt Portal Checks)
	// -------------------------------------------------------------------------
	interface TimeBucket {
		startMs: number;
		endMs: number;
		label: string;
		pageViews: number;
		portalChecks: number;
		total: number;
		events: ViewHistoryEventItem[];
	}

	const barChart = $derived.by(() => {
		const width = 560;
		const height = 186;
		const padLeft = 34;
		const padRight = 14;
		const padTop = 14;
		const padBottom = 34;
		const plotW = width - padLeft - padRight;
		const plotH = height - padTop - padBottom;

		if (chronologicalEvents.length === 0) {
			return {
				width,
				height,
				padLeft,
				padRight,
				padTop,
				padBottom,
				plotW,
				plotH,
				yMax: 4,
				yTicks: [0, 1, 2, 3, 4],
				buckets: [] as TimeBucket[],
				stepMs: 15 * 60 * 1000,
				spanMs: 0
			};
		}

		const times = chronologicalEvents.map((e) => new Date(e.viewedAtUtc).getTime());
		const minMs = Math.min(...times);
		const maxMs = Math.max(...times);
		const spanMs = Math.max(0, maxMs - minMs);

		const candidateSteps = [
			1 * 60 * 1000, // 1m
			5 * 60 * 1000, // 5m
			15 * 60 * 1000, // 15m
			30 * 60 * 1000, // 30m
			60 * 60 * 1000, // 1h
			2 * 60 * 60 * 1000, // 2h
			6 * 60 * 60 * 1000, // 6h
			12 * 60 * 60 * 1000, // 12h
			24 * 60 * 60 * 1000, // 1d
			7 * 24 * 60 * 60 * 1000 // 7d
		];

		// Pick smallest step yielding <= 12 buckets (using Bahrain wall-clock alignment)
		let stepMs = candidateSteps[candidateSteps.length - 1];
		for (const candidate of candidateSteps) {
			const alignedStart = Math.floor((minMs + BAHRAIN_OFFSET_MS) / candidate) * candidate - BAHRAIN_OFFSET_MS;
			const alignedEnd = Math.floor((maxMs + BAHRAIN_OFFSET_MS) / candidate) * candidate - BAHRAIN_OFFSET_MS;
			const count = Math.floor((alignedEnd - alignedStart) / candidate) + 1;
			if (count <= 12) {
				stepMs = candidate;
				break;
			}
		}

		let startBucket = Math.floor((minMs + BAHRAIN_OFFSET_MS) / stepMs) * stepMs - BAHRAIN_OFFSET_MS;
		let endBucket = Math.floor((maxMs + BAHRAIN_OFFSET_MS) / stepMs) * stepMs - BAHRAIN_OFFSET_MS;

		// Ensure at least 5 buckets so even single-timestamp logs render like a real chart
		while ((endBucket - startBucket) / stepMs + 1 < 5) {
			startBucket -= stepMs;
			if ((endBucket - startBucket) / stepMs + 1 < 5) {
				endBucket += stepMs;
			}
		}

		const buckets: TimeBucket[] = [];
		for (let t = startBucket; t <= endBucket + 1; t += stepMs) {
			buckets.push({
				startMs: t,
				endMs: t + stepMs,
				label: formatBahrainBucketLabel(t, stepMs),
				pageViews: 0,
				portalChecks: 0,
				total: 0,
				events: []
			});
		}

		for (const ev of chronologicalEvents) {
			const t = new Date(ev.viewedAtUtc).getTime();
			const idx = Math.min(
				buckets.length - 1,
				Math.max(0, Math.floor((t - startBucket) / stepMs))
			);
			const b = buckets[idx];
			b.events.push(ev);
			b.total += 1;
			if (ev.eventType === 'PortalCheck') {
				b.portalChecks += 1;
			} else {
				b.pageViews += 1;
			}
		}

		const maxTotal = Math.max(1, ...buckets.map((b) => b.total));
		const yStep = maxTotal <= 4 ? 1 : maxTotal <= 10 ? 2 : Math.ceil(maxTotal / 4);
		const yMax = Math.max(yStep, Math.ceil(maxTotal / yStep) * yStep);
		const yTicks: number[] = [];
		for (let v = 0; v <= yMax; v += yStep) {
			yTicks.push(v);
		}

		return {
			width,
			height,
			padLeft,
			padRight,
			padTop,
			padBottom,
			plotW,
			plotH,
			yMax,
			yTicks,
			buckets,
			stepMs,
			spanMs
		};
	});

	// -------------------------------------------------------------------------
	// 2. Step-Line Chart: Status Progression Over Time
	// -------------------------------------------------------------------------
	const STATUS_STAGES = [
		{ level: 1, label: 'Pending' },
		{ level: 2, label: 'Under Review' },
		{ level: 3, label: 'Op. Complete' },
		{ level: 4, label: 'Govt Portal' },
		{ level: 5, label: 'Finalized' }
	];

	function mapStatusLevel(status?: string | null): { level: number; color: string } {
		const norm = (status || '').trim().toLowerCase().replace(/_/g, ' ');
		if (norm === 'approved' || norm === 'completed') return { level: 5, color: '#10b981' };
		if (norm === 'rejected' || norm === 'deal cancelled' || norm === 'cancelled' || norm === 'refunded') {
			return { level: 5, color: '#e11d48' };
		}
		if (norm === 'reject pending') return { level: 4, color: '#f59e0b' };
		if (norm === 'govt portal processing') return { level: 4, color: '#0284c7' };
		if (norm === 'operator work complete') return { level: 3, color: '#3b82f6' };
		if (norm === 'under review' || norm === 'processing') return { level: 2, color: '#6366f1' };
		return { level: 1, color: '#f59e0b' };
	}

	const statusChart = $derived.by(() => {
		const width = 560;
		const height = 186;
		const padLeft = 78;
		const padRight = 18;
		const padTop = 14;
		const padBottom = 34;
		const plotW = width - padLeft - padRight;
		const plotH = height - padTop - padBottom;

		if (chronologicalEvents.length === 0) {
			return {
				width,
				height,
				padLeft,
				padRight,
				padTop,
				padBottom,
				plotW,
				plotH,
				minMs: 0,
				maxMs: 0,
				points: [] as { ev: ViewHistoryEventItem; x: number; y: number; color: string; visitNo: number }[],
				stepPath: '',
				areaPath: ''
			};
		}

		const times = chronologicalEvents.map((e) => new Date(e.viewedAtUtc).getTime());
		const minMs = Math.min(...times);
		const maxMs = Math.max(...times);
		const span = maxMs - minMs;

		const yForLevel = (lvl: number) => {
			const ratio = (lvl - 1) / (STATUS_STAGES.length - 1);
			return padTop + plotH - ratio * plotH;
		};

		const points = chronologicalEvents.map((ev) => {
			const t = new Date(ev.viewedAtUtc).getTime();
			const ratio = span > 0 ? (t - minMs) / span : 0.5;
			const x = padLeft + ratio * plotW;
			const meta = mapStatusLevel(ev.processingStatusAtView);
			return {
				ev,
				x,
				y: yForLevel(meta.level),
				color: meta.color,
				visitNo: visitNumberById.get(ev.id) ?? 0
			};
		});

		let stepPath = '';
		let areaPath = '';
		if (points.length > 0) {
			stepPath = `M ${points[0].x} ${points[0].y}`;
			for (let i = 1; i < points.length; i++) {
				stepPath += ` H ${points[i].x} V ${points[i].y}`;
			}
			const baseY = padTop + plotH;
			areaPath = `${stepPath} V ${baseY} H ${points[0].x} Z`;
		}

		return {
			width,
			height,
			padLeft,
			padRight,
			padTop,
			padBottom,
			plotW,
			plotH,
			minMs,
			maxMs,
			points,
			stepPath,
			areaPath
		};
	});

	const activeBucket = $derived.by(() => {
		if (hoveredBucketIdx !== null && barChart.buckets[hoveredBucketIdx]) {
			return barChart.buckets[hoveredBucketIdx];
		}
		// Default to most recent non-empty bucket
		for (let i = barChart.buckets.length - 1; i >= 0; i--) {
			if (barChart.buckets[i].total > 0) return barChart.buckets[i];
		}
		return null;
	});

	const activeStatusEvent = $derived.by(() => {
		if (selectedEventId !== null) {
			return visibleEvents.find((e) => e.id === selectedEventId) ?? null;
		}
		return visibleEvents[0] ?? null;
	});

	function selectEvent(id: number) {
		selectedEventId = id;
		const el = document.getElementById(`timeline-ev-${id}`);
		el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
	}
</script>

<div class="space-y-4">
	<!-- Controls: Chart Type + Event Filter -->
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="inline-flex rounded-lg border border-border bg-muted/50 p-0.5 text-[11px]">
			<button
				type="button"
				onclick={() => (chartMode = 'activity')}
				class="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer {chartMode === 'activity'
					? 'bg-card text-foreground shadow-xs'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				<BarChart3 class="h-3.5 w-3.5" />
				<span>Visits Over Time</span>
			</button>
			<button
				type="button"
				onclick={() => (chartMode = 'status')}
				class="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer {chartMode === 'status'
					? 'bg-card text-foreground shadow-xs'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				<TrendingUp class="h-3.5 w-3.5" />
				<span>Status Progression</span>
			</button>
		</div>

		{#if portalCheckCount > 0}
			<div class="inline-flex rounded-lg border border-border bg-muted/50 p-0.5 text-[11px]">
				<button
					type="button"
					onclick={() => (filterMode = 'all')}
					class="rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer {filterMode === 'all'
						? 'bg-card text-foreground shadow-xs'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					All ({events.length})
				</button>
				<button
					type="button"
					onclick={() => (filterMode = 'portal_checks')}
					class="rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer {filterMode === 'portal_checks'
						? 'bg-card text-sky-700 dark:text-sky-300 shadow-xs'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					Portal Checks ({portalCheckCount})
				</button>
			</div>
		{/if}
	</div>

	<!-- Proper XY Chart Container -->
	{#if chronologicalEvents.length > 0}
		<div class="rounded-lg border border-border bg-muted/20 p-3.5 space-y-2.5">
			<div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
				<div class="flex flex-wrap items-center gap-3">
					<span class="font-semibold text-foreground">
						{chartMode === 'activity' ? 'Visits & Portal Checks by Time (Bahrain)' : 'Status Progression Over Time (Bahrain)'}
					</span>
					{#if chartMode === 'activity'}
						<div class="flex items-center gap-2.5 text-[10px] text-muted-foreground">
							<span class="inline-flex items-center gap-1">
								<span class="h-2.5 w-2.5 rounded-xs bg-blue-500"></span>
								Page Views
							</span>
							<span class="inline-flex items-center gap-1">
								<span class="h-2.5 w-2.5 rounded-xs bg-sky-600"></span>
								Govt Portal Checks
							</span>
						</div>
					{/if}
				</div>
				{#if barChart.spanMs > 0}
					<span class="text-muted-foreground">
						Span: <strong class="text-foreground">{formatDurationGap(barChart.spanMs)}</strong>
					</span>
				{/if}
			</div>

			{#if chartMode === 'activity'}
				<svg
					viewBox="0 0 {barChart.width} {barChart.height}"
					class="w-full h-48 overflow-visible select-none"
					role="img"
					aria-label="Stacked bar chart of visits and govt portal checks over time"
				>
					<!-- Horizontal Y-axis gridlines & labels -->
					{#each barChart.yTicks as tick}
						{@const y = barChart.padTop + barChart.plotH - (tick / barChart.yMax) * barChart.plotH}
						<line
							x1={barChart.padLeft}
							y1={y}
							x2={barChart.width - barChart.padRight}
							y2={y}
							stroke="currentColor"
							class={tick === 0 ? 'text-border' : 'text-border/60'}
							stroke-width={tick === 0 ? '1.2' : '1'}
							stroke-dasharray={tick === 0 ? undefined : '3 3'}
						/>
						<text
							x={barChart.padLeft - 7}
							y={y + 3}
							text-anchor="end"
							class="fill-muted-foreground text-[9.5px] font-mono"
						>
							{tick}
						</text>
					{/each}

					<!-- Y-axis title -->
					<text
						x="10"
						y={barChart.padTop + barChart.plotH / 2}
						text-anchor="middle"
						transform="rotate(-90 10 {barChart.padTop + barChart.plotH / 2})"
						class="fill-muted-foreground text-[9px] font-semibold uppercase tracking-wider"
					>
						Visits
					</text>

					<!-- Bars -->
					{#each barChart.buckets as bucket, i}
						{@const colW = barChart.plotW / barChart.buckets.length}
						{@const colX = barChart.padLeft + i * colW}
						{@const barW = Math.min(34, Math.max(12, colW * 0.56))}
						{@const barX = colX + (colW - barW) / 2}
						{@const baseY = barChart.padTop + barChart.plotH}
						{@const totalH = (bucket.total / barChart.yMax) * barChart.plotH}
						{@const pageH = (bucket.pageViews / barChart.yMax) * barChart.plotH}
						{@const portalH = (bucket.portalChecks / barChart.yMax) * barChart.plotH}
						{@const isHovered = hoveredBucketIdx === i}
						{@const showLabel = barChart.buckets.length <= 8 || i % 2 === 0 || i === barChart.buckets.length - 1}

						<!-- Hover column backdrop -->
						<g
							class="cursor-pointer"
							onmouseenter={() => (hoveredBucketIdx = i)}
							onmouseleave={() => (hoveredBucketIdx = null)}
							onclick={() => {
								hoveredBucketIdx = i;
								if (bucket.events.length > 0) {
									selectEvent(bucket.events[bucket.events.length - 1].id);
								}
							}}
							role="button"
							tabindex="0"
							onkeydown={(e) => {
								if (e.key === 'Enter' || e.key === ' ') {
									e.preventDefault();
									hoveredBucketIdx = i;
								}
							}}
							aria-label="{bucket.label}: {bucket.total} visits"
						>
							<rect
								x={colX + 1}
								y={barChart.padTop}
								width={Math.max(1, colW - 2)}
								height={barChart.plotH}
								rx="4"
								fill="currentColor"
								class={isHovered ? 'text-muted/70' : 'text-transparent'}
							/>

							{#if bucket.pageViews > 0}
								<rect
									x={barX}
									y={baseY - pageH}
									width={barW}
									height={pageH}
									rx={bucket.portalChecks > 0 ? 0 : 4}
									fill="#3b82f6"
									fill-opacity={isHovered ? '1' : '0.88'}
								/>
							{/if}

							{#if bucket.portalChecks > 0}
								<rect
									x={barX}
									y={baseY - pageH - portalH}
									width={barW}
									height={portalH}
									rx="4"
									fill="#0284c7"
									fill-opacity={isHovered ? '1' : '0.92'}
								/>
							{/if}

							{#if bucket.total > 0}
								<text
									x={barX + barW / 2}
									y={baseY - totalH - 4}
									text-anchor="middle"
									class="fill-foreground text-[9.5px] font-bold font-mono"
								>
									{bucket.total}
								</text>
							{/if}
						</g>

						{#if showLabel}
							<text
								x={colX + colW / 2}
								y={barChart.height - 14}
								text-anchor="middle"
								class="fill-muted-foreground text-[9px] font-medium"
							>
								{bucket.label}
							</text>
						{/if}
					{/each}
				</svg>

				{#if activeBucket}
					<div class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/70 bg-card px-3 py-2 text-[11px]">
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-semibold text-foreground">{formatBahrainRange(activeBucket.startMs, activeBucket.endMs)}</span>
							<span class="rounded bg-muted px-1.5 py-0.5 font-mono font-bold text-foreground">
								{activeBucket.total} {activeBucket.total === 1 ? 'visit' : 'visits'}
							</span>
							{#if activeBucket.pageViews > 0}
								<span class="text-muted-foreground">{activeBucket.pageViews} page {activeBucket.pageViews === 1 ? 'view' : 'views'}</span>
							{/if}
							{#if activeBucket.portalChecks > 0}
								<span class="font-semibold text-sky-700 dark:text-sky-300">· {activeBucket.portalChecks} portal {activeBucket.portalChecks === 1 ? 'check' : 'checks'}</span>
							{/if}
						</div>
						{#if activeBucket.events.length > 0 && activeBucket.events[activeBucket.events.length - 1].processingStatusAtView}
							<StatusBadge status={activeBucket.events[activeBucket.events.length - 1].processingStatusAtView} />
						{/if}
					</div>
				{/if}
			{:else}
				<svg
					viewBox="0 0 {statusChart.width} {statusChart.height}"
					class="w-full h-48 overflow-visible select-none"
					role="img"
					aria-label="Step-line chart of visa processing status progression over time"
				>
					<defs>
						<linearGradient id="statusAreaGrad" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stop-color="#3b82f6" stop-opacity="0.22" />
							<stop offset="100%" stop-color="#3b82f6" stop-opacity="0.02" />
						</linearGradient>
					</defs>

					<!-- Y-axis stage gridlines -->
					{#each STATUS_STAGES as stage}
						{@const ratio = (stage.level - 1) / (STATUS_STAGES.length - 1)}
						{@const y = statusChart.padTop + statusChart.plotH - ratio * statusChart.plotH}
						<line
							x1={statusChart.padLeft}
							y1={y}
							x2={statusChart.width - statusChart.padRight}
							y2={y}
							stroke="currentColor"
							class={stage.level === 1 ? 'text-border' : 'text-border/60'}
							stroke-width={stage.level === 1 ? '1.2' : '1'}
							stroke-dasharray={stage.level === 1 ? undefined : '3 3'}
						/>
						<text
							x={statusChart.padLeft - 8}
							y={y + 3}
							text-anchor="end"
							class="fill-muted-foreground text-[9px] font-medium"
						>
							{stage.label}
						</text>
					{/each}

					<!-- X-axis ticks -->
					<text x={statusChart.padLeft} y={statusChart.height - 12} text-anchor="start" class="fill-muted-foreground text-[9px] font-medium">
						{formatBahrainBucketLabel(statusChart.minMs, 60000)}
					</text>
					{#if statusChart.maxMs > statusChart.minMs}
						<text x={statusChart.padLeft + statusChart.plotW / 2} y={statusChart.height - 12} text-anchor="middle" class="fill-muted-foreground text-[9px]">
							{formatBahrainBucketLabel((statusChart.minMs + statusChart.maxMs) / 2, 60000)}
						</text>
						<text x={statusChart.width - statusChart.padRight} y={statusChart.height - 12} text-anchor="end" class="fill-muted-foreground text-[9px] font-medium">
							{formatBahrainBucketLabel(statusChart.maxMs, 60000)}
						</text>
					{/if}

					{#if statusChart.areaPath}
						<path d={statusChart.areaPath} fill="url(#statusAreaGrad)" />
					{/if}
					{#if statusChart.stepPath}
						<path d={statusChart.stepPath} fill="none" stroke="#3b82f6" stroke-width="2" stroke-linejoin="round" />
					{/if}

					{#each statusChart.points as pt (pt.ev.id)}
						{@const isSelected = activeStatusEvent?.id === pt.ev.id}
						{@const isPortalCheck = pt.ev.eventType === 'PortalCheck'}
						<g
							class="cursor-pointer"
							onclick={() => selectEvent(pt.ev.id)}
							onmouseenter={() => (selectedEventId = pt.ev.id)}
							role="button"
							tabindex="0"
							onkeydown={(e) => {
								if (e.key === 'Enter' || e.key === ' ') {
									e.preventDefault();
									selectEvent(pt.ev.id);
								}
							}}
							aria-label="#{pt.visitNo} at {formatDateTime(pt.ev.viewedAtUtc)}"
						>
							{#if isSelected || isPortalCheck}
								<circle cx={pt.x} cy={pt.y} r="7.5" fill={pt.color} fill-opacity={isSelected ? '0.25' : '0.15'} />
							{/if}
							<circle cx={pt.x} cy={pt.y} r={isPortalCheck ? 4.8 : 3.8} fill={pt.color} stroke="#ffffff" stroke-width="1.5" />
							<title>#{pt.visitNo} · {formatDateTime(pt.ev.viewedAtUtc)} · {pt.ev.processingStatusAtView ?? '—'}</title>
						</g>
					{/each}
				</svg>

				{#if activeStatusEvent}
					<div class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/70 bg-card px-3 py-2 text-[11px]">
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-mono font-bold text-foreground">#{visitNumberById.get(activeStatusEvent.id)}</span>
							<span class="font-medium text-foreground">{formatDateTime(activeStatusEvent.viewedAtUtc)}</span>
							{#if activeStatusEvent.eventType === 'PortalCheck'}
								<span class="inline-flex rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
									Govt Portal Check
								</span>
							{:else}
								<span class="inline-flex rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
									Page View
								</span>
							{/if}
						</div>
						{#if activeStatusEvent.processingStatusAtView}
							<StatusBadge status={activeStatusEvent.processingStatusAtView} />
						{/if}
					</div>
				{/if}
			{/if}
		</div>
	{/if}

	<!-- Vertical Connected Event Log -->
	<div class="relative pl-4 space-y-0">
		{#each visibleEvents as ev, idx (ev.id)}
			{@const isPortalCheck = ev.eventType === 'PortalCheck'}
			{@const visitNo = visitNumberById.get(ev.id) ?? (visibleEvents.length - idx)}
			{@const nextOlder = visibleEvents[idx + 1]}
			{@const gapMs = nextOlder ? new Date(ev.viewedAtUtc).getTime() - new Date(nextOlder.viewedAtUtc).getTime() : null}
			{@const isHighlighted = selectedEventId === ev.id}

			<div id="timeline-ev-{ev.id}" class="relative pb-3.5 last:pb-0">
				{#if idx < visibleEvents.length - 1}
					<div class="absolute left-[11px] top-6 bottom-0 w-0.5 bg-border"></div>
				{/if}

				<div class="flex items-start gap-3">
					<div
						class="relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-card text-[10px] font-bold text-white shadow-xs {isPortalCheck
							? 'bg-sky-600 ring-2 ring-sky-500/25'
							: 'bg-muted-foreground/75'}"
					>
						{visitNo}
					</div>

					<button
						type="button"
						onclick={() => (selectedEventId = ev.id)}
						class="flex-1 text-left rounded-lg border px-3 py-2 text-xs transition-colors cursor-pointer {isHighlighted
							? 'border-primary/40 bg-primary/5'
							: isPortalCheck
								? 'border-sky-500/25 bg-sky-500/5 hover:bg-sky-500/10'
								: 'border-border bg-card hover:bg-muted/40'}"
					>
						<div class="flex flex-wrap items-center justify-between gap-2">
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-semibold text-foreground">{formatDateTime(ev.viewedAtUtc)}</span>
								{#if isPortalCheck}
									<span class="inline-flex rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
										Govt Portal Check
									</span>
								{/if}
							</div>

							{#if ev.processingStatusAtView}
								<StatusBadge status={ev.processingStatusAtView} />
							{/if}
						</div>
					</button>
				</div>

				{#if gapMs !== null}
					<div class="ml-7 mt-1.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
						<span class="rounded bg-muted px-1.5 py-0.5 font-mono font-medium">+{formatDurationGap(gapMs)}</span>
						<span>since previous {filterMode === 'portal_checks' ? 'check' : 'visit'}</span>
					</div>
				{/if}
			</div>
		{/each}
	</div>
</div>
