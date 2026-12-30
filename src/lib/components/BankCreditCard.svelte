<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import type { BankOption } from './BankSelect.svelte';

	interface Props {
		bank: BankOption;
		compact?: boolean;
		selected?: boolean;
		subtitle?: string;
	}

	let {
		bank,
		compact = false,
		selected = false,
		subtitle = 'pay'
	}: Props = $props();

	const formattedBalance = $derived(Number(bank.currentBalance ?? 0).toFixed(3));
</script>

<div
	class={[
		'relative overflow-hidden text-white select-none transition-all flex flex-col justify-between',
		compact ? 'rounded-xl aspect-[54/84] w-full' : 'rounded-2xl aspect-[54/86] w-[205px] shadow-xl',
		selected
			? 'ring-2 ring-white ring-offset-2 ring-offset-primary shadow-xl'
			: 'border border-white/15 shadow-md'
	].join(' ')}
	style="background: linear-gradient(155deg, #5b09a6 0%, #4b0089 58%, #3c0070 100%);"
>
	<!-- Subtle diagonal split shadow matching vertical stc pay reference -->
	<div
		class="pointer-events-none absolute inset-0"
		style="background: linear-gradient(52deg, rgba(22, 0, 48, 0.24) 0%, rgba(22, 0, 48, 0.10) 48%, rgba(255, 255, 255, 0.05) 48.5%, transparent 100%);"
	></div>

	<!-- Top Section: Silver metallic ribbon ending in EMV Chip + Contactless waves -->
	<div class={['relative z-10', compact ? 'pt-3.5' : 'pt-4.5'].join(' ')}>
		<div class="flex items-center justify-between pr-3">
			<!-- Silver stripe + EMV Chip flush with left edge -->
			<div class="flex items-center">
				<div
					class={[
						'relative flex items-center justify-end rounded-r-[4px] shadow-xs',
						compact ? 'h-6 w-[112px]' : 'h-7 w-[142px]'
					].join(' ')}
					style="background: linear-gradient(90deg, #dcdce2 0%, #f7f7fa 45%, #d6d6de 72%, #c9c9d2 100%);"
				>
					<!-- EMV Chip SVG embedded at right end of silver bar -->
					<div
						class={[
							'mr-0.5 rounded-[3px] border border-neutral-500/60 bg-gradient-to-br from-neutral-200 via-neutral-100 to-neutral-300 flex items-center justify-center',
							compact ? 'h-5.5 w-6.5' : 'h-6.5 w-7.5'
						].join(' ')}
					>
						<svg viewBox="0 0 28 22" class="h-full w-full text-neutral-500/75" fill="none" stroke="currentColor" stroke-width="1">
							<rect x="2" y="2" width="24" height="18" rx="2" />
							<path d="M2 8h8m8 0h8M2 14h8m8 0h8M10 2v18M18 2v18" />
						</svg>
					</div>
				</div>
			</div>

			<!-- Contactless NFC Waves -->
			<div class="flex items-center gap-1.5">
				<svg
					viewBox="0 0 24 24"
					class={compact ? 'h-4 w-4 text-white/90' : 'h-5 w-5 text-white/90'}
					fill="none"
					stroke="currentColor"
					stroke-width="2.2"
					stroke-linecap="round"
				>
					<path d="M5 16.5a8 8 0 0 0 0-9" />
					<path d="M9 14.8a5 5 0 0 0 0-5.6" />
					<path d="M13 13.2a2.5 2.5 0 0 0 0-2.4" />
				</svg>
				{#if selected && compact}
					<span class="inline-flex h-4.5 w-4.5 items-center justify-center rounded-full bg-white text-[#4b0089] shadow-xs">
						<Check class="h-2.5 w-2.5 stroke-[3]" />
					</span>
				{/if}
			</div>
		</div>

		<!-- Bank Name + teal accent wordmark right below chip bar -->
		<div class={compact ? 'px-3.5 pt-2.5' : 'px-4 pt-3'}>
			<div class="flex items-baseline gap-1 min-w-0">
				<span
					class={[
						'font-black tracking-tight text-white truncate leading-none',
						compact ? 'text-[17px]' : 'text-[22px]'
					].join(' ')}
				>
					{bank.bankName}
				</span>
				<span
					class={[
						'font-extrabold tracking-tight text-[#00d4aa] leading-none shrink-0',
						compact ? 'text-[12px]' : 'text-[15px]'
					].join(' ')}
				>
					{subtitle}
				</span>
			</div>
		</div>
	</div>

	<!-- Middle Section: BHD Balance & Account Info -->
	<div class={['relative z-10', compact ? 'px-3.5' : 'px-4'].join(' ')}>
		<div class="text-[8px] font-bold uppercase tracking-[0.16em] text-white/65 mb-0.5">
			AVAILABLE BALANCE
		</div>
		<div class="flex items-baseline gap-1">
			<span
				class={[
					'font-black tracking-tight tabular-nums text-white leading-none',
					compact ? 'text-[21px]' : 'text-[26px]'
				].join(' ')}
			>
				{formattedBalance}
			</span>
			<span
				class={[
					'font-extrabold uppercase tracking-wider text-[#00d4aa]',
					compact ? 'text-[10px]' : 'text-xs'
				].join(' ')}
			>
				BHD
			</span>
		</div>
		<div class="mt-1.5 font-mono text-[9px] tracking-[0.12em] text-white/75 truncate">
			•••• {bank.accountNumber ? bank.accountNumber.slice(-4) : '0000'} · {bank.accountNumber || ''}
		</div>
	</div>

	<!-- Bottom Section: Bahrain BHD Pill + VISA mark bottom-right -->
	<div class={['relative z-10 flex items-center justify-between gap-2', compact ? 'px-3.5 pb-3' : 'px-4 pb-3.5'].join(' ')}>
		<span class="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[9px] font-bold tracking-wider text-white/95">
			<svg viewBox="0 0 24 16" class="h-2 w-3 rounded-[1px] shrink-0" aria-hidden="true">
				<rect width="24" height="16" fill="#CE1126" />
				<polygon points="0,0 7,0 9.5,1.6 7,3.2 9.5,4.8 7,6.4 9.5,8 7,9.6 9.5,11.2 7,12.8 9.5,14.4 7,16 0,16" fill="#FFFFFF" />
			</svg>
			BHD
		</span>

		<span
			class={[
				'font-black italic tracking-tighter text-white/95 leading-none',
				compact ? 'text-base' : 'text-xl'
			].join(' ')}
		>
			VISA
		</span>
	</div>
</div>
