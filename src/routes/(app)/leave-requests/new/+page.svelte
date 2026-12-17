<script lang="ts">
	import { goto } from '$app/navigation';
	import AlertCircle from '@lucide/svelte/icons/alert-circle';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import FileText from '@lucide/svelte/icons/file-text';
	import Loader2 from '@lucide/svelte/icons/loader-2';
	import Save from '@lucide/svelte/icons/save';
	import Upload from '@lucide/svelte/icons/upload';
	import X from '@lucide/svelte/icons/x';
	import { submitLeaveRequest } from '$lib/features/leave/api/leave-api';

	const today = new Date().toISOString().slice(0, 10);

	let leaveType = $state<'medical' | 'non_medical'>('medical');
	let durationType = $state<'half_day' | 'full_day' | 'custom'>('full_day');
	let halfDaySession = $state<'morning' | 'afternoon'>('morning');
	let startDate = $state(today);
	let endDate = $state(today);
	let totalDays = $state('1');
	let description = $state('');
	let proofFiles = $state<File[]>([]);

	let submitting = $state(false);
	let submitError = $state('');

	const computedDaysLabel = $derived.by(() => {
		if (durationType === 'half_day') return `0.5 day (${halfDaySession})`;
		if (durationType === 'full_day') return '1 day (Full Day)';
		return `${totalDays || '1'} day(s)`;
	});

	function syncDaysFromDates() {
		if (durationType !== 'custom' || !startDate || !endDate) return;
		const s = new Date(startDate);
		const e = new Date(endDate);
		if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && e >= s) {
			totalDays = String(Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1);
		}
	}

	function onProofSelect(e: Event & { currentTarget: HTMLInputElement }) {
		const picked = Array.from(e.currentTarget.files ?? []);
		proofFiles = [...proofFiles, ...picked];
		e.currentTarget.value = '';
	}

	function formatFileSize(bytes: number): string {
		if (bytes < 1024) return `${bytes} B`;
		if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!description.trim()) {
			submitError = 'Please enter a leave description.';
			return;
		}

		submitting = true;
		submitError = '';

		try {
			const fd = new FormData();
			fd.set('leaveType', leaveType);
			fd.set('durationType', durationType);
			if (durationType === 'half_day') fd.set('halfDaySession', halfDaySession);
			fd.set('startDate', startDate);
			fd.set('endDate', durationType === 'custom' ? endDate : startDate);
			fd.set('totalDays', durationType === 'half_day' ? '0.5' : durationType === 'full_day' ? '1' : totalDays);
			fd.set('description', description.trim());
			for (const f of proofFiles) fd.append('proofs', f);

			const created = await submitLeaveRequest(fd);
			if (created?.id) {
				goto(`/leave-requests/${created.id}`);
			} else {
				goto('/leave-requests');
			}
		} catch (err: any) {
			submitError = err?.detail || err?.message || err?.title || 'Failed to submit leave request.';
		} finally {
			submitting = false;
		}
	}
</script>

<svelte:head>
	<title>New Leave Request — Texas Operational Portal</title>
</svelte:head>

<div class="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
	<!-- Header -->
	<div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-5 border-b border-border">
		<div class="space-y-1">
			<h1 class="text-2xl font-bold tracking-tight text-foreground">New Leave Request</h1>
			<p class="text-xs text-muted-foreground">Apply for medical or non-medical leave with optional supporting proof.</p>
		</div>
		<button
			type="button"
			onclick={() => goto('/leave-requests')}
			class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-foreground bg-card hover:bg-muted border border-border rounded-lg transition-colors shadow-xs cursor-pointer"
		>
			<ChevronLeft class="h-4 w-4" />
			<span>Back to List</span>
		</button>
	</div>

	<form onsubmit={handleSubmit} class="w-full space-y-6">
		{#if submitError}
			<div class="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive px-4 py-3 text-xs font-medium" role="alert">
				<AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
				<div>
					<p class="font-bold">Submission Error</p>
					<p class="mt-0.5">{submitError}</p>
				</div>
			</div>
		{/if}

		<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
			<!-- Left Column: Leave Details -->
			<div class="lg:col-span-2 space-y-6">
				<div class="bg-card border border-border rounded-xl p-6 shadow-xs space-y-5">
					<div class="border-b border-border pb-3">
						<h2 class="text-xs font-bold text-foreground uppercase tracking-wider">Leave Request Information</h2>
						<p class="text-xs text-muted-foreground mt-1">Specify leave type, duration, dates, and description for HR review.</p>
					</div>

					<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
						<div class="space-y-1.5">
							<label for="leaveTypeSelect" class="text-xs font-semibold text-muted-foreground block">Leave Type *</label>
							<select
								id="leaveTypeSelect"
								bind:value={leaveType}
								class="w-full h-9 text-xs bg-background border border-border rounded-lg px-3 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
							>
								<option value="medical">Medical</option>
								<option value="non_medical">Non-Medical</option>
							</select>
						</div>

						<div class="space-y-1.5">
							<label for="durationTypeSelect" class="text-xs font-semibold text-muted-foreground block">Duration *</label>
							<select
								id="durationTypeSelect"
								bind:value={durationType}
								onchange={syncDaysFromDates}
								class="w-full h-9 text-xs bg-background border border-border rounded-lg px-3 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
							>
								<option value="half_day">Half Day</option>
								<option value="full_day">Full Day</option>
								<option value="custom">Custom</option>
							</select>
						</div>
					</div>

					<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
						<div class="space-y-1.5 {durationType === 'full_day' ? 'sm:col-span-2' : ''}">
							<label for="startDateInput" class="text-xs font-semibold text-muted-foreground block">
								{durationType === 'custom' ? 'Start Date *' : 'Leave Date *'}
							</label>
							<input
								id="startDateInput"
								type="date"
								bind:value={startDate}
								onchange={syncDaysFromDates}
								required
								class="w-full h-9 text-xs bg-background border border-border rounded-lg px-3 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
							/>
						</div>

						{#if durationType === 'half_day'}
							<div class="space-y-1.5">
								<label for="sessionSelect" class="text-xs font-semibold text-muted-foreground block">Half Day Session *</label>
								<select
									id="sessionSelect"
									bind:value={halfDaySession}
									class="w-full h-9 text-xs bg-background border border-border rounded-lg px-3 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
								>
									<option value="morning">Morning</option>
									<option value="afternoon">Afternoon</option>
								</select>
							</div>
						{:else if durationType === 'custom'}
							<div class="space-y-1.5">
								<label for="endDateInput" class="text-xs font-semibold text-muted-foreground block">End Date *</label>
								<input
									id="endDateInput"
									type="date"
									bind:value={endDate}
									onchange={syncDaysFromDates}
									required
									class="w-full h-9 text-xs bg-background border border-border rounded-lg px-3 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
								/>
							</div>
						{/if}
					</div>

					{#if durationType === 'custom'}
						<div class="space-y-1.5">
							<label for="totalDaysInput" class="text-xs font-semibold text-muted-foreground block">Total Days *</label>
							<input
								id="totalDaysInput"
								type="number"
								step="0.5"
								min="0.5"
								bind:value={totalDays}
								required
								class="w-full h-9 text-xs bg-background border border-border rounded-lg px-3 text-foreground font-mono focus:outline-none focus:ring-2 focus:ring-primary/20"
							/>
						</div>
					{/if}

					<div class="space-y-1.5">
						<label for="leaveDescriptionInput" class="text-xs font-semibold text-muted-foreground block">Description *</label>
						<textarea
							id="leaveDescriptionInput"
							rows="5"
							bind:value={description}
							required
							placeholder="Explain the reason for your leave request..."
							class="w-full text-xs bg-background border border-border rounded-lg px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 resize-y"
						></textarea>
					</div>
				</div>
			</div>

			<!-- Right Column: Proof Upload & Submission -->
			<div class="space-y-6">
				<div class="bg-card border border-border rounded-xl p-6 shadow-xs space-y-4">
					<div class="border-b border-border pb-3">
						<h2 class="text-xs font-bold text-foreground uppercase tracking-wider">Supporting Proof &amp; Submit</h2>
						<p class="text-xs text-muted-foreground mt-1">Attach medical report, clinic note, or supporting documents.</p>
					</div>

					<div class="p-3 bg-primary/10 border border-primary/20 rounded-lg text-xs space-y-1.5">
						<div class="flex justify-between">
							<span class="text-muted-foreground">Category:</span>
							<span class="font-semibold text-foreground">{leaveType === 'medical' ? 'Medical' : 'Non-Medical'}</span>
						</div>
						<div class="flex justify-between">
							<span class="text-muted-foreground">Duration:</span>
							<span class="font-semibold text-foreground capitalize">{computedDaysLabel}</span>
						</div>
					</div>

					<div class="space-y-2">
						<label for="leaveProofInput" class="text-xs font-semibold text-muted-foreground block">
							Proof Documents (Optional)
						</label>
						<label
							for="leaveProofInput"
							class="flex flex-col items-center justify-center gap-1.5 border border-dashed border-border rounded-lg px-4 py-5 text-xs text-muted-foreground hover:bg-muted/40 hover:border-primary/40 transition-colors cursor-pointer text-center"
						>
							<Upload class="h-4 w-4 text-primary" />
							<span class="font-medium text-foreground">Click to browse files</span>
							<span class="text-[11px]">PDF, JPG, PNG, WEBP (max 10 MB each)</span>
						</label>
						<input
							id="leaveProofInput"
							type="file"
							multiple
							accept=".pdf,.jpg,.jpeg,.png,.webp"
							onchange={onProofSelect}
							class="hidden"
						/>

						{#if proofFiles.length > 0}
							<div class="space-y-1.5 pt-1">
								{#each proofFiles as f, idx}
									<div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-border bg-muted/30 text-xs">
										<div class="flex items-center gap-1.5 min-w-0">
											<FileText class="h-3.5 w-3.5 text-primary shrink-0" />
											<span class="truncate text-foreground font-medium">{f.name}</span>
											<span class="text-[10px] text-muted-foreground shrink-0">({formatFileSize(f.size)})</span>
										</div>
										<button
											type="button"
											onclick={() => (proofFiles = proofFiles.filter((_, i) => i !== idx))}
											class="text-muted-foreground hover:text-destructive cursor-pointer shrink-0"
											aria-label="Remove {f.name}"
										>
											<X class="h-3.5 w-3.5" />
										</button>
									</div>
								{/each}
							</div>
						{/if}
					</div>

					<div class="pt-4 space-y-2 border-t border-border">
						<button
							type="submit"
							disabled={submitting}
							class="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-primary hover:opacity-95 text-primary-foreground text-xs font-bold shadow-xs transition-opacity disabled:opacity-50 cursor-pointer"
						>
							{#if submitting}
								<Loader2 class="h-4 w-4 animate-spin" />
								<span>Submitting...</span>
							{:else}
								<Save class="h-4 w-4" />
								<span>Submit Leave Request</span>
							{/if}
						</button>

						<button
							type="button"
							onclick={() => goto('/leave-requests')}
							disabled={submitting}
							class="w-full h-9 inline-flex items-center justify-center rounded-lg border border-border bg-background hover:bg-muted text-xs font-semibold text-foreground transition-colors disabled:opacity-50 cursor-pointer"
						>
							Cancel
						</button>
					</div>
				</div>
			</div>
		</div>
	</form>
</div>
