<script lang="ts">
	import type { Component } from 'svelte';
	import { goto } from '$app/navigation';
	import { authState, isOperationalAdmin, isReceptionist, logout } from '$lib/stores/auth';
	import * as Sheet from '$lib/components/ui/sheet';
	import { Button } from '$lib/components/ui/button';
	import LogOut from '@lucide/svelte/icons/log-out';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { cn } from '$lib/utils';

	export interface MobileNavItem {
		href: string;
		label: string;
		shortLabel: string;
		icon: Component<any>;
		badge?: number;
		badgeTone?: 'amber' | 'rose';
	}

	interface Props {
		open: boolean;
		items: MobileNavItem[];
		isActive: (href: string) => boolean;
	}

	let { open = $bindable(false), items, isActive }: Props = $props();

	function closeDrawer() {
		open = false;
	}

	async function handleLogout() {
		closeDrawer();
		await logout();
		goto('/login');
	}

	const userInitials = $derived(() => {
		const name = $authState.user?.name ?? '';
		return (
			name
				.split(' ')
				.map((w) => w[0])
				.slice(0, 2)
				.join('')
				.toUpperCase() || 'OP'
		);
	});

	const roleLabel = $derived(
		$isReceptionist
			? 'Receptionist'
			: $isOperationalAdmin
				? 'Operations Admin'
				: ($authState.user?.userType || 'Operator').replace(/_/g, ' ')
	);
</script>

<Sheet.Root bind:open>
	<Sheet.Content
		side="bottom"
		class="rounded-t-3xl border-t border-border bg-card px-5 pt-2 max-h-[85dvh] overflow-y-auto"
		style="padding-bottom: max(1.5rem, calc(env(safe-area-inset-bottom) + 1rem));"
	>
		<!-- Drag Handle -->
		<div class="mx-auto my-1.5 h-1.5 w-12 rounded-full bg-muted-foreground/25"></div>

		<Sheet.Header class="text-left pb-3 border-b border-border pr-8">
			<Sheet.Title class="text-base font-bold text-foreground">More Navigation</Sheet.Title>
			<Sheet.Description class="text-xs text-muted-foreground">
				Access additional portal modules, requests, and account settings
			</Sheet.Description>
		</Sheet.Header>

		<!-- User Profile Card -->
		<div class="flex items-center gap-3 p-3.5 rounded-2xl bg-muted/40 border border-border/60">
			{#if $authState.user?.avatarUrl}
				<img
					src={$authState.user.avatarUrl}
					alt={$authState.user.name}
					class={cn(
						'h-11 w-11 rounded-full object-cover shrink-0 border',
						$isOperationalAdmin ? 'border-rose-500/40' : 'border-primary/25'
					)}
				/>
			{:else}
				<div
					class={cn(
						'h-11 w-11 rounded-full flex items-center justify-center font-bold text-sm shrink-0 border',
						$isOperationalAdmin
							? 'bg-[#be123c]/15 text-[#be123c] dark:bg-rose-500/20 dark:text-rose-300 border-[#be123c]/25'
							: 'bg-primary/15 text-primary border-primary/20'
					)}
				>
					{userInitials()}
				</div>
			{/if}
			<div class="flex-1 min-w-0">
				<div class="text-sm font-semibold text-foreground truncate">
					{$authState.user?.name ?? 'User'}
				</div>
				<div class="text-[11px] font-medium text-muted-foreground capitalize truncate">
					{roleLabel}
				</div>
				{#if $authState.user?.email}
					<div class="text-[11px] text-muted-foreground/75 truncate">
						{$authState.user.email}
					</div>
				{/if}
			</div>
		</div>

		<!-- Overflow Navigation Links -->
		<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
			{#each items as item (item.href)}
				{@const active = isActive(item.href)}
				{@const Icon = item.icon}
				<a
					href={item.href}
					onclick={closeDrawer}
					class={cn(
						'flex items-center gap-3 px-3.5 py-3 rounded-2xl border text-sm font-medium transition-colors touch-manipulation',
						active
							? $isOperationalAdmin
								? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30 font-semibold'
								: 'bg-primary/10 text-primary border-primary/25 font-semibold'
							: 'bg-background/60 border-border/60 text-foreground hover:bg-muted/60'
					)}
				>
					<div
						class={cn(
							'p-2 rounded-xl border shrink-0',
							active
								? $isOperationalAdmin
									? 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-300'
									: 'bg-primary/15 border-primary/25 text-primary'
								: 'bg-card border-border text-muted-foreground'
						)}
					>
						<Icon class="h-4.5 w-4.5 shrink-0" />
					</div>
					<span class="flex-1 truncate">{item.label}</span>
					{#if item.badge && item.badge > 0}
						<span
							class={cn(
								'px-2 py-0.5 rounded-full text-[11px] font-bold text-white shrink-0',
								item.badgeTone === 'amber' ? 'bg-amber-500' : 'bg-rose-600'
							)}
						>
							{item.badge}
						</span>
					{/if}
					<ChevronRight class="h-4 w-4 text-muted-foreground/60 shrink-0" />
				</a>
			{/each}
		</div>

		<!-- Sign Out -->
		<div class="pt-2 border-t border-border">
			<Button
				onclick={handleLogout}
				variant="destructive"
				size="lg"
				class="w-full h-11 rounded-2xl font-semibold gap-2 cursor-pointer touch-manipulation"
			>
				<LogOut class="h-4 w-4" />
				<span>Sign Out</span>
			</Button>
		</div>
	</Sheet.Content>
</Sheet.Root>
