<script lang="ts">
	import { tick } from 'svelte';
	import { cn } from '$lib/utils';
	import Search from '@lucide/svelte/icons/search';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';

	export interface SupplierOption {
		id: number;
		name: string;
		code?: string;
		categories?: string[];
	}

	interface Props {
		id?: string;
		value?: number | undefined;
		suppliers: SupplierOption[];
		placeholder?: string;
		showCategories?: boolean;
		disabled?: boolean;
		class?: string;
	}

	let {
		id,
		value = $bindable<number | undefined>(undefined),
		suppliers = [],
		placeholder = '-- Select Supplier --',
		showCategories = false,
		disabled = false,
		class: className = ''
	}: Props = $props();

	let isOpen = $state(false);
	let searchQuery = $state('');
	let activeIndex = $state(0);
	let containerEl = $state<HTMLDivElement | null>(null);
	let searchInputEl = $state<HTMLInputElement | null>(null);

	function formatLabel(supp: SupplierOption): string {
		const codePart = supp.code ? ` (${supp.code})` : '';
		const catPart =
			showCategories && supp.categories && supp.categories.length > 0
				? ` [${supp.categories.join(', ')}]`
				: '';
		return `${supp.name}${codePart}${catPart}`;
	}

	const selectedSupplier = $derived(
		value !== undefined ? suppliers.find((s) => s.id === value) ?? null : null
	);

	const filteredOptions = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return suppliers;
		return suppliers.filter((s) => {
			const name = (s.name || '').toLowerCase();
			const code = (s.code || '').toLowerCase();
			const cats = (s.categories || []).join(' ').toLowerCase();
			return name.includes(q) || code.includes(q) || cats.includes(q);
		});
	});

	async function openDropdown() {
		if (disabled) return;
		isOpen = true;
		searchQuery = '';
		const selectedIdx = value !== undefined ? suppliers.findIndex((s) => s.id === value) : -1;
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

	function selectOption(supp: SupplierOption | undefined) {
		value = supp?.id;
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
		<span class={cn('truncate', !selectedSupplier && 'text-muted-foreground font-normal')}>
			{selectedSupplier ? formatLabel(selectedSupplier) : placeholder}
		</span>
		<ChevronDown class={cn('w-3.5 h-3.5 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
	</button>

	{#if isOpen}
		<div
			class="absolute left-0 right-0 z-50 mt-1 rounded-lg border border-border bg-popover text-popover-foreground shadow-lg overflow-hidden"
			role="listbox"
		>
			<!-- Search input -->
			<div class="flex items-center gap-1.5 border-b border-border bg-muted/30 px-2.5 py-1.5">
				<Search class="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
				<input
					bind:this={searchInputEl}
					type="text"
					bind:value={searchQuery}
					onkeydown={handleSearchKeydown}
					placeholder="Search supplier by name or code..."
					class="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none"
					aria-label="Search suppliers"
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

			<!-- Options list -->
			<div class="max-h-56 overflow-y-auto py-1">
				{#if filteredOptions.length === 0}
					<div class="px-3 py-4 text-center text-xs text-muted-foreground">
						No suppliers matching "{searchQuery}"
					</div>
				{:else}
					{#each filteredOptions as supp, idx (supp.id)}
						{@const isSelected = supp.id === value}
						{@const isActive = idx === activeIndex}
						<button
							type="button"
							role="option"
							aria-selected={isSelected}
							onclick={() => selectOption(supp)}
							onmouseenter={() => (activeIndex = idx)}
							class={cn(
								'w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer',
								isSelected
									? 'bg-primary/10 text-primary font-semibold'
									: isActive
										? 'bg-muted text-foreground'
										: 'text-foreground hover:bg-muted/60'
							)}
						>
							<span class="truncate">{formatLabel(supp)}</span>
							{#if isSelected}
								<Check class="w-3.5 h-3.5 shrink-0 text-primary" />
							{/if}
						</button>
					{/each}
				{/if}
			</div>
		</div>
	{/if}
</div>
