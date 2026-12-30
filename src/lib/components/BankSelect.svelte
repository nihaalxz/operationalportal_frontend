<script lang="ts">
	import { tick } from 'svelte';
	import { cn } from '$lib/utils';
	import Search from '@lucide/svelte/icons/search';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import X from '@lucide/svelte/icons/x';
	import BankCreditCard from './BankCreditCard.svelte';

	export interface BankOption {
		id: number;
		bankName: string;
		accountNumber: string;
		currentBalance: number;
	}

	interface Props {
		id?: string;
		value?: number | undefined;
		banks: BankOption[];
		placeholder?: string;
		disabled?: boolean;
		class?: string;
	}

	let {
		id,
		value = $bindable<number | undefined>(undefined),
		banks = [],
		placeholder = '-- Select Bank Account --',
		disabled = false,
		class: className = ''
	}: Props = $props();

	let isOpen = $state(false);
	let searchQuery = $state('');
	let activeIndex = $state(0);
	let containerEl = $state<HTMLDivElement | null>(null);
	let searchInputEl = $state<HTMLInputElement | null>(null);

	function formatLabel(bank: BankOption): string {
		const acct = bank.accountNumber ? ` (${bank.accountNumber})` : '';
		return `${bank.bankName}${acct} — Bal: ${Number(bank.currentBalance ?? 0).toFixed(3)} BHD`;
	}

	const selectedBank = $derived(
		value !== undefined ? banks.find((b) => b.id === value) ?? null : null
	);

	const filteredOptions = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return banks;
		return banks.filter((b) => {
			const name = (b.bankName || '').toLowerCase();
			const acct = (b.accountNumber || '').toLowerCase();
			return name.includes(q) || acct.includes(q);
		});
	});

	async function openDropdown() {
		if (disabled) return;
		isOpen = true;
		searchQuery = '';
		const selectedIdx = value !== undefined ? banks.findIndex((b) => b.id === value) : -1;
		activeIndex = selectedIdx >= 0 ? selectedIdx : 0;
		await tick();
		searchInputEl?.focus();
	}

	function closeDropdown() {
		isOpen = false;
		searchQuery = '';
	}

	function toggleDropdown() {
		if (isOpen) {
			closeDropdown();
		} else {
			void openDropdown();
		}
	}

	function selectOption(bank: BankOption | undefined) {
		value = bank?.id;
		closeDropdown();
	}

	function handleWindowClick(e: MouseEvent) {
		if (!isOpen || !containerEl) return;
		if (!containerEl.contains(e.target as Node)) {
			closeDropdown();
		}
	}

	function handleSearchKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			closeDropdown();
			return;
		}
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			if (filteredOptions.length > 0) {
				activeIndex = (activeIndex + 1) % filteredOptions.length;
			}
			return;
		}
		if (e.key === 'ArrowUp') {
			e.preventDefault();
			if (filteredOptions.length > 0) {
				activeIndex = (activeIndex - 1 + filteredOptions.length) % filteredOptions.length;
			}
			return;
		}
		if (e.key === 'Enter') {
			e.preventDefault();
			const chosen = filteredOptions[activeIndex];
			if (chosen) {
				selectOption(chosen);
			}
		}
	}

	$effect(() => {
		if (activeIndex >= filteredOptions.length) {
			activeIndex = Math.max(0, filteredOptions.length - 1);
		}
	});
</script>

<svelte:window onclick={handleWindowClick} />

<div bind:this={containerEl} class="relative w-full">
	<button
		{id}
		type="button"
		{disabled}
		onclick={toggleDropdown}
		aria-haspopup="listbox"
		aria-expanded={isOpen}
		class={cn(
			'w-full px-2.5 py-2 text-xs border border-border rounded-md bg-background text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary font-semibold flex items-center justify-between gap-2 text-left cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
			className
		)}
	>
		<span class={cn('truncate', !selectedBank && 'text-muted-foreground font-normal')}>
			{selectedBank ? formatLabel(selectedBank) : placeholder}
		</span>
		<ChevronDown class={cn('w-3.5 h-3.5 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
	</button>

	{#if isOpen}
		<div
			class="absolute left-0 right-0 z-50 mt-1 rounded-lg border border-border bg-popover text-popover-foreground shadow-lg overflow-hidden"
			role="listbox"
		>
			<div class="flex items-center gap-1.5 border-b border-border bg-muted/30 px-2.5 py-1.5">
				<Search class="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
				<input
					bind:this={searchInputEl}
					type="text"
					bind:value={searchQuery}
					onkeydown={handleSearchKeydown}
					placeholder="Search bank name or account #..."
					class="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none"
					aria-label="Search bank accounts"
				/>
				{#if searchQuery}
					<button
						type="button"
						onclick={() => {
							searchQuery = '';
							searchInputEl?.focus();
						}}
						class="text-muted-foreground hover:text-foreground p-0.5 rounded cursor-pointer"
						aria-label="Clear search"
					>
						<X class="w-3 h-3" />
					</button>
				{/if}
			</div>

			<div class="max-h-80 overflow-y-auto p-2.5">
				{#if filteredOptions.length === 0}
					<div class="px-3 py-4 text-center text-xs text-muted-foreground">
						{banks.length === 0 ? 'No bank accounts enabled for Operations Portal.' : `No bank accounts matching "${searchQuery}"`}
					</div>
				{:else}
					<div class="grid grid-cols-2 gap-2.5">
						{#each filteredOptions as bank, idx (bank.id)}
							{@const isSelected = bank.id === value}
							{@const isActive = idx === activeIndex}
							<button
								type="button"
								role="option"
								aria-selected={isSelected}
								onclick={() => selectOption(bank)}
								onmouseenter={() => (activeIndex = idx)}
								class={cn(
									'w-full text-left rounded-xl transition-transform cursor-pointer focus:outline-hidden',
									isActive && !isSelected && 'ring-2 ring-primary/60 ring-offset-1',
									'hover:scale-[1.015]'
								)}
							>
								<BankCreditCard {bank} compact selected={isSelected} />
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>
