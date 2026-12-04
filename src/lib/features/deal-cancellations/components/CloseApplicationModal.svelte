<script lang="ts">
	import StatusBadge from '$lib/components/StatusBadge.svelte';

	interface Props {
		open: boolean;
		title?: string;
		documentNumber?: string | null;
		customerName?: string | null;
		processingStatus?: string | null;
		isClosing: boolean;
		closeError?: string;
		onCancel: () => void;
		onConfirm: () => void;
	}

	let {
		open,
		title = 'Close Application',
		documentNumber,
		customerName,
		processingStatus,
		isClosing,
		closeError = '',
		onCancel,
		onConfirm
	}: Props = $props();
</script>

{#if open}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs" role="dialog" aria-modal="true">
		<div class="bg-background border border-border w-full max-w-md rounded-xl shadow-lg flex flex-col">
			<div class="flex items-center justify-between px-5 py-4 border-b border-border">
				<div class="flex items-center gap-2 text-foreground font-bold">
					<svg class="w-5 h-5 text-slate-600 dark:text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
					<h2 class="text-base">{title}</h2>
				</div>
				<button type="button" class="text-muted-foreground hover:text-foreground text-lg cursor-pointer" onclick={onCancel} aria-label="Close modal">&times;</button>
			</div>

			<div class="p-5 space-y-4">
				{#if closeError}
					<div class="p-3 text-xs rounded bg-destructive/10 text-destructive border border-destructive/20 font-medium" role="alert">{closeError}</div>
				{/if}

				<div class="p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-lg space-y-1.5 text-xs">
					<p class="font-bold text-amber-800 dark:text-amber-300">Are you sure you want to close this application?</p>
					<p class="text-muted-foreground leading-relaxed">
						Closing this application will mark the operational processing as completed. The entire user interface will be locked and all further edits, fee logs, and document changes will be disabled.
					</p>
				</div>

				<div class="space-y-2 text-xs">
					<div class="flex justify-between py-1 border-b border-border/50">
						<span class="text-muted-foreground">Document Number:</span>
						<span class="font-mono font-bold text-foreground">{documentNumber || 'N/A'}</span>
					</div>
					<div class="flex justify-between py-1 border-b border-border/50">
						<span class="text-muted-foreground">Customer:</span>
						<span class="font-semibold text-foreground">{customerName || 'N/A'}</span>
					</div>
					<div class="flex justify-between py-1">
						<span class="text-muted-foreground">Current Status:</span>
						<StatusBadge status={processingStatus || 'pending'} />
					</div>
				</div>
			</div>

			<div class="flex justify-end gap-2 px-5 py-3 border-t border-border bg-muted/15 rounded-b-xl">
				<button type="button" class="px-4 py-2 text-xs font-semibold border border-border bg-background hover:bg-muted text-foreground rounded-lg transition-colors cursor-pointer" onclick={onCancel} disabled={isClosing}>Cancel</button>
				<button type="button" class="px-4 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-lg transition-all flex items-center gap-1.5 shadow-xs cursor-pointer" onclick={onConfirm} disabled={isClosing}>
					{#if isClosing}
						<svg class="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg>
						Closing...
					{:else}
						<svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
						Confirm Close Application
					{/if}
				</button>
			</div>
		</div>
	</div>
{/if}
