<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { authState, hasPermission, isOperationalAdmin, isReceptionist, logout } from '$lib/stores/auth';
	import { getPendingCount } from '$lib/features/assignments/stores/assignment-store.svelte';
	import { getPendingDealCancelCount } from '$lib/features/deal-cancellations/stores/deal-cancel-store.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { cn } from '$lib/utils';

	import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
	import Inbox from '@lucide/svelte/icons/inbox';
	import FileText from '@lucide/svelte/icons/file-text';
	import Calendar from '@lucide/svelte/icons/calendar';
	import Map from '@lucide/svelte/icons/map';
	import Users from '@lucide/svelte/icons/users';
	import Ban from '@lucide/svelte/icons/ban';
	import Eye from '@lucide/svelte/icons/eye';
	import Bot from '@lucide/svelte/icons/bot';
	import Mail from '@lucide/svelte/icons/mail';
	import CalendarOff from '@lucide/svelte/icons/calendar-off';
	import User from '@lucide/svelte/icons/user';
	import LogOut from '@lucide/svelte/icons/log-out';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let { collapsed = $bindable(false) } = $props();

	const SIDEBAR_STORAGE_KEY = 'txops_sidebar_collapsed';

	onMount(() => {
		try {
			collapsed = localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
		} catch {
			// Ignore storage access errors
		}
	});

	function toggleCollapse() {
		collapsed = !collapsed;
		try {
			localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
		} catch {
			// Ignore storage access errors
		}
	}

	const pendingApplicationsCount = $derived(getPendingCount());
	const pendingDealCancelCount = $derived(getPendingDealCancelCount());

	const navItems = $derived(
		[
			{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, always: true, receptionistAllowed: false },
			{
				href: '/pending-applications',
				label: 'Pending Applications',
				icon: Inbox,
				always: true,
				badge: pendingApplicationsCount,
				receptionistAllowed: false
			},
			{ href: '/visas', label: 'Visas', icon: FileText, permission: 'visas', receptionistAllowed: true },
			{ href: '/vfs', label: 'VFS Appointments', icon: Calendar, permission: 'vfs', receptionistAllowed: true },
			{ href: '/holidays', label: 'Holiday Packages', icon: Map, permission: 'holidays', receptionistAllowed: true },
			{ href: '/email', label: 'Email', icon: Mail, always: true, receptionistAllowed: true },
			{ href: '/leave-requests', label: 'Leave Request', icon: CalendarOff, always: true, receptionistAllowed: true },
			{ href: '/operators', label: 'Operators & Workload', icon: Users, adminOnly: true, receptionistAllowed: false },
			{
				href: '/deal-cancellations',
				label: 'Deal Cancellations',
				icon: Ban,
				adminOnly: true,
				badge: pendingDealCancelCount,
				receptionistAllowed: false
			},
			{
				href: '/view-history',
				label: 'View History',
				icon: Eye,
				adminOnly: true,
				receptionistAllowed: false
			},
			{
				href: '/ai-agent',
				label: 'AI Agent',
				icon: Bot,
				adminOnly: true,
				receptionistAllowed: false
			},
			{
				href: '/profile',
				label: 'Profile Settings',
				icon: User,
				always: true,
				receptionistAllowed: false
			}
		].filter((item) => {
			if ($isReceptionist) return item.receptionistAllowed;
			return item.adminOnly ? $isOperationalAdmin : item.always || hasPermission(item.permission ?? '');
		})
	);

	function isActive(href: string): boolean {
		if (href === '/dashboard') {
			return $page.url.pathname === '/dashboard';
		}
		return $page.url.pathname === href || $page.url.pathname.startsWith(href + '/');
	}

	async function handleLogout() {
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
</script>

<Tooltip.Provider delayDuration={150}>
<aside
	class={cn(
		'flex flex-col h-full shrink-0 transition-all duration-300 select-none relative z-50',
		$isOperationalAdmin
			? 'bg-[#1e0710] border-r border-[#3f1020] text-[#fed7e2]'
			: 'bg-slate-900 border-r border-slate-800 text-slate-200',
		collapsed ? 'w-16' : 'w-64'
	)}
>
	<!-- Collapse / Expand Toggle -->
	<button
		type="button"
		onclick={toggleCollapse}
		title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
		aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
		class={cn(
			'hidden lg:flex items-center justify-center absolute -right-3.5 top-5 z-50 h-7 w-7 rounded-full border shadow-sm transition-colors cursor-pointer',
			$isOperationalAdmin
				? 'bg-[#1e0710] border-[#5a1830] text-rose-200 hover:text-white hover:bg-[#380e1e]'
				: 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800'
		)}
	>
		{#if collapsed}
			<ChevronRight class="h-3.5 w-3.5" />
		{:else}
			<ChevronLeft class="h-3.5 w-3.5" />
		{/if}
	</button>
	<!-- Brand / Logo Area -->
	<div
		class={cn(
			'flex items-center gap-3 px-4 h-16 overflow-hidden',
			$isOperationalAdmin
				? 'border-b border-[#3f1020] bg-[#16050b]'
				: 'border-b border-slate-800 bg-slate-900/90'
		)}
	>
		{#if collapsed}
			<a
				href={$isReceptionist ? '/visas' : '/dashboard'}
				class={cn(
					'w-9 h-9 bg-white flex items-center justify-center rounded-lg shadow-sm overflow-hidden p-1 transition-colors shrink-0 mx-auto',
					$isOperationalAdmin
						? 'border border-[#5a1830] hover:border-rose-400'
						: 'border border-slate-700 hover:border-sky-400'
				)}
				title={$isReceptionist ? 'Texas Travels Reception' : 'Texas Travels Operations'}
			>
				<img
					src="https://admin.texastravelsbh.com/assets/images/texas-logo.png"
					class="w-full h-full object-contain"
					alt="Texas Travels"
				/>
			</a>
		{:else}
			<a href={$isReceptionist ? '/visas' : '/dashboard'} class="flex items-center gap-2.5 outline-none group shrink-0">
				<div
					class={cn(
						'h-9 bg-white flex items-center justify-center rounded-lg shadow-sm overflow-hidden p-1 px-1.5 shrink-0',
						$isOperationalAdmin ? 'border border-[#5a1830]' : 'border border-slate-700'
					)}
				>
					<img
						src="https://admin.texastravelsbh.com/assets/images/texas-logo.png"
						class="h-7 w-auto object-contain"
						alt="Texas Travels"
					/>
				</div>
				<div class="flex flex-col transition-opacity duration-200">
					<span
						class={cn(
							'font-bold text-sm tracking-tight text-white whitespace-nowrap transition-colors',
							$isOperationalAdmin ? 'group-hover:text-rose-300' : 'group-hover:text-sky-400'
						)}
					>
						Texas Travels
					</span>
					{#if $isReceptionist}
						<span
							class="text-[9px] uppercase tracking-wider font-semibold text-sky-400 leading-none mt-0.5"
						>
							Operations
						</span>
					{:else if $isOperationalAdmin}
						<span
							class="text-[9px] uppercase tracking-wider font-bold text-rose-300 leading-none mt-0.5"
						>
							Operations Admin
						</span>
					{:else}
						<span
							class="text-[9px] uppercase tracking-wider font-semibold text-sky-400 leading-none mt-0.5"
						>
							Operations
						</span>
					{/if}
				</div>
			</a>
		{/if}
	</div>

	<!-- Navigation Scroll Container -->
	<nav class="flex-1 overflow-y-auto px-2 py-4 space-y-1">
		{#each navItems as item (item.href)}
			{#if collapsed}
				<Tooltip.Root>
					<Tooltip.Trigger class="w-full">
						<a
							href={item.href}
							class={cn(
								'w-full flex items-center justify-center h-10 rounded-lg transition-colors relative',
								$isOperationalAdmin
									? 'text-white hover:bg-[#380e1e]'
									: 'text-slate-400 hover:text-white hover:bg-slate-800/80',
								isActive(item.href) && (
									$isOperationalAdmin
										? 'bg-rose-500/30 text-white font-semibold shadow-xs'
										: 'bg-sky-500/20 text-sky-400 font-semibold shadow-xs'
								)
							)}
							aria-label={item.label}
						>
							<item.icon class={cn('h-4.5 w-4.5 shrink-0', $isOperationalAdmin && 'text-white')} />
							{#if item.badge && item.badge > 0}
								<span
									class={cn(
										'absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-white ring-2',
										$isOperationalAdmin ? 'ring-[#1e0710]' : 'ring-slate-900'
									)}
								></span>
							{/if}
						</a>
					</Tooltip.Trigger>
					<Tooltip.Content side="right" class="flex items-center gap-2">
						<span>{item.label}</span>
						{#if item.badge && item.badge > 0}
							<span
								class={cn(
									'min-w-5 h-5 px-1.5 flex items-center justify-center text-[10px] font-bold rounded-full shadow-xs',
									$isOperationalAdmin
										? 'bg-rose-500 text-white'
										: 'bg-white text-slate-900'
								)}
							>
								{item.badge}
							</span>
						{/if}
					</Tooltip.Content>
				</Tooltip.Root>
			{:else}
				<a
					href={item.href}
					class={cn(
						'flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs transition-colors',
						isActive(item.href)
							? (
								$isOperationalAdmin
									? 'bg-rose-500/30 text-white font-bold border-l-2 border-rose-400'
									: 'bg-sky-500/15 text-sky-400 font-semibold border-l-2 border-sky-400'
							)
							: (
								$isOperationalAdmin
									? 'text-white hover:bg-[#380e1e]/80 font-medium'
									: 'text-slate-400 hover:text-white hover:bg-slate-800/60 font-medium'
							)
					)}
				>
					<item.icon class={cn('h-4 w-4 shrink-0', $isOperationalAdmin && 'text-white')} />
					<span class={cn('flex-1 truncate', $isOperationalAdmin && 'text-white')}>{item.label}</span>
					{#if item.badge && item.badge > 0}
						<span
							class={cn(
								'min-w-5 h-5 px-1.5 flex items-center justify-center text-[10px] font-bold rounded-full shadow-xs',
								$isOperationalAdmin
									? 'bg-rose-500 text-white'
									: 'bg-white text-slate-900'
							)}
						>
							{item.badge}
						</span>
					{/if}
				</a>
			{/if}
		{/each}
	</nav>

	<!-- User / Session Footer -->
	<div
		class={cn(
			'p-3',
			$isOperationalAdmin
				? 'border-t border-[#3f1020] bg-[#14040a]'
				: 'border-t border-slate-800 bg-slate-950/40'
		)}
	>
		{#if collapsed}
			<Tooltip.Root>
				<Tooltip.Trigger class="w-full">
					<button
						onclick={handleLogout}
						class="w-full h-10 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 flex items-center justify-center cursor-pointer transition-colors"
						aria-label="Sign Out"
					>
						<LogOut class="h-4 w-4" />
					</button>
				</Tooltip.Trigger>
				<Tooltip.Content side="right">Sign Out</Tooltip.Content>
			</Tooltip.Root>
		{:else}
			<div class="flex items-center justify-between gap-2">
				{#if $isReceptionist}
					<div class="flex items-center gap-2 overflow-hidden">
						<div
							class="h-8 w-8 rounded-full bg-sky-500/20 text-sky-300 flex items-center justify-center font-bold text-xs shrink-0 border border-sky-500/30"
						>
							{userInitials()}
						</div>
						<div class="flex flex-col overflow-hidden text-left">
							<span class="text-xs font-semibold text-white truncate">
								{$authState.user?.name ?? 'Receptionist'}
							</span>
							<span class="text-[10px] text-slate-400 truncate capitalize">
								Receptionist
							</span>
						</div>
					</div>
				{:else}
					<a
						href="/profile"
						class="flex items-center gap-2 overflow-hidden hover:opacity-90 transition-opacity outline-none"
					>
						{#if $authState.user?.avatarUrl}
							<img
								src={$authState.user.avatarUrl}
								class={cn(
									'h-8 w-8 rounded-full object-cover shrink-0 border',
									$isOperationalAdmin ? 'border-rose-400/30' : 'border-sky-500/30'
								)}
								alt="Profile Avatar"
							/>
						{:else}
							<div
								class={cn(
									'h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 border',
									$isOperationalAdmin
										? 'bg-rose-500/20 text-rose-200 border-rose-400/40'
										: 'bg-sky-500/20 text-sky-300 border-sky-500/30'
								)}
							>
								{userInitials()}
							</div>
						{/if}
						<div class="flex flex-col overflow-hidden text-left">
							<span class="text-xs font-semibold text-white truncate">
								{$authState.user?.name ?? 'User'}
							</span>
							{#if $isOperationalAdmin}
								<span class="inline-flex items-center text-[9px] font-bold text-rose-300 bg-rose-500/20 px-1.5 py-0.2 rounded border border-rose-400/30 w-fit mt-0.5">
									Operations Admin
								</span>
							{:else}
								<span class="text-[10px] text-slate-400 truncate capitalize">
									{($authState.user?.userType || '').replace(/_/g, ' ')}
								</span>
							{/if}
						</div>
					</a>
				{/if}
				<Button
					onclick={handleLogout}
					variant="ghost"
					size="icon"
					class={cn(
						'h-8 w-8 hover:text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0',
						$isOperationalAdmin ? 'text-rose-200/60' : 'text-slate-400'
					)}
					title="Sign out"
				>
					<LogOut class="h-4 w-4" />
				</Button>
			</div>
		{/if}
	</div>
</aside>
</Tooltip.Provider>

