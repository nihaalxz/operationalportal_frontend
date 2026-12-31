<script lang="ts">
	interface Props {
		isGroupVisa?: boolean | null;
		groupTotalCount?: number | null;
		groupSequence?: number | null;
		applicantCount?: number | null;
		class?: string;
	}

	let {
		isGroupVisa = false,
		groupTotalCount = null,
		groupSequence = null,
		applicantCount = null,
		class: className = ''
	}: Props = $props();

	const total = $derived(
		groupTotalCount && groupTotalCount > 1
			? groupTotalCount
			: applicantCount && applicantCount > 1
				? applicantCount
				: 0
	);

	const shouldShow = $derived(Boolean(isGroupVisa) || total > 1);

	const label = $derived.by(() => {
		if (groupSequence && groupTotalCount && groupTotalCount > 1) {
			return `Group ${groupSequence}/${groupTotalCount}`;
		}
		if (total > 1) {
			return `Group (${total})`;
		}
		return 'Group Visa';
	});
</script>

{#if shouldShow}
	<span
		class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border border-violet-500/35 bg-violet-500/12 text-violet-700 dark:text-violet-300 whitespace-nowrap {className}"
		title="Multiple / Group Visa entry submitted together"
	>
		<svg class="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
			<path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
		</svg>
		<span>{label}</span>
	</span>
{/if}
