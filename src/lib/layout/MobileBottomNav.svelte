<script lang="ts">
	import { page } from '$app/stores';
	import { authState, hasPermission, isOperationalAdmin, isReceptionist } from '$lib/stores/auth';
	import { getPendingCount } from '$lib/features/assignments/stores/assignment-store.svelte';
	import { getPendingDealCancelCount } from '$lib/features/deal-cancellations/stores/deal-cancel-store.svelte';
	import MobileMoreDrawer, { type MobileNavItem } from './MobileMoreDrawer.svelte';
	import { cn } from '$lib/utils';

	import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
	import Inbox from '@lucide/svelte/icons/inbox';
	import FileText from '@lucide/svelte/icons/file-text';
	import Calendar from '@lucide/svelte/icons/calendar';
	import Map from '@lucide/svelte/icons/map';
	import Users from '@lucide/svelte/icons/users';
	import Ban from '@lucide/svelte/icons/ban';
	import Eye from '@lucide/svelte/icons/eye';
	import Mail from '@lucide/svelte/icons/mail';
	import CalendarOff from '@lucide/svelte/icons/calendar-off';
	import User from '@lucide/svelte/icons/user';
	import MoreHorizontal from '@lucide/svelte/icons/more-horizontal';

	const MAX_DIRECT_TABS_WITH_MORE = 4;
	const MAX_TABS_WITHOUT_MORE = 5;

	let moreOpen = $state(false);

	const pendingCount = $derived(getPendingCount());
	const pendingDealCancelCount = $derived(getPendingDealCancelCount());

	const visibleNavItems = $derived<MobileNavItem[]>(
		[
			{
				href: '/dashboard',
				label: 'Dashboard',
				shortLabel: 'Home',
				icon: LayoutDashboard,
				always: true,
				receptionistAllowed: false
			},
			{
				href: '/pending-applications',
				label: 'Pending Applications',
				shortLabel: 'Pending',
				icon: Inbox,
				always: true,
				badge: pendingCount,
				badgeTone: 'amber' as const,
				receptionistAllowed: false
			},
			{
				href: '/visas',
				label: 'Visas',
				shortLabel: 'Visas',
				icon: FileText,
				permission: 'visas',
				receptionistAllowed: true
			},
			{
				href: '/vfs',
				label: 'VFS Appointments',
				shortLabel: 'VFS',
				icon: Calendar,
				permission: 'vfs',
				receptionistAllowed: true
			},
			{
				href: '/holidays',
				label: 'Holiday Packages',
				shortLabel: 'Holidays',
				icon: Map,
				permission: 'holidays',
				receptionistAllowed: true
			},
			{
				href: '/email',
				label: 'Email',
				shortLabel: 'Email',
				icon: Mail,
				always: true,
				receptionistAllowed: true
			},
			{
				href: '/leave-requests',
				label: 'Leave Request',
				shortLabel: 'Leave',
				icon: CalendarOff,
				always: true,
				receptionistAllowed: false
			},
			{
				href: '/operators',
				label: 'Operators & Workload',
				shortLabel: 'Staff',
				icon: Users,
				adminOnly: true,
				receptionistAllowed: false
			},
			{
				href: '/deal-cancellations',
				label: 'Deal Cancellations',
				shortLabel: 'Cancels',
				icon: Ban,
				adminOnly: true,
				badge: pendingDealCancelCount,
				badgeTone: 'rose' as const,
				receptionistAllowed: false
			},
			{
				href: '/view-history',
				label: 'View History',
				shortLabel: 'Views',
				icon: Eye,
				adminOnly: true,
				receptionistAllowed: false
			},
			{
				href: '/profile',
				label: 'Profile Settings',
				shortLabel: 'Profile',
				icon: User,
				always: true,
				receptionistAllowed: false
			}
		]
			.filter((item) => {
				if ($isReceptionist) return item.receptionistAllowed;
				return item.adminOnly ? $isOperationalAdmin : item.always || hasPermission(item.permission ?? '');
			})
			.map(({ href, label, shortLabel, icon, badge, badgeTone }) => ({
				href,
				label,
				shortLabel,
				icon,
				badge,
				badgeTone
			}))
	);

	const hasOverflow = $derived(visibleNavItems.length > MAX_TABS_WITHOUT_MORE);
	const primaryItems = $derived(
		hasOverflow ? visibleNavItems.slice(0, MAX_DIRECT_TABS_WITH_MORE) : visibleNavItems
	);
	const overflowItems = $derived(
		hasOverflow ? visibleNavItems.slice(MAX_DIRECT_TABS_WITH_MORE) : []
	);

	const overflowBadgeCount = $derived(
		overflowItems.reduce((sum, item) => sum + (item.badge && item.badge > 0 ? item.badge : 0), 0)
	);

	function isActive(href: string): boolean {
		if (href === '/dashboard') {
			return $page.url.pathname === '/dashboard';
		}
		return $page.url.pathname === href || $page.url.pathname.startsWith(href + '/');
	}

	const isMoreActive = $derived(moreOpen || overflowItems.some((item) => isActive(item.href)));

	const activeColorClass = $derived(
		$isOperationalAdmin
			? 'text-rose-600 dark:text-rose-400 font-semibold'
			: 'text-primary font-semibold'
	);

	const activePillClass = $derived(
		$isOperationalAdmin ? 'bg-rose-500/12 dark:bg-rose-500/20' : 'bg-primary/12'
	);
</script>

{#if $authState.isAuthenticated}
	<div
		class="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card/95 backdrop-blur-md lg:hidden shadow-lg select-none"
		style="padding-bottom: env(safe-area-inset-bottom);"
	>
		<nav
			class="flex items-stretch justify-around h-16 max-w-lg mx-auto px-2 gap-1"
			aria-label="Mobile Navigation"
		>
			{#each primaryItems as item (item.href)}
				{@const active = isActive(item.href)}
				{@const Icon = item.icon}
				<a
					href={item.href}
					class={cn(
						'flex flex-col items-center justify-center flex-1 min-w-0 px-1 gap-0.5 transition-colors duration-150 text-center touch-manipulation rounded-xl my-1',
						active ? activeColorClass : 'text-muted-foreground hover:text-foreground'
					)}
					aria-label={item.label}
					aria-current={active ? 'page' : undefined}
				>
					<div class={cn('relative flex items-center justify-center px-3 py-1 rounded-full transition-colors', active && activePillClass)}>
						<Icon class="h-5 w-5 shrink-0" />
						{#if item.badge && item.badge > 0}
							<span
								class={cn(
									'absolute -top-0.5 right-1 h-4 min-w-4 px-1 flex items-center justify-center rounded-full text-[9px] font-bold text-white leading-none shadow-2xs',
									item.badgeTone === 'amber' ? 'bg-amber-500' : 'bg-rose-600'
								)}
							>
								{item.badge > 99 ? '99+' : item.badge}
							</span>
						{/if}
					</div>
					<span class="text-[11px] leading-tight tracking-tight truncate max-w-full">
						{item.shortLabel}
					</span>
				</a>
			{/each}

			{#if hasOverflow}
				<button
					type="button"
					onclick={() => (moreOpen = true)}
					class={cn(
						'flex flex-col items-center justify-center flex-1 min-w-0 px-1 gap-0.5 transition-colors duration-150 text-center touch-manipulation bg-transparent border-0 cursor-pointer rounded-xl my-1',
						isMoreActive ? activeColorClass : 'text-muted-foreground hover:text-foreground'
					)}
					aria-label="Open More Navigation"
					aria-expanded={moreOpen}
				>
					<div class={cn('relative flex items-center justify-center px-3 py-1 rounded-full transition-colors', isMoreActive && activePillClass)}>
						<MoreHorizontal class="h-5 w-5 shrink-0" />
						{#if overflowBadgeCount > 0}
							<span
								class="absolute -top-0.5 right-1 h-4 min-w-4 px-1 flex items-center justify-center rounded-full text-[9px] font-bold bg-rose-600 text-white leading-none shadow-2xs"
							>
								{overflowBadgeCount > 99 ? '99+' : overflowBadgeCount}
							</span>
						{/if}
					</div>
					<span class="text-[11px] leading-tight tracking-tight truncate max-w-full">
						More
					</span>
				</button>
			{/if}
		</nav>
	</div>

	{#if hasOverflow}
		<MobileMoreDrawer bind:open={moreOpen} items={overflowItems} {isActive} />
	{/if}
{/if}
