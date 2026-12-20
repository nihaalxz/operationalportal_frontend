<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '$lib/utils';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';

	export type KpiTone = 'indigo' | 'amber' | 'sky' | 'violet' | 'emerald' | 'rose' | 'blue';
	export type KpiVariant = 'light' | 'gradient';
	export type KpiMotif = 'wave' | 'document' | 'check';

	interface Props {
		variant?: KpiVariant;
		tone?: KpiTone;
		title: string;
		subtitle?: string;
		value: string | number;
		badge?: string;
		href?: string;
		ctaLabel?: string;
		decorativeMotif?: KpiMotif;
		valueClass?: string;
		class?: string;
		icon?: Snippet;
		badgeIcon?: Snippet;
		footer?: Snippet;
	}

	let {
		variant = 'light',
		tone = 'indigo',
		title,
		subtitle,
		value,
		badge,
		href,
		ctaLabel,
		decorativeMotif = 'wave',
		valueClass = '',
		class: className = '',
		icon,
		badgeIcon,
		footer
	}: Props = $props();

	const LIGHT_TONES: Record<
		KpiTone,
		{ iconWrap: string; glow: string; waveTop: string; waveBottom: string; badge: string }
	> = {
		indigo: {
			iconWrap: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border border-indigo-500/15',
			glow: 'from-indigo-500/12 via-indigo-400/5 to-transparent',
			waveTop: '#6366f1',
			waveBottom: '#818cf8',
			badge: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
		},
		amber: {
			iconWrap: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/15',
			glow: 'from-amber-500/12 via-orange-400/5 to-transparent',
			waveTop: '#f59e0b',
			waveBottom: '#fb923c',
			badge: 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
		},
		sky: {
			iconWrap: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border border-sky-500/15',
			glow: 'from-sky-500/12 via-cyan-400/5 to-transparent',
			waveTop: '#0284c7',
			waveBottom: '#38bdf8',
			badge: 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
		},
		blue: {
			iconWrap: 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border border-blue-500/15',
			glow: 'from-blue-500/12 via-sky-400/5 to-transparent',
			waveTop: '#2563eb',
			waveBottom: '#60a5fa',
			badge: 'bg-blue-500/12 text-blue-700 dark:text-blue-300'
		},
		violet: {
			iconWrap: 'bg-violet-500/12 text-violet-600 dark:text-violet-400 border border-violet-500/15',
			glow: 'from-violet-500/12 via-purple-400/5 to-transparent',
			waveTop: '#7c3aed',
			waveBottom: '#a78bfa',
			badge: 'bg-violet-500/12 text-violet-700 dark:text-violet-300'
		},
		emerald: {
			iconWrap: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/15',
			glow: 'from-emerald-500/12 via-teal-400/5 to-transparent',
			waveTop: '#059669',
			waveBottom: '#34d399',
			badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
		},
		rose: {
			iconWrap: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/15',
			glow: 'from-rose-500/12 via-pink-400/5 to-transparent',
			waveTop: '#e11d48',
			waveBottom: '#fb7185',
			badge: 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
		}
	};

	const GRADIENT_TONES: Record<KpiTone, string> = {
		indigo: 'bg-gradient-to-br from-[#312e81] via-[#4f46e5] to-[#7c3aed]',
		violet: 'bg-gradient-to-br from-[#3b0764] via-[#6d28d9] to-[#8b5cf6]',
		sky: 'bg-gradient-to-br from-[#0c4a6e] via-[#0284c7] to-[#06b6d4]',
		blue: 'bg-gradient-to-br from-[#1e3a8a] via-[#1d4ed8] to-[#0ea5e9]',
		emerald: 'bg-gradient-to-br from-[#064e3b] via-[#059669] to-[#10b981]',
		amber: 'bg-gradient-to-br from-[#78350f] via-[#d97706] to-[#f59e0b]',
		rose: 'bg-gradient-to-br from-[#881337] via-[#e11d48] to-[#f43f5e]'
	};

	const lightStyle = $derived(LIGHT_TONES[tone]);
	const gradientClass = $derived(GRADIENT_TONES[tone]);
</script>

{#snippet cardInner()}
	{#if variant === 'gradient'}
		<!-- Layered gradient waves -->
		<svg
			viewBox="0 0 400 130"
			preserveAspectRatio="none"
			class="pointer-events-none select-none absolute inset-x-0 bottom-0 h-28 w-full opacity-35"
			aria-hidden="true"
		>
			<path
				d="M0,78 C75,45 145,105 230,68 C305,35 355,62 400,40 L400,130 L0,130 Z"
				fill="rgba(255,255,255,0.16)"
			/>
			<path
				d="M0,98 C90,72 170,118 265,84 C325,62 365,82 400,66 L400,130 L0,130 Z"
				fill="rgba(255,255,255,0.2)"
			/>
		</svg>

		{#if decorativeMotif === 'document'}
			<svg
				viewBox="0 0 64 64"
				class="pointer-events-none select-none absolute right-4 bottom-3 h-20 w-20 text-white/15"
				fill="none"
				stroke="currentColor"
				stroke-width="2.5"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="M18 10h20l10 10v34a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" fill="rgba(255,255,255,0.08)" />
				<path d="M38 10v10h10" />
				<line x1="22" y1="30" x2="40" y2="30" />
				<line x1="22" y1="38" x2="40" y2="38" />
				<line x1="22" y1="46" x2="33" y2="46" />
			</svg>
		{:else if decorativeMotif === 'check'}
			<div
				class="pointer-events-none select-none absolute right-4 bottom-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/12 ring-1 ring-white/15"
				aria-hidden="true"
			>
				<svg class="h-8 w-8 text-white/35" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
					<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
				</svg>
			</div>
		{/if}

		<!-- Header -->
		<div class="relative z-10 flex items-start gap-3">
			{#if icon}
				<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 border border-white/20 backdrop-blur-xs text-white transition-transform duration-200 group-hover:scale-105">
					{@render icon()}
				</div>
			{/if}
			<div class="min-w-0">
				<h3 class="text-sm sm:text-base font-bold text-white leading-tight">{title}</h3>
				{#if subtitle}
					<p class="mt-0.5 text-xs text-white/80 leading-snug">{subtitle}</p>
				{/if}
			</div>
		</div>

		<!-- Value & Pill -->
		<div class="relative z-10 my-4 flex flex-wrap items-center gap-3">
			<span class={cn('text-3xl sm:text-4xl font-extrabold tracking-tight text-white tabular-nums', valueClass)}>
				{value}
			</span>
			{#if badge}
				<span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-white/95 backdrop-blur-xs">
					{#if badgeIcon}
						{@render badgeIcon()}
					{/if}
					<span>{badge}</span>
				</span>
			{/if}
		</div>

		<!-- Footer / CTA -->
		<div class="relative z-10 flex items-center justify-between text-xs sm:text-sm font-semibold text-white/95">
			{#if ctaLabel}
				<span class="inline-flex items-center gap-1.5">
					<span>{ctaLabel}</span>
					<ArrowRight class="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
				</span>
			{:else if footer}
				{@render footer()}
			{/if}
		</div>
	{:else}
		<!-- Light Card: subtle corner radial glow + bottom-right layered wave -->
		<div
			class={cn('pointer-events-none select-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-radial', lightStyle.glow)}
			aria-hidden="true"
		></div>

		<svg
			viewBox="0 0 180 68"
			preserveAspectRatio="none"
			class="pointer-events-none select-none absolute right-0 bottom-0 h-14 w-36 opacity-80"
			aria-hidden="true"
		>
			<path
				d="M12,68 C45,56 68,26 105,36 C135,44 152,18 180,14 L180,68 Z"
				fill={lightStyle.waveBottom}
				fill-opacity="0.14"
			/>
			<path
				d="M36,68 C68,54 92,38 124,44 C148,48 162,28 180,22"
				fill="none"
				stroke={lightStyle.waveTop}
				stroke-opacity="0.35"
				stroke-width="1.6"
			/>
		</svg>

		<!-- Header -->
		<div class="relative z-10 flex items-start gap-3">
			{#if icon}
				<div class={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105', lightStyle.iconWrap)}>
					{@render icon()}
				</div>
			{/if}
			<div class="min-w-0">
				<p class="text-xs sm:text-sm font-bold text-foreground leading-tight">{title}</p>
				{#if subtitle}
					<p class="mt-0.5 text-[11px] text-muted-foreground leading-snug">{subtitle}</p>
				{/if}
			</div>
		</div>

		<!-- Metric + Optional Pill / Footer -->
		<div class="relative z-10 mt-3.5 flex flex-wrap items-baseline gap-2.5">
			<span class={cn('text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground tabular-nums', valueClass)}>
				{value}
			</span>
			{#if badge}
				<span class={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', lightStyle.badge)}>
					{#if badgeIcon}
						{@render badgeIcon()}
					{/if}
					<span>{badge}</span>
				</span>
			{/if}
		</div>

		{#if footer}
			<div class="relative z-10 mt-1.5 text-[11px] text-muted-foreground">
				{@render footer()}
			</div>
		{/if}
	{/if}
{/snippet}

{#if href}
	<a
		{href}
		class={cn(
			'group relative overflow-hidden rounded-2xl transition-all duration-200 flex flex-col justify-between',
			variant === 'gradient'
				? cn('p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-0.5 min-h-[178px] sm:min-h-[196px]', gradientClass)
				: 'bg-card border border-border/80 hover:border-border p-4 sm:p-5 shadow-xs hover:shadow-md',
			className
		)}
	>
		{@render cardInner()}
	</a>
{:else}
	<div
		class={cn(
			'group relative overflow-hidden rounded-2xl transition-all duration-200 flex flex-col justify-between',
			variant === 'gradient'
				? cn('p-5 sm:p-6 text-white shadow-md min-h-[178px] sm:min-h-[196px]', gradientClass)
				: 'bg-card border border-border/80 p-4 sm:p-5 shadow-xs',
			className
		)}
	>
		{@render cardInner()}
	</div>
{/if}
