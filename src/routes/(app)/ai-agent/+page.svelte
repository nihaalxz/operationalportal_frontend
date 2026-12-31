<script lang="ts">
	import { onMount } from 'svelte';
	import { isOperationalAdmin } from '$lib/stores/auth';
	import {
		getVisaAgentActions,
		getVisaAgentRuns,
		getVisaAgentSettings,
		getVisaAgentStatistics,
		getSystemTrackedVisas,
		resetVisaAgentSettings,
		runPortalSyncBatch,
		syncSingleVisa,
		updateVisaAgentSettings,
		updateVisaTrackingState,
		type SystemTrackedVisaCounts,
		type SystemTrackedVisaItem,
		type UpdateVisaAgentSettingsRequest,
		type VisaAgentActionItem,
		type VisaAgentRunItem,
		type VisaAgentSettingsResponse,
		type VisaAgentStatisticsResponse,
		type VisaPortalSyncBatchResult
	} from '$lib/features/visa-agent/api/visa-agent-api';
	import { formatViewHistoryDateTime } from '$lib/features/view-history/event-meta';
	import PaginationControls from '$lib/components/PaginationControls.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import GroupVisaBadge from '$lib/components/GroupVisaBadge.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as Alert from '$lib/components/ui/alert';

	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import ShieldAlert from '@lucide/svelte/icons/shield-alert';
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import AlertCircle from '@lucide/svelte/icons/alert-circle';
	import Loader2 from '@lucide/svelte/icons/loader-2';
	import Play from '@lucide/svelte/icons/play';
	import Search from '@lucide/svelte/icons/search';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Save from '@lucide/svelte/icons/save';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import Power from '@lucide/svelte/icons/power';
	import Clock from '@lucide/svelte/icons/clock';
	import X from '@lucide/svelte/icons/x';

	type ActiveTab = 'tracker' | 'runs' | 'settings' | 'actions';

	const DEFAULT_SETTINGS_FORM: UpdateVisaAgentSettingsRequest = {
		portalSyncEnabled: false,
		pollIntervalMinutes: 5,
		perVisaCooldownMinutes: 120,
		batchSize: 15,
		delayBetweenChecksMs: 1000,
		liveCheckerTimeoutSeconds: 60,
		autoMoveToGovtProcessing: true,
		autoApplyApproval: true,
		autoApplyPrinted: true,
		autoApplyRejection: true,
		agentEnabled: false,
		ollamaTimeoutSeconds: 120,
		ollamaContextLength: 4096,
		ollamaMaxConcurrentRequests: 1,
		monitoringMaxRetries: 3,
		scheduledTurnOffAtUtc: null,
		dailyQuietHoursEnabled: false,
		quietHoursStartBahrain: '18:00',
		quietHoursEndBahrain: '08:00'
	};

	const SCHEDULE_PRESETS = [
		{
			id: 'gentle',
			name: 'Gentle',
			summary: 'Every 15 min · Wait 4 hours · 10 visas',
			pollIntervalMinutes: 15,
			perVisaCooldownMinutes: 240,
			batchSize: 10,
			delayBetweenChecksMs: 1500
		},
		{
			id: 'balanced',
			name: 'Balanced (Recommended)',
			summary: 'Every 5 min · Wait 2 hours · 15 visas',
			pollIntervalMinutes: 5,
			perVisaCooldownMinutes: 120,
			batchSize: 15,
			delayBetweenChecksMs: 1000
		},
		{
			id: 'fast',
			name: 'Fast',
			summary: 'Every 2 min · Wait 1 hour · 25 visas',
			pollIntervalMinutes: 2,
			perVisaCooldownMinutes: 60,
			batchSize: 25,
			delayBetweenChecksMs: 500
		}
	] as const;

	let activeTab = $state<ActiveTab>('tracker');
	let loading = $state(true);
	let syncingBatch = $state(false);
	let syncingRowId = $state<number | null>(null);
	let savingSettings = $state(false);
	let resettingSettings = $state(false);
	let updatingTrackingState = $state(false);
	let showTechnicalLimits = $state(false);
	let scheduledTurnOffBahrainInput = $state('');
	let selectedFailureItem = $state<SystemTrackedVisaItem | null>(null);

	let errorMsg = $state('');
	let settingsNotice = $state('');
	let settingsError = $state('');
	let syncMessage = $state('');
	let syncSuccess = $state(true);

	let stats = $state<VisaAgentStatisticsResponse | null>(null);
	let savedSettings = $state<VisaAgentSettingsResponse | null>(null);
	let settingsForm = $state<UpdateVisaAgentSettingsRequest>({ ...DEFAULT_SETTINGS_FORM });
	let manualBatchOverride = $state<string | number | null>('');

	let trackedItems = $state<SystemTrackedVisaItem[]>([]);
	let trackedCounts = $state<SystemTrackedVisaCounts>({
		totalBahrainCount: 0,
		dueNowCount: 0,
		monitoringActiveCount: 0,
		awaitingPrintCount: 0,
		printedCount: 0,
		rejectedCount: 0,
		manualReviewCount: 0,
		missingDetailsCount: 0,
		needsCorrectionCount: 0
	});
	let trackedTotal = $state(0);
	let trackedPage = $state(1);
	let trackedPageSize = $state(20);
	let trackedFilter = $state('all');
	let trackedSearch = $state('');
	let trackedSalesman = $state('');
	let availableSalesmen = $state<string[]>([]);
	let trackedLoading = $state(false);

	let runs = $state<VisaAgentRunItem[]>([]);
	let runsTotal = $state(0);
	let runsPage = $state(1);
	let runsPageSize = $state(15);
	let runsStatusFilter = $state('');

	let actions = $state<VisaAgentActionItem[]>([]);
	let actionsTotal = $state(0);
	let actionsPage = $state(1);
	let actionsPageSize = $state(15);
	let actionsStatusFilter = $state('Pending');

	function formatFailureOutcome(outcome?: string | null): string {
		switch (outcome) {
			case 'MissingApplicantData':
			case 'MISSING_ENQUIRY_FIELDS':
				return 'Missing or invalid details';
			case 'PortalRateLimitedOrUnavailable':
			case 'RateLimited':
				return 'Website busy / rate-limited';
			case 'WebsiteUnavailable':
				return 'Bahrain website unreachable';
			case 'IdentityMismatch':
				return 'Passport / applicant mismatch';
			case 'VerificationRequired':
			case 'CaptchaRequired':
				return 'Manual verification needed';
			case 'NotFound':
				return 'Application not found on portal';
			case 'UnrecognizedResponse':
				return 'Unexpected website response';
			default:
				return outcome || 'Check could not complete';
		}
	}

	function resolveFailureReason(item: SystemTrackedVisaItem): string {
		const failureMsg = String(item.lastFailureMessage ?? '').trim();
		if (failureMsg) return failureMsg;
		const govRef = String(item.govtTrackingId ?? '').trim();
		if (!govRef) {
			return 'Missing Bahrain Government Application Number. Open the booking and enter the numeric Gov Ref.';
		}
		if (!/^\d{1,10}$/.test(govRef)) {
			return `Government Ref "${govRef}" is invalid — it must be numbers only (up to 10 digits) from the Bahrain eVisa portal.`;
		}
		return 'No failure details were saved from earlier attempts. Click Check Now below to run a fresh check and see the exact live reason.';
	}

	async function handleRecheckFromFailureModal(entityId: number) {
		await handleSyncSingle(entityId);
		const updated = trackedItems.find((i) => i.entityId === entityId) ?? null;
		if (updated && (updated.requiresManualReview || updated.consecutiveFailures > 0)) {
			selectedFailureItem = updated;
		} else {
			selectedFailureItem = null;
		}
	}

	function formatTime(dt?: string | null): string {
		return formatViewHistoryDateTime(dt, 'Not checked yet');
	}

	const BAHRAIN_OFFSET_MS = 3 * 60 * 60 * 1000;

	function utcIsoToBahrainInput(utcIso?: string | null): string {
		if (!utcIso) return '';
		const d = new Date(utcIso);
		if (Number.isNaN(d.getTime())) return '';
		const shifted = new Date(d.getTime() + BAHRAIN_OFFSET_MS);
		return shifted.toISOString().slice(0, 16);
	}

	function bahrainInputToUtcIso(bahrainLocal: string): string | null {
		const trimmed = bahrainLocal.trim();
		if (!trimmed) return null;
		const normalized = trimmed.length === 16 ? `${trimmed}:00+03:00` : `${trimmed}+03:00`;
		const parsed = new Date(normalized);
		return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
	}

	function formatTime24To12(hhmm?: string | null): string {
		if (!hhmm) return '—';
		const parts = hhmm.split(':');
		if (parts.length < 2) return hhmm;
		const h24 = Number(parts[0]);
		const m = Number(parts[1]);
		if (!Number.isFinite(h24) || !Number.isFinite(m)) return hhmm;
		const suffix = h24 >= 12 ? 'PM' : 'AM';
		const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
		return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
	}

	function setTurnOffInHours(hours: number) {
		const target = new Date(Date.now() + hours * 60 * 60 * 1000);
		scheduledTurnOffBahrainInput = utcIsoToBahrainInput(target.toISOString());
		settingsNotice = '';
		settingsError = '';
	}

	function setTurnOffAtBahrainClock(hour24: number, minute: number) {
		const bahrainNow = new Date(Date.now() + BAHRAIN_OFFSET_MS);
		const candidate = new Date(
			Date.UTC(
				bahrainNow.getUTCFullYear(),
				bahrainNow.getUTCMonth(),
				bahrainNow.getUTCDate(),
				hour24,
				minute,
				0
			) - BAHRAIN_OFFSET_MS
		);
		if (candidate.getTime() <= Date.now() + 60 * 1000) {
			candidate.setUTCDate(candidate.getUTCDate() + 1);
		}
		scheduledTurnOffBahrainInput = utcIsoToBahrainInput(candidate.toISOString());
		settingsNotice = '';
		settingsError = '';
	}

	function formatMinutesFriendly(mins: number): string {
		if (!Number.isFinite(mins) || mins <= 0) return '—';
		if (mins < 60) return `${mins} min`;
		const hours = Math.floor(mins / 60);
		const rem = mins % 60;
		if (rem === 0) return hours === 1 ? '1 hour' : `${hours} hours`;
		return `${hours}h ${rem}m`;
	}

	function formatDurationFriendly(ms?: number | null): string {
		if (ms == null) return '—';
		if (ms < 1000) return `${ms} ms`;
		const secs = ms / 1000;
		if (secs < 60) return `${secs.toFixed(1)} sec`;
		const mins = Math.floor(secs / 60);
		const remSecs = Math.round(secs % 60);
		return remSecs > 0 ? `${mins}m ${remSecs}s` : `${mins}m`;
	}

	function formatRunType(runType: string): string {
		switch (runType) {
			case 'BahrainPortalSync':
				return 'Batch Check';
			case 'BahrainPortalSingleCheck':
				return 'Single Visa Check';
			default:
				return runType;
		}
	}

	function formatRunStatus(status: string): { label: string; variant: 'default' | 'secondary' | 'destructive' } {
		switch (status) {
			case 'Completed':
				return { label: 'Done', variant: 'default' };
			case 'CompletedWithWarnings':
				return { label: 'Done with Warnings', variant: 'secondary' };
			case 'Running':
				return { label: 'Checking Now', variant: 'secondary' };
			case 'Failed':
				return { label: 'Failed', variant: 'destructive' };
			default:
				return { label: status, variant: 'secondary' };
		}
	}

	function formatWebsiteStatus(status?: string | null): { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' } {
		const raw = String(status ?? '').trim();
		const norm = raw.toLowerCase();
		if (!raw || norm === 'unknown') return { label: 'Not checked yet', variant: 'outline' };
		if (norm === 'printed') return { label: 'Printed', variant: 'default' };
		if (norm === 'approved') return { label: 'Approved', variant: 'default' };
		if (norm === 'rejected') return { label: 'Rejected', variant: 'destructive' };
		if (norm === 'needs correction') return { label: 'Needs Correction', variant: 'destructive' };
		if (norm === 'under review') return { label: 'Under Review', variant: 'secondary' };
		return { label: raw, variant: 'outline' };
	}

	function applySettingsToForm(s: VisaAgentSettingsResponse) {
		savedSettings = s;
		settingsForm = {
			portalSyncEnabled: s.portalSyncEnabled,
			pollIntervalMinutes: s.pollIntervalMinutes,
			perVisaCooldownMinutes: s.perVisaCooldownMinutes,
			batchSize: s.batchSize,
			delayBetweenChecksMs: s.delayBetweenChecksMs,
			liveCheckerTimeoutSeconds: s.liveCheckerTimeoutSeconds,
			autoMoveToGovtProcessing: s.autoMoveToGovtProcessing,
			autoApplyApproval: s.autoApplyApproval,
			autoApplyPrinted: s.autoApplyPrinted,
			autoApplyRejection: s.autoApplyRejection,
			agentEnabled: s.agentEnabled,
			ollamaTimeoutSeconds: s.ollamaTimeoutSeconds,
			ollamaContextLength: s.ollamaContextLength,
			ollamaMaxConcurrentRequests: s.ollamaMaxConcurrentRequests,
			monitoringMaxRetries: s.monitoringMaxRetries,
			scheduledTurnOffAtUtc: s.scheduledTurnOffAtUtc ?? null,
			dailyQuietHoursEnabled: s.dailyQuietHoursEnabled ?? false,
			quietHoursStartBahrain: s.quietHoursStartBahrain ?? '18:00',
			quietHoursEndBahrain: s.quietHoursEndBahrain ?? '08:00'
		};
		scheduledTurnOffBahrainInput = utcIsoToBahrainInput(s.scheduledTurnOffAtUtc);
	}

	function applyPreset(preset: (typeof SCHEDULE_PRESETS)[number]) {
		settingsForm.pollIntervalMinutes = preset.pollIntervalMinutes;
		settingsForm.perVisaCooldownMinutes = preset.perVisaCooldownMinutes;
		settingsForm.batchSize = preset.batchSize;
		settingsForm.delayBetweenChecksMs = preset.delayBetweenChecksMs;
		settingsNotice = '';
		settingsError = '';
	}

	const activePresetId = $derived.by(() => {
		const match = SCHEDULE_PRESETS.find(
			(p) =>
				Number(settingsForm.pollIntervalMinutes) === p.pollIntervalMinutes &&
				Number(settingsForm.perVisaCooldownMinutes) === p.perVisaCooldownMinutes &&
				Number(settingsForm.batchSize) === p.batchSize &&
				Number(settingsForm.delayBetweenChecksMs) === p.delayBetweenChecksMs
		);
		return match?.id ?? null;
	});

	const isSettingsDirty = $derived.by(() => {
		if (!savedSettings) return false;
		return (
			settingsForm.portalSyncEnabled !== savedSettings.portalSyncEnabled ||
			Number(settingsForm.pollIntervalMinutes) !== savedSettings.pollIntervalMinutes ||
			Number(settingsForm.perVisaCooldownMinutes) !== savedSettings.perVisaCooldownMinutes ||
			Number(settingsForm.batchSize) !== savedSettings.batchSize ||
			Number(settingsForm.delayBetweenChecksMs) !== savedSettings.delayBetweenChecksMs ||
			Number(settingsForm.liveCheckerTimeoutSeconds) !== savedSettings.liveCheckerTimeoutSeconds ||
			settingsForm.autoMoveToGovtProcessing !== savedSettings.autoMoveToGovtProcessing ||
			settingsForm.autoApplyApproval !== savedSettings.autoApplyApproval ||
			settingsForm.autoApplyPrinted !== savedSettings.autoApplyPrinted ||
			settingsForm.autoApplyRejection !== savedSettings.autoApplyRejection ||
			settingsForm.agentEnabled !== savedSettings.agentEnabled ||
			Number(settingsForm.ollamaTimeoutSeconds) !== savedSettings.ollamaTimeoutSeconds ||
			Number(settingsForm.ollamaContextLength) !== savedSettings.ollamaContextLength ||
			Number(settingsForm.ollamaMaxConcurrentRequests) !== savedSettings.ollamaMaxConcurrentRequests ||
			Number(settingsForm.monitoringMaxRetries) !== savedSettings.monitoringMaxRetries ||
			scheduledTurnOffBahrainInput !== utcIsoToBahrainInput(savedSettings.scheduledTurnOffAtUtc) ||
			Boolean(settingsForm.dailyQuietHoursEnabled) !== Boolean(savedSettings.dailyQuietHoursEnabled) ||
			(settingsForm.quietHoursStartBahrain ?? '18:00') !== (savedSettings.quietHoursStartBahrain ?? '18:00') ||
			(settingsForm.quietHoursEndBahrain ?? '08:00') !== (savedSettings.quietHoursEndBahrain ?? '08:00')
		);
	});

	const showActionsTab = $derived(actionsTotal > 0);

	function validateSettingsForm(): string | null {
		const f = settingsForm;
		if (!Number.isFinite(f.pollIntervalMinutes) || f.pollIntervalMinutes < 1 || f.pollIntervalMinutes > 1440) {
			return 'Check frequency must be between 1 and 1,440 minutes (24 hours).';
		}
		if (!Number.isFinite(f.perVisaCooldownMinutes) || f.perVisaCooldownMinutes < 5 || f.perVisaCooldownMinutes > 1440) {
			return 'Wait time per visa must be between 5 and 1,440 minutes (24 hours).';
		}
		if (!Number.isFinite(f.batchSize) || f.batchSize < 1 || f.batchSize > 100) {
			return 'Visas per check round must be between 1 and 100.';
		}
		if (!Number.isFinite(f.delayBetweenChecksMs) || f.delayBetweenChecksMs < 0 || f.delayBetweenChecksMs > 10000) {
			return 'Pause between requests must be between 0 and 10,000 ms.';
		}
		if (!Number.isFinite(f.liveCheckerTimeoutSeconds) || f.liveCheckerTimeoutSeconds < 10 || f.liveCheckerTimeoutSeconds > 300) {
			return 'Website timeout must be between 10 and 300 seconds.';
		}
		if (!Number.isFinite(f.monitoringMaxRetries) || f.monitoringMaxRetries < 0 || f.monitoringMaxRetries > 10) {
			return 'Retry limit must be between 0 and 10.';
		}
		if (f.portalSyncEnabled && String(scheduledTurnOffBahrainInput ?? '').trim()) {
			const turnOffUtc = bahrainInputToUtcIso(scheduledTurnOffBahrainInput);
			if (!turnOffUtc || new Date(turnOffUtc).getTime() <= Date.now()) {
				return 'Scheduled turn-off date and time must be in the future (Bahrain time).';
			}
		}
		if (f.dailyQuietHoursEnabled) {
			if (!f.quietHoursStartBahrain || !f.quietHoursEndBahrain) {
				return 'Please pick both a daily turn-off time and turn-on time.';
			}
			if (f.quietHoursStartBahrain === f.quietHoursEndBahrain) {
				return 'Daily turn-off time and turn-on time cannot be the same.';
			}
		}
		return null;
	}

	async function loadOverview() {
		loading = true;
		errorMsg = '';
		try {
			const [statsRes, settingsRes, trackedRes, runsRes, actionsRes] = await Promise.all([
				getVisaAgentStatistics(),
				getVisaAgentSettings(),
				getSystemTrackedVisas({
					filter: trackedFilter,
					search: String(trackedSearch ?? '').trim(),
					salesman: trackedSalesman || undefined,
					page: trackedPage,
					pageSize: trackedPageSize
				}),
				getVisaAgentRuns({ page: runsPage, pageSize: runsPageSize, status: runsStatusFilter }),
				getVisaAgentActions({ page: actionsPage, pageSize: actionsPageSize, status: actionsStatusFilter })
			]);
			stats = statsRes;
			applySettingsToForm(settingsRes);
			trackedItems = trackedRes.items;
			trackedTotal = trackedRes.totalCount;
			trackedCounts = trackedRes.counts;
			if (Array.isArray(trackedRes.salesmen)) {
				availableSalesmen = trackedRes.salesmen;
			}
			runs = runsRes.items;
			runsTotal = runsRes.totalCount;
			actions = actionsRes.items;
			actionsTotal = actionsRes.totalCount;
		} catch (err: any) {
			errorMsg = err?.detail || err?.message || 'Could not load Bahrain visa checker data.';
		} finally {
			loading = false;
		}
	}

	async function handleSaveSettings(e: Event) {
		e.preventDefault();
		settingsError = '';
		settingsNotice = '';
		const validationError = validateSettingsForm();
		if (validationError) {
			settingsError = validationError;
			return;
		}

		savingSettings = true;
		try {
			const scheduledTurnOffAtUtc = settingsForm.portalSyncEnabled
				? bahrainInputToUtcIso(scheduledTurnOffBahrainInput)
				: null;
			const payload: UpdateVisaAgentSettingsRequest = {
				...settingsForm,
				pollIntervalMinutes: Math.round(settingsForm.pollIntervalMinutes),
				perVisaCooldownMinutes: Math.round(settingsForm.perVisaCooldownMinutes),
				batchSize: Math.round(settingsForm.batchSize),
				delayBetweenChecksMs: Math.round(settingsForm.delayBetweenChecksMs),
				liveCheckerTimeoutSeconds: Math.round(settingsForm.liveCheckerTimeoutSeconds),
				ollamaTimeoutSeconds: Math.round(settingsForm.ollamaTimeoutSeconds),
				ollamaContextLength: Math.round(settingsForm.ollamaContextLength),
				ollamaMaxConcurrentRequests: Math.round(settingsForm.ollamaMaxConcurrentRequests),
				monitoringMaxRetries: Math.round(settingsForm.monitoringMaxRetries),
				scheduledTurnOffAtUtc,
				dailyQuietHoursEnabled: Boolean(settingsForm.dailyQuietHoursEnabled),
				quietHoursStartBahrain: settingsForm.quietHoursStartBahrain || '18:00',
				quietHoursEndBahrain: settingsForm.quietHoursEndBahrain || '08:00'
			};
			const updated = await updateVisaAgentSettings(payload);
			applySettingsToForm(updated);
			settingsNotice = 'Your settings are saved and active right now.';
		} catch (err: any) {
			settingsError = err?.detail || err?.message || 'Could not save settings.';
		} finally {
			savingSettings = false;
		}
	}

	async function handleResetSettings() {
		settingsError = '';
		settingsNotice = '';
		resettingSettings = true;
		try {
			const reset = await resetVisaAgentSettings();
			applySettingsToForm(reset);
			settingsNotice = 'Restored default settings.';
		} catch (err: any) {
			settingsError = err?.detail || err?.message || 'Could not reset settings.';
		} finally {
			resettingSettings = false;
		}
	}

	async function handleQuickToggleTracking(enable: boolean, clearTimerOnly = false) {
		updatingTrackingState = true;
		errorMsg = '';
		settingsNotice = '';
		try {
			const updated = await updateVisaTrackingState({
				enabled: enable,
				scheduledTurnOffAtUtc: null,
				preserveScheduledTurnOff: enable && !clearTimerOnly
			});
			applySettingsToForm(updated);
		} catch (err: any) {
			errorMsg = err?.detail || err?.message || 'Could not update system tracking state.';
		} finally {
			updatingTrackingState = false;
		}
	}

	async function loadTrackedVisas() {
		trackedLoading = true;
		try {
			const res = await getSystemTrackedVisas({
				filter: trackedFilter,
				search: trackedSearch.trim(),
				salesman: trackedSalesman || undefined,
				page: trackedPage,
				pageSize: trackedPageSize
			});
			trackedItems = res.items;
			trackedTotal = res.totalCount;
			trackedCounts = res.counts;
			if (Array.isArray(res.salesmen)) {
				availableSalesmen = res.salesmen;
			}
		} catch (err: any) {
			errorMsg = err?.detail || err?.message || 'Could not load Bahrain visas.';
		} finally {
			trackedLoading = false;
		}
	}

	async function handleRunSyncBatch() {
		syncingBatch = true;
		errorMsg = '';
		syncMessage = '';
		try {
			const rawOverride = String(manualBatchOverride ?? '').trim();
			const parsedOverride = Number(rawOverride);
			const batchOverride =
				rawOverride !== '' && Number.isFinite(parsedOverride) && parsedOverride >= 1
					? Math.min(100, Math.round(parsedOverride))
					: undefined;
			const res: VisaPortalSyncBatchResult = await runPortalSyncBatch(batchOverride);
			syncSuccess = res.success;
			syncMessage = res.message;
			await loadOverview();
		} catch (err: any) {
			errorMsg = err?.detail || err?.message || 'Could not check waiting visas right now.';
		} finally {
			syncingBatch = false;
		}
	}

	async function handleSyncSingle(entityId: number) {
		syncingRowId = entityId;
		errorMsg = '';
		syncMessage = '';
		try {
			const res = await syncSingleVisa(entityId);
			syncSuccess = res.outcome === 'Success';
			syncMessage = `${res.documentNumber || `Visa #${res.entityId}`}: ${res.message}`;
			await loadOverview();
		} catch (err: any) {
			errorMsg = err?.detail || err?.message || `Could not check Visa #${entityId}.`;
		} finally {
			syncingRowId = null;
		}
	}

	function selectTrackedFilter(nextFilter: string) {
		trackedFilter = nextFilter;
		trackedPage = 1;
		loadTrackedVisas();
	}

	function selectTrackedSalesman(nextSalesman: string) {
		trackedSalesman = nextSalesman;
		trackedPage = 1;
		loadTrackedVisas();
	}

	async function loadRuns() {
		try {
			const res = await getVisaAgentRuns({
				page: runsPage,
				pageSize: runsPageSize,
				status: runsStatusFilter
			});
			runs = res.items;
			runsTotal = res.totalCount;
		} catch (err: any) {
			errorMsg = err?.detail || err?.message || 'Could not load check history.';
		}
	}

	async function loadActions() {
		try {
			const res = await getVisaAgentActions({
				page: actionsPage,
				pageSize: actionsPageSize,
				status: actionsStatusFilter
			});
			actions = res.items;
			actionsTotal = res.totalCount;
		} catch (err: any) {
			errorMsg = err?.detail || err?.message || 'Could not load AI suggestions.';
		}
	}

	onMount(() => {
		if ($isOperationalAdmin) {
			loadOverview();
		} else {
			loading = false;
		}
	});
</script>

{#if !$isOperationalAdmin}
	<div class="max-w-xl mx-auto mt-10">
		<Alert.Root variant="destructive">
			<ShieldAlert class="h-4 w-4" />
			<Alert.Title>Admin Access Only</Alert.Title>
			<Alert.Description class="text-xs mt-1">
				Only Operations Administrators can view and manage Bahrain visa checking schedules.
			</Alert.Description>
		</Alert.Root>
	</div>
{:else}
	<div class="space-y-6">
		<!-- Page Header -->
		<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
			<div>
				<h1 class="text-2xl font-bold tracking-tight text-foreground">Bahrain Visa Checker</h1>
				<p class="text-sm text-slate-600 dark:text-slate-300 mt-1">
					Checks the Bahrain eVisa website for updates so you always know which visas are approved, printed, or rejected.
				</p>
			</div>

			<div class="flex items-center gap-2 shrink-0">
				<Button
					variant="outline"
					size="sm"
					onclick={loadOverview}
					disabled={loading}
					class="gap-1.5 text-xs cursor-pointer"
				>
					<RefreshCw class="h-3.5 w-3.5 {loading ? 'animate-spin' : ''}" />
					<span>Refresh</span>
				</Button>
			</div>
		</div>

		{#if errorMsg}
			<Alert.Root variant="destructive">
				<AlertCircle class="h-4 w-4" />
				<Alert.Title>Something went wrong</Alert.Title>
				<Alert.Description class="text-xs mt-1">{errorMsg}</Alert.Description>
			</Alert.Root>
		{/if}

		{#if loading && !savedSettings}
			<Skeleton class="h-28 w-full rounded-xl" />
			<Skeleton class="h-64 w-full rounded-xl" />
		{:else if savedSettings}
			<!-- Plain-English Status & 1-Click Tracking Control -->
			<section aria-label="Bahrain Visa Summary" class="rounded-xl border border-border bg-card">
				<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border px-5 py-3.5">
					<div class="text-sm text-foreground space-y-0.5">
						{#if !savedSettings.portalSyncEnabled}
							<div>
								<span class="font-semibold text-foreground">System tracking is off.</span>
								<span class="text-slate-600 dark:text-slate-300">
									Automatic background checks are turned off. Staff can still click Check Now manually.
								</span>
							</div>
						{:else if savedSettings.isCurrentlyInQuietHours}
							<div>
								<span class="font-semibold text-amber-700 dark:text-amber-300">Paused for daily off-hours.</span>
								<span class="text-slate-600 dark:text-slate-300">
									Checks resume automatically at {formatTime(savedSettings.quietHoursResumeAtUtc)} (Bahrain time).
								</span>
							</div>
						{:else}
							<div>
								<span class="font-semibold text-emerald-700 dark:text-emerald-400">System tracking is on.</span>
								<span class="text-slate-600 dark:text-slate-300">
									Checks waiting visas every {formatMinutesFriendly(savedSettings.pollIntervalMinutes)} (up to {savedSettings.batchSize} per round), and waits {formatMinutesFriendly(savedSettings.perVisaCooldownMinutes)} before rechecking the same visa.
								</span>
							</div>
						{/if}

						{#if savedSettings.portalSyncEnabled && savedSettings.scheduledTurnOffAtUtc}
							<div class="text-xs text-amber-700 dark:text-amber-300 flex flex-wrap items-center gap-2">
								<span>Scheduled to turn off automatically at {formatTime(savedSettings.scheduledTurnOffAtUtc)} (Bahrain time).</span>
								<button
									type="button"
									onclick={() => handleQuickToggleTracking(true, true)}
									disabled={updatingTrackingState}
									class="underline font-medium hover:text-foreground cursor-pointer"
								>
									Cancel timer
								</button>
							</div>
						{/if}
					</div>

					<div class="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
						{#if savedSettings.portalSyncEnabled}
							<Button
								type="button"
								variant="outline"
								size="sm"
								onclick={() => handleQuickToggleTracking(false)}
								disabled={updatingTrackingState}
								class="h-8 text-xs gap-1.5 text-rose-700 border-rose-500/35 hover:bg-rose-500/10 dark:text-rose-300 cursor-pointer"
							>
								{#if updatingTrackingState}
									<Loader2 class="h-3.5 w-3.5 animate-spin" />
								{:else}
									<Power class="h-3.5 w-3.5" />
								{/if}
								<span>Turn Off Tracking</span>
							</Button>
						{:else}
							<Button
								type="button"
								variant="outline"
								size="sm"
								onclick={() => handleQuickToggleTracking(true)}
								disabled={updatingTrackingState}
								class="h-8 text-xs gap-1.5 text-emerald-700 border-emerald-500/35 hover:bg-emerald-500/10 dark:text-emerald-300 cursor-pointer"
							>
								{#if updatingTrackingState}
									<Loader2 class="h-3.5 w-3.5 animate-spin" />
								{:else}
									<Power class="h-3.5 w-3.5" />
								{/if}
								<span>Turn On Tracking</span>
							</Button>
						{/if}

						<button
							type="button"
							onclick={() => (activeTab = 'settings')}
							class="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-primary hover:underline cursor-pointer"
						>
							<SlidersHorizontal class="h-3.5 w-3.5" />
							<span>Schedule &amp; Limits</span>
						</button>
					</div>
				</div>

				<div class="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border">
					<div class="px-5 py-4">
						<div class="text-xs font-medium text-slate-600 dark:text-slate-300">Ready to Check Now</div>
						<div class="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
							{trackedCounts.dueNowCount}
						</div>
						<div class="mt-1 text-xs text-slate-600 dark:text-slate-300">
							Waiting for a check (out of {trackedCounts.totalBahrainCount} Bahrain visas)
						</div>
					</div>

					<div class="px-5 py-4">
						<div class="text-xs font-medium text-slate-600 dark:text-slate-300">Still In Progress</div>
						<div class="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
							{trackedCounts.monitoringActiveCount}
						</div>
						<div class="mt-1 text-xs text-slate-600 dark:text-slate-300">
							{trackedCounts.awaitingPrintCount} waiting for print · {trackedCounts.printedCount} printed
						</div>
					</div>

					<div class="px-5 py-4">
						<div class="text-xs font-medium text-slate-600 dark:text-slate-300">Needs Staff Check</div>
						<div class="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
							{trackedCounts.manualReviewCount}
						</div>
						<div class="mt-1 text-xs text-slate-600 dark:text-slate-300">
							{#if (trackedCounts.missingDetailsCount ?? 0) > 0}
								<button
									type="button"
									onclick={() => {
										activeTab = 'tracker';
										selectTrackedFilter('missing');
									}}
									class="font-semibold text-amber-700 hover:underline dark:text-amber-300 cursor-pointer"
								>
									{trackedCounts.missingDetailsCount} missing details — filter &amp; fix
								</button>
							{:else}
								Could not update automatically — open to review
							{/if}
						</div>
					</div>
				</div>
			</section>

			<!-- Clean 3-Tab Workspace -->
			<section aria-label="Bahrain Visa Workspace" class="rounded-xl border border-border bg-card">
				<!-- Tab Navigation Bar -->
				<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border px-5 py-3">
					<div class="flex flex-wrap items-center gap-1.5 shrink-0" role="tablist" aria-label="Sections">
						<Button
							type="button"
							role="tab"
							aria-selected={activeTab === 'tracker'}
							size="sm"
							variant={activeTab === 'tracker' ? 'secondary' : 'ghost'}
							onclick={() => (activeTab = 'tracker')}
							class="text-xs whitespace-nowrap cursor-pointer"
						>
							Visa List ({trackedCounts.totalBahrainCount})
						</Button>
						<Button
							type="button"
							role="tab"
							aria-selected={activeTab === 'runs'}
							size="sm"
							variant={activeTab === 'runs' ? 'secondary' : 'ghost'}
							onclick={() => (activeTab = 'runs')}
							class="text-xs whitespace-nowrap cursor-pointer"
						>
							Check History ({runsTotal})
						</Button>
						<Button
							type="button"
							role="tab"
							aria-selected={activeTab === 'settings'}
							size="sm"
							variant={activeTab === 'settings' ? 'secondary' : 'ghost'}
							onclick={() => (activeTab = 'settings')}
							class="text-xs whitespace-nowrap cursor-pointer"
						>
							Settings
							{#if isSettingsDirty}
								<span class="ml-1 text-amber-700 dark:text-amber-300">•</span>
							{/if}
						</Button>
						{#if showActionsTab}
							<Button
								type="button"
								role="tab"
								aria-selected={activeTab === 'actions'}
								size="sm"
								variant={activeTab === 'actions' ? 'secondary' : 'ghost'}
								onclick={() => (activeTab = 'actions')}
								class="text-xs whitespace-nowrap cursor-pointer"
							>
								AI Suggestions ({actionsTotal})
							</Button>
						{/if}
					</div>

					<!-- Primary Action / Tab Header Control -->
					{#if activeTab === 'tracker'}
						<div class="flex flex-wrap items-center gap-2 text-xs shrink-0">
							<label for="manualBatchInput" class="text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
								How many:
							</label>
							<input
								id="manualBatchInput"
								type="number"
								min="1"
								max="100"
								aria-label="How many visas to check right now"
								placeholder={String(savedSettings.batchSize)}
								bind:value={manualBatchOverride}
								class="h-8 w-16 rounded-md border border-input bg-background px-2 text-xs text-center tabular-nums"
							/>
							<Button
								type="button"
								size="sm"
								onclick={handleRunSyncBatch}
								disabled={syncingBatch || syncingRowId !== null}
								class="h-8 text-xs gap-1.5 whitespace-nowrap cursor-pointer"
							>
								{#if syncingBatch}
									<Loader2 class="h-3.5 w-3.5 animate-spin" />
									<span>Checking...</span>
								{:else}
									<Play class="h-3.5 w-3.5" />
									<span>Check Waiting Visas</span>
								{/if}
							</Button>
						</div>
					{:else if activeTab === 'runs'}
						<div class="flex items-center gap-2 text-xs shrink-0">
							<select
								aria-label="Filter check history by result"
								bind:value={runsStatusFilter}
								onchange={() => { runsPage = 1; loadRuns(); }}
								class="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
							>
								<option value="">All Results</option>
								<option value="Running">Checking Now</option>
								<option value="Completed">Done</option>
								<option value="CompletedWithWarnings">Done with Warnings</option>
								<option value="Failed">Failed</option>
								<option value="Skipped">Skipped</option>
							</select>
						</div>
					{:else if activeTab === 'actions'}
						<div class="flex items-center gap-2 text-xs shrink-0">
							<select
								aria-label="Filter AI suggestions by status"
								bind:value={actionsStatusFilter}
								onchange={() => { actionsPage = 1; loadActions(); }}
								class="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
							>
								<option value="">All Suggestions</option>
								<option value="Pending">Waiting Review</option>
								<option value="Confirmed">Accepted</option>
								<option value="Dismissed">Ignored</option>
								<option value="Failed">Failed</option>
							</select>
						</div>
					{/if}
				</div>

				{#if activeTab === 'tracker'}
					<!-- Filter Bar -->
					<div class="flex flex-col sm:flex-row sm:items-center gap-2.5 border-b border-border bg-muted/20 px-5 py-2.5 text-xs">
						<div class="relative flex-1 min-w-0">
							<Search class="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
							<input
								type="text"
								aria-label="Search Bahrain visas"
								placeholder="Search ref #, name, or passport..."
								bind:value={trackedSearch}
								onkeydown={(e) => { if (e.key === 'Enter') { trackedPage = 1; loadTrackedVisas(); } }}
								class="h-8 w-full rounded-md border border-input bg-background pl-8 pr-2.5 text-xs"
							/>
						</div>

						<div class="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
							<select
								aria-label="Filter visas by status"
								value={trackedFilter}
								onchange={(e) => selectTrackedFilter((e.currentTarget as HTMLSelectElement).value)}
								class="h-8 w-full sm:w-52 rounded-md border border-input bg-background px-2.5 text-xs"
							>
								<option value="all">All Visas ({trackedCounts.totalBahrainCount})</option>
								<option value="due">Ready to Check Now ({trackedCounts.dueNowCount})</option>
								<option value="monitoring">Still In Progress ({trackedCounts.monitoringActiveCount})</option>
								<option value="approved">Approved — Waiting Print ({trackedCounts.awaitingPrintCount})</option>
								<option value="printed">Printed &amp; Done ({trackedCounts.printedCount})</option>
								<option value="rejected">Rejected ({trackedCounts.rejectedCount})</option>
								<option value="needs_correction">Needs Correction ({trackedCounts.needsCorrectionCount ?? 0})</option>
								<option value="missing">Missing Details ({trackedCounts.missingDetailsCount ?? 0})</option>
								<option value="failed">Needs Staff Check ({trackedCounts.manualReviewCount})</option>
							</select>

							<select
								aria-label="Filter visas by salesman"
								value={trackedSalesman}
								onchange={(e) => selectTrackedSalesman((e.currentTarget as HTMLSelectElement).value)}
								class="h-8 w-full sm:w-48 rounded-md border border-input bg-background px-2.5 text-xs"
							>
								<option value="">All Salesmen ({availableSalesmen.length})</option>
								{#each availableSalesmen as salesmanName (salesmanName)}
									<option value={salesmanName}>{salesmanName}</option>
								{/each}
							</select>
						</div>
					</div>
				{/if}

				<!-- Tab Content -->
				<div class="p-5">
					{#if activeTab === 'tracker'}
						{#if syncMessage}
							<Alert.Root variant={syncSuccess ? 'default' : 'destructive'} class="mb-4">
								{#if syncSuccess}
									<CheckCircle2 class="h-4 w-4 text-emerald-600" />
								{:else}
									<AlertCircle class="h-4 w-4" />
								{/if}
								<Alert.Description class="text-xs">{syncMessage}</Alert.Description>
							</Alert.Root>
						{/if}

						{#if trackedLoading && trackedItems.length === 0}
							<Skeleton class="h-48 w-full rounded-md" />
						{:else if trackedItems.length === 0}
							<div class="py-12 text-center space-y-1">
								<p class="text-sm font-medium text-foreground">No Bahrain visas match this view</p>
								<p class="text-xs text-slate-600 dark:text-slate-300">
									Try clearing your search or switching the filter to All Visas.
								</p>
							</div>
						{:else}
							<div class="overflow-x-auto">
								<table class="w-full text-xs text-left">
									<thead class="border-b border-border text-slate-600 dark:text-slate-300">
										<tr>
											<th class="py-2.5 pr-3 font-semibold">Booking</th>
											<th class="py-2.5 pr-3 font-semibold">Applicant &amp; Ref #</th>
											<th class="py-2.5 pr-3 font-semibold">Staff</th>
											<th class="py-2.5 pr-3 font-semibold">Portal &amp; Website Status</th>
											<th class="py-2.5 pr-3 font-semibold">Next Check</th>
											<th class="py-2.5 text-right font-semibold">Action</th>
										</tr>
									</thead>
									<tbody class="divide-y divide-border">
										{#each trackedItems as item (item.entityId)}
											{@const isFinalOrRejected =
												item.processingStatus.toLowerCase() === 'printed' ||
												item.processingStatus.toLowerCase() === 'rejected' ||
												item.processingStatus.toLowerCase() === 'reject pending'}
											{@const websiteStatus = formatWebsiteStatus(item.governmentStatus)}
											<tr class="hover:bg-muted/30">
												<td class="py-3 pr-3 align-top">
													<div class="flex items-center gap-1.5 flex-wrap">
														<a href={`/visas/${item.entityId}`} class="font-mono font-semibold text-primary hover:underline inline-flex items-center gap-1">
															<span>{item.documentNumber || `#${item.entityId}`}</span>
															<ExternalLink class="h-3 w-3" />
														</a>
														<GroupVisaBadge
															isGroupVisa={item.isGroupVisa}
															groupTotalCount={item.groupTotalCount}
															groupSequence={item.groupSequence}
															applicantCount={item.applicantCount}
														/>
													</div>
													<div class="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate max-w-[180px]" title={item.visaPackName ?? ''}>
														{item.visaPackName || 'Bahrain Visa'}
													</div>
												</td>

												<td class="py-3 pr-3 align-top">
													<div class="font-medium text-foreground max-w-[200px] truncate" title={item.applicantNames ?? ''}>
														{item.applicantNames || '—'}
														{#if item.applicantCount > 1}
															<span class="text-slate-600 dark:text-slate-300">({item.applicantCount})</span>
														{/if}
													</div>
													<div class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
														Gov Ref:
														<span class={item.govtTrackingId ? 'font-mono text-foreground' : 'text-amber-700 dark:text-amber-300 font-medium'}>
															{item.govtTrackingId || 'Missing'}
														</span>
													</div>
												</td>

												<td class="py-3 pr-3 align-top">
													<div class="text-foreground">Sales: {item.salesmanName || '—'}</div>
													<div class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
														Operator: {item.assignedOperatorName || 'Unassigned'}
													</div>
												</td>

												<td class="py-3 pr-3 align-top">
													<div class="flex flex-col items-start gap-1">
														<StatusBadge status={item.processingStatus} />
														<div class="flex flex-wrap items-center gap-1">
															<Badge variant={websiteStatus.variant} class="text-[11px]">
																Website: {websiteStatus.label}
															</Badge>
															{#if item.requiresManualReview || item.consecutiveFailures > 0}
																<button
																	type="button"
																	onclick={() => (selectedFailureItem = item)}
																	title="Click to see why the check failed"
																	class="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/12 px-2 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300 cursor-pointer transition-colors"
																>
																	<AlertCircle class="h-3 w-3" />
																	<span>{item.consecutiveFailures > 0 ? `Failed ${item.consecutiveFailures}×` : 'Needs Staff'}</span>
																</button>
															{/if}
														</div>
													</div>
												</td>

												<td class="py-3 pr-3 align-top whitespace-nowrap">
													<div>
														{#if item.isDueNow}
															<span class="text-xs font-semibold text-amber-700 dark:text-amber-300">
																Ready now
															</span>
														{:else if item.governmentStatus.toLowerCase() === 'printed'}
															<span class="text-xs font-medium text-emerald-700 dark:text-emerald-300">
																Finished
															</span>
														{:else if item.nextCheckAtUtc}
															<span class="text-xs text-foreground">Next: {formatTime(item.nextCheckAtUtc)}</span>
														{:else}
															<span class="text-xs text-slate-600 dark:text-slate-300">—</span>
														{/if}
													</div>
													<div class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
														Last: {formatTime(item.lastSuccessfulCheckAtUtc ?? item.lastAttemptAtUtc)}
													</div>
												</td>

												<td class="py-3 align-top text-right whitespace-nowrap">
													<div class="inline-flex items-center justify-end gap-1.5">
														{#if item.lastFailureOutcome === 'MissingApplicantData' || item.lastFailureOutcome === 'MISSING_ENQUIRY_FIELDS'}
															<a
																href={`/visas/${item.entityId}`}
																class="inline-flex h-7 items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 text-xs font-medium text-amber-800 hover:bg-amber-500/20 dark:text-amber-200 transition-colors"
															>
																<span>Fix Details</span>
																<ExternalLink class="h-3 w-3" />
															</a>
														{/if}
														{#if item.governmentStatus.toLowerCase() === 'needs correction' || item.processingStatus.toLowerCase() === 'needs correction'}
															<a
																href="https://www.evisa.gov.bh/VISA/visaInput"
																target="_blank"
																rel="noopener noreferrer"
																title="Open Bahrain eVisa portal to correct application"
																class="inline-flex h-7 items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-500/20 dark:text-rose-300 transition-colors"
															>
																<span>Correct on Portal</span>
																<ExternalLink class="h-3 w-3" />
															</a>
														{/if}
														{#if isFinalOrRejected}
															<span class="text-xs text-slate-600 dark:text-slate-300">Done</span>
														{:else}
															<Button
																type="button"
																size="sm"
																variant="outline"
																onclick={() => handleSyncSingle(item.entityId)}
																disabled={syncingBatch || syncingRowId !== null}
																class="h-7 text-xs gap-1 px-2.5 cursor-pointer"
															>
																{#if syncingRowId === item.entityId}
																	<Loader2 class="h-3 w-3 animate-spin" />
																	<span>Checking...</span>
																{:else}
																	<RefreshCw class="h-3 w-3" />
																	<span>Check Now</span>
																{/if}
															</Button>
														{/if}
													</div>
												</td>
											</tr>
										{/each}
									</tbody>
								</table>
							</div>

							<div class="pt-4">
								<PaginationControls
									currentPage={trackedPage}
									pageSize={trackedPageSize}
									totalItems={trackedTotal}
									itemLabel="visa"
									onPageChange={(p) => { trackedPage = p; loadTrackedVisas(); }}
									onPageSizeChange={(s) => { trackedPageSize = s; trackedPage = 1; loadTrackedVisas(); }}
								/>
							</div>
						{/if}
					{:else if activeTab === 'runs'}
						{#if runs.length === 0}
							<div class="py-12 text-center space-y-1">
								<p class="text-sm font-medium text-foreground">No check history yet</p>
								<p class="text-xs text-slate-600 dark:text-slate-300">
									Each automatic round or manual check will appear here with how many visas updated.
								</p>
							</div>
						{:else}
							<div class="overflow-x-auto">
								<table class="w-full text-xs text-left">
									<thead class="border-b border-border text-slate-600 dark:text-slate-300">
										<tr>
											<th class="py-2.5 pr-3 font-semibold">Check Type</th>
											<th class="py-2.5 pr-3 font-semibold">Result</th>
											<th class="py-2.5 pr-3 font-semibold">Started (Bahrain)</th>
											<th class="py-2.5 pr-3 font-semibold">Time Taken</th>
											<th class="py-2.5 pr-3 font-semibold">Visas Checked</th>
											<th class="py-2.5 font-semibold">Details</th>
										</tr>
									</thead>
									<tbody class="divide-y divide-border">
										{#each runs as run (run.id)}
											{@const runStatus = formatRunStatus(run.status)}
											<tr class="hover:bg-muted/30">
												<td class="py-3 pr-3 font-medium text-foreground">
													{formatRunType(run.runType)}
													<span class="ml-1 text-slate-600 dark:text-slate-300 font-normal">#{run.id}</span>
												</td>
												<td class="py-3 pr-3">
													<Badge variant={runStatus.variant}>{runStatus.label}</Badge>
												</td>
												<td class="py-3 pr-3 whitespace-nowrap">{formatTime(run.startedAtUtc)}</td>
												<td class="py-3 pr-3 tabular-nums">{formatDurationFriendly(run.durationMs)}</td>
												<td class="py-3 pr-3 tabular-nums">
													<span class="font-medium text-foreground">{run.processedCount} checked</span>
													<span class="text-slate-600 dark:text-slate-300">
														({run.successfulCount} ok{run.failedCount > 0 ? `, ${run.failedCount} failed` : ''})
													</span>
												</td>
												<td class="py-3 text-slate-600 dark:text-slate-300 max-w-xs truncate">
													{run.errorSummary || 'Completed normally'}
												</td>
											</tr>
										{/each}
									</tbody>
								</table>
							</div>

							<div class="pt-4">
								<PaginationControls
									currentPage={runsPage}
									pageSize={runsPageSize}
									totalItems={runsTotal}
									itemLabel="check run"
									onPageChange={(p) => { runsPage = p; loadRuns(); }}
									onPageSizeChange={(s) => { runsPageSize = s; runsPage = 1; loadRuns(); }}
								/>
							</div>
						{/if}
					{:else if activeTab === 'settings'}
						<form onsubmit={handleSaveSettings} class="max-w-4xl space-y-6">
							{#if settingsError}
								<Alert.Root variant="destructive">
									<AlertCircle class="h-4 w-4" />
									<Alert.Description class="text-xs">{settingsError}</Alert.Description>
								</Alert.Root>
							{/if}

							{#if settingsNotice}
								<Alert.Root variant="default">
									<CheckCircle2 class="h-4 w-4 text-emerald-600" />
									<Alert.Description class="text-xs">{settingsNotice}</Alert.Description>
								</Alert.Root>
							{/if}

							<!-- Step 1: Master Switch & Scheduled Turn-Off -->
							<div class="space-y-4">
								<label class="flex items-start justify-between gap-4 cursor-pointer">
									<div>
										<div class="text-sm font-semibold text-foreground">Turn on automatic system tracking</div>
										<div class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
											When on, the system checks waiting Bahrain visas automatically in the background. Turn off anytime to pause all automatic checks.
										</div>
									</div>
									<input
										type="checkbox"
										bind:checked={settingsForm.portalSyncEnabled}
										class="mt-1 h-4 w-4 accent-primary shrink-0 cursor-pointer"
									/>
								</label>

								{#if settingsForm.portalSyncEnabled}
									<div class="border-t border-border pt-4 space-y-3">
										<div>
											<div class="text-xs font-semibold text-foreground flex items-center gap-1.5">
												<Clock class="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
												<span>Turn off automatically at a specific date &amp; time (optional)</span>
											</div>
											<p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
												Pick a time in Bahrain (AST) when system tracking should stop completely until turned back on.
											</p>
										</div>

										<div class="flex flex-wrap items-center gap-2">
											<button
												type="button"
												onclick={() => setTurnOffInHours(1)}
												class="px-2.5 py-1.5 rounded-md border border-border bg-background hover:bg-muted/40 text-xs font-medium text-foreground cursor-pointer"
											>
												In 1 hour
											</button>
											<button
												type="button"
												onclick={() => setTurnOffInHours(2)}
												class="px-2.5 py-1.5 rounded-md border border-border bg-background hover:bg-muted/40 text-xs font-medium text-foreground cursor-pointer"
											>
												In 2 hours
											</button>
											<button
												type="button"
												onclick={() => setTurnOffAtBahrainClock(18, 0)}
												class="px-2.5 py-1.5 rounded-md border border-border bg-background hover:bg-muted/40 text-xs font-medium text-foreground cursor-pointer"
											>
												6:00 PM Bahrain
											</button>
											<button
												type="button"
												onclick={() => setTurnOffAtBahrainClock(22, 0)}
												class="px-2.5 py-1.5 rounded-md border border-border bg-background hover:bg-muted/40 text-xs font-medium text-foreground cursor-pointer"
											>
												10:00 PM Bahrain
											</button>
											{#if scheduledTurnOffBahrainInput}
												<button
													type="button"
													onclick={() => (scheduledTurnOffBahrainInput = '')}
													class="px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 hover:underline cursor-pointer"
												>
													Clear timer
												</button>
											{/if}
										</div>

										<div class="max-w-xs">
											<label for="scheduledTurnOffBahrainInput" class="block text-xs font-medium text-foreground">
												Turn-off date &amp; time (Bahrain time)
											</label>
											<input
												id="scheduledTurnOffBahrainInput"
												type="datetime-local"
												bind:value={scheduledTurnOffBahrainInput}
												class="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
											/>
										</div>
									</div>
								{/if}

								<!-- Daily Recurring Off-Hours -->
								<div class="border-t border-border pt-4 space-y-3">
									<label class="flex items-start justify-between gap-4 cursor-pointer">
										<div>
											<div class="text-xs font-semibold text-foreground">Daily off-hours schedule (repeat every day)</div>
											<div class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
												Automatically pause checking every day during closing hours and resume the next morning (Bahrain time).
											</div>
										</div>
										<input
											type="checkbox"
											bind:checked={settingsForm.dailyQuietHoursEnabled}
											class="mt-1 h-4 w-4 accent-primary shrink-0 cursor-pointer"
										/>
									</label>

									{#if settingsForm.dailyQuietHoursEnabled}
										<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md pt-1">
											<div>
												<label for="quietHoursStartBahrain" class="block text-xs font-medium text-foreground">
													Turn off every day at (Bahrain)
												</label>
												<input
													id="quietHoursStartBahrain"
													type="time"
													bind:value={settingsForm.quietHoursStartBahrain}
													class="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
												/>
											</div>
											<div>
												<label for="quietHoursEndBahrain" class="block text-xs font-medium text-foreground">
													Turn back on at (Bahrain)
												</label>
												<input
													id="quietHoursEndBahrain"
													type="time"
													bind:value={settingsForm.quietHoursEndBahrain}
													class="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
												/>
											</div>
										</div>
										<p class="text-xs text-slate-600 dark:text-slate-300">
											Checks will pause every day from <strong>{formatTime24To12(settingsForm.quietHoursStartBahrain)}</strong> to <strong>{formatTime24To12(settingsForm.quietHoursEndBahrain)}</strong> Bahrain time.
										</p>
									{/if}
								</div>
							</div>

							<!-- Step 2: Easy Speed Presets + Manual Numbers -->
							<div class="border-t border-border pt-5 space-y-4">
								<div>
									<div class="text-sm font-semibold text-foreground">How often and how many to check</div>
									<p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
										Pick a quick preset or type any numbers you want below.
									</p>
								</div>

								<div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
									{#each SCHEDULE_PRESETS as preset (preset.id)}
										<button
											type="button"
											onclick={() => applyPreset(preset)}
											class="text-left rounded-lg px-3.5 py-2.5 border transition-colors cursor-pointer {activePresetId === preset.id
												? 'border-primary bg-primary/8'
												: 'border-border bg-background hover:bg-muted/40'}"
										>
											<div class="text-xs font-semibold text-foreground">{preset.name}</div>
											<div class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{preset.summary}</div>
										</button>
									{/each}
								</div>

								<div class="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-1">
									<div>
										<label for="pollIntervalMinutes" class="block text-xs font-medium text-foreground">
											Check for waiting visas every (minutes)
										</label>
										<input
											id="pollIntervalMinutes"
											type="number"
											min="1"
											max="1440"
											bind:value={settingsForm.pollIntervalMinutes}
											class="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm tabular-nums"
										/>
										<p class="mt-1 text-xs text-slate-600 dark:text-slate-300">
											Currently: {formatMinutesFriendly(settingsForm.pollIntervalMinutes)} (1–1,440 min)
										</p>
									</div>

									<div>
										<label for="perVisaCooldownMinutes" class="block text-xs font-medium text-foreground">
											Wait before rechecking the same visa (minutes)
										</label>
										<input
											id="perVisaCooldownMinutes"
											type="number"
											min="5"
											max="1440"
											bind:value={settingsForm.perVisaCooldownMinutes}
											class="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm tabular-nums"
										/>
										<p class="mt-1 text-xs text-slate-600 dark:text-slate-300">
											Currently: {formatMinutesFriendly(settingsForm.perVisaCooldownMinutes)} (5–1,440 min)
										</p>
									</div>

									<div>
										<label for="batchSize" class="block text-xs font-medium text-foreground">
											Max visas checked per round (queue size)
										</label>
										<input
											id="batchSize"
											type="number"
											min="1"
											max="100"
											bind:value={settingsForm.batchSize}
											class="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm tabular-nums"
										/>
										<p class="mt-1 text-xs text-slate-600 dark:text-slate-300">
											Up to {settingsForm.batchSize} visas each round (1–100)
										</p>
									</div>
								</div>
							</div>

							<!-- Step 3: Automatic Updates -->
							<div class="border-t border-border pt-5 space-y-3">
								<div>
									<div class="text-sm font-semibold text-foreground">What updates should happen automatically?</div>
									<p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
										Choose which Bahrain eVisa website results should update the booking status automatically.
									</p>
								</div>

								<div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
									<label class="flex items-start gap-2.5 cursor-pointer">
										<input
											type="checkbox"
											bind:checked={settingsForm.autoMoveToGovtProcessing}
											class="mt-0.5 h-4 w-4 accent-primary cursor-pointer"
										/>
										<span class="text-xs">
											<span class="block font-medium text-foreground">Move to "Govt Portal Processing"</span>
											<span class="text-slate-600 dark:text-slate-300">When the Bahrain website says Under Review</span>
										</span>
									</label>

									<label class="flex items-start gap-2.5 cursor-pointer">
										<input
											type="checkbox"
											bind:checked={settingsForm.autoApplyApproval}
											class="mt-0.5 h-4 w-4 accent-primary cursor-pointer"
										/>
										<span class="text-xs">
											<span class="block font-medium text-foreground">Mark visa as "Approved"</span>
											<span class="text-slate-600 dark:text-slate-300">When the Bahrain website approves the visa</span>
										</span>
									</label>

									<label class="flex items-start gap-2.5 cursor-pointer">
										<input
											type="checkbox"
											bind:checked={settingsForm.autoApplyPrinted}
											class="mt-0.5 h-4 w-4 accent-primary cursor-pointer"
										/>
										<span class="text-xs">
											<span class="block font-medium text-foreground">Mark visa as "Printed"</span>
											<span class="text-slate-600 dark:text-slate-300">Finishes checking automatically once printed</span>
										</span>
									</label>

									<label class="flex items-start gap-2.5 cursor-pointer">
										<input
											type="checkbox"
											bind:checked={settingsForm.autoApplyRejection}
											class="mt-0.5 h-4 w-4 accent-primary cursor-pointer"
										/>
										<span class="text-xs">
											<span class="block font-medium text-foreground">Mark visa as "Reject Pending"</span>
											<span class="text-slate-600 dark:text-slate-300">When the Bahrain website rejects the visa</span>
										</span>
									</label>
								</div>
							</div>

							<!-- Step 4: More Options (Delays, timeouts & retries) -->
							<div class="border-t border-border pt-4">
								<button
									type="button"
									onclick={() => (showTechnicalLimits = !showTechnicalLimits)}
									class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-foreground cursor-pointer"
								>
									<span>More options (delays, timeouts &amp; retries)</span>
									{#if showTechnicalLimits}
										<ChevronUp class="h-3.5 w-3.5" />
									{:else}
										<ChevronDown class="h-3.5 w-3.5" />
									{/if}
								</button>

								{#if showTechnicalLimits}
									<div class="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-5">
										<div>
											<label for="delayBetweenChecksMs" class="block text-xs font-medium text-foreground">
												Pause between each visa check (ms)
											</label>
											<input
												id="delayBetweenChecksMs"
												type="number"
												min="0"
												max="10000"
												step="100"
												bind:value={settingsForm.delayBetweenChecksMs}
												class="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm tabular-nums"
											/>
											<p class="mt-1 text-xs text-slate-600 dark:text-slate-300">
												Prevents overloading the website (1,000 ms = 1 sec)
											</p>
										</div>

										<div>
											<label for="liveCheckerTimeoutSeconds" class="block text-xs font-medium text-foreground">
												Website timeout (seconds)
											</label>
											<input
												id="liveCheckerTimeoutSeconds"
												type="number"
												min="10"
												max="300"
												bind:value={settingsForm.liveCheckerTimeoutSeconds}
												class="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm tabular-nums"
											/>
											<p class="mt-1 text-xs text-slate-600 dark:text-slate-300">
												How long to wait if the site is slow (10–300 s)
											</p>
										</div>

										<div>
											<label for="monitoringMaxRetries" class="block text-xs font-medium text-foreground">
												Retries before flagging staff
											</label>
											<input
												id="monitoringMaxRetries"
												type="number"
												min="0"
												max="10"
												bind:value={settingsForm.monitoringMaxRetries}
												class="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm tabular-nums"
											/>
											<p class="mt-1 text-xs text-slate-600 dark:text-slate-300">
												Retries allowed if a check fails (0–10)
											</p>
										</div>
									</div>
								{/if}
							</div>

							<!-- Save & Reset Footer -->
							<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border pt-4">
								<span class="text-xs text-slate-600 dark:text-slate-300">
									{#if savedSettings.updatedAtUtc}
										Last saved {formatTime(savedSettings.updatedAtUtc)}.
									{:else}
										Using default server settings.
									{/if}
								</span>
								<div class="flex items-center gap-2 self-end sm:self-auto">
									<Button
										type="button"
										variant="outline"
										size="sm"
										onclick={handleResetSettings}
										disabled={savingSettings || resettingSettings}
										class="gap-1.5 text-xs cursor-pointer"
									>
										<RotateCcw class="h-3.5 w-3.5" />
										<span>{resettingSettings ? 'Resetting...' : 'Reset to Defaults'}</span>
									</Button>
									<Button
										type="submit"
										size="sm"
										disabled={savingSettings || resettingSettings}
										class="gap-1.5 text-xs cursor-pointer"
									>
										{#if savingSettings}
											<Loader2 class="h-3.5 w-3.5 animate-spin" />
											<span>Saving...</span>
										{:else}
											<Save class="h-3.5 w-3.5" />
											<span>Save Settings</span>
										{/if}
									</Button>
								</div>
							</div>
						</form>
					{:else if actions.length === 0}
						<div class="py-12 text-center space-y-1">
							<p class="text-sm font-medium text-foreground">No AI suggestions right now</p>
							<p class="text-xs text-slate-600 dark:text-slate-300">
								When the AI helper suggests a status update, it will wait here for staff approval.
							</p>
						</div>
					{:else}
						<div class="overflow-x-auto">
							<table class="w-full text-xs text-left">
								<thead class="border-b border-border text-slate-600 dark:text-slate-300">
									<tr>
										<th class="py-2.5 pr-3 font-semibold">Suggestion</th>
										<th class="py-2.5 pr-3 font-semibold">Visa</th>
										<th class="py-2.5 pr-3 font-semibold">Suggested Status</th>
										<th class="py-2.5 pr-3 font-semibold">Confidence</th>
										<th class="py-2.5 pr-3 font-semibold">Review Status</th>
										<th class="py-2.5 font-semibold">Created</th>
									</tr>
								</thead>
								<tbody class="divide-y divide-border">
									{#each actions as act (act.id)}
										<tr class="hover:bg-muted/30">
											<td class="py-3 pr-3 font-medium">{act.actionType}</td>
											<td class="py-3 pr-3 font-mono">
												<a href={`/visas/${act.entityId}`} class="text-primary hover:underline">
													{act.serviceType} #{act.entityId}{act.applicantId ? ` (App ${act.applicantId})` : ''}
												</a>
											</td>
											<td class="py-3 pr-3">{act.proposedValue}</td>
											<td class="py-3 pr-3 tabular-nums">{(act.confidenceScore * 100).toFixed(0)}%</td>
											<td class="py-3 pr-3">
												<Badge variant={act.status === 'Pending' ? 'secondary' : act.status === 'Failed' ? 'destructive' : 'default'}>
													{act.status}
												</Badge>
											</td>
											<td class="py-3 whitespace-nowrap">{formatTime(act.createdAtUtc)}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>

						<div class="pt-4">
							<PaginationControls
								currentPage={actionsPage}
								pageSize={actionsPageSize}
								totalItems={actionsTotal}
								itemLabel="suggestion"
								onPageChange={(p) => { actionsPage = p; loadActions(); }}
								onPageSizeChange={(s) => { actionsPageSize = s; actionsPage = 1; loadActions(); }}
							/>
						</div>
					{/if}
				</div>
			</section>
		{/if}
	</div>

	<!-- Failure Reason Popup -->
	{#if selectedFailureItem}
		{@const failItem = selectedFailureItem}
		<div
			class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
			role="dialog"
			aria-modal="true"
			aria-labelledby="failure-modal-title"
			onclick={(e) => {
				if (e.target === e.currentTarget) selectedFailureItem = null;
			}}
			onkeydown={(e) => {
				if (e.key === 'Escape') selectedFailureItem = null;
			}}
			tabindex="-1"
		>
			<div class="w-full max-w-md rounded-xl border border-border bg-card shadow-xl overflow-hidden">
				<div class="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
					<div>
						<h3 id="failure-modal-title" class="text-base font-semibold text-foreground">
							Why the check failed
						</h3>
						<p class="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
							<span class="font-mono font-semibold text-foreground">{failItem.documentNumber || `#${failItem.entityId}`}</span>
							{#if failItem.applicantNames}
								· {failItem.applicantNames}
							{/if}
						</p>
					</div>
					<button
						type="button"
						onclick={() => (selectedFailureItem = null)}
						aria-label="Close popup"
						class="rounded-md p-1 text-slate-600 hover:bg-muted hover:text-foreground dark:text-slate-300 cursor-pointer"
					>
						<X class="h-4 w-4" />
					</button>
				</div>

				<div class="p-5 space-y-4 text-xs">
					<div class="rounded-lg border border-rose-500/30 bg-rose-500/8 p-3.5 space-y-1.5">
						<div class="font-semibold text-rose-700 dark:text-rose-300">
							{formatFailureOutcome(failItem.lastFailureOutcome)}
							{#if failItem.consecutiveFailures > 0}
								<span class="font-normal">({failItem.consecutiveFailures} {failItem.consecutiveFailures === 1 ? 'attempt' : 'attempts'})</span>
							{/if}
						</div>
						<p class="text-sm text-foreground leading-relaxed">
							{resolveFailureReason(failItem)}
						</p>
					</div>

					<div class="grid grid-cols-2 gap-3 text-xs">
						<div>
							<span class="block text-slate-600 dark:text-slate-300">Gov Ref on Booking</span>
							<span class="font-mono font-medium text-foreground">{failItem.govtTrackingId || 'Missing'}</span>
						</div>
						<div>
							<span class="block text-slate-600 dark:text-slate-300">Last Attempt (Bahrain)</span>
							<span class="font-medium text-foreground">{formatTime(failItem.lastAttemptAtUtc)}</span>
						</div>
					</div>
				</div>

				<div class="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-5 py-3">
					<a
						href={`/visas/${failItem.entityId}`}
						class="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
					>
						<span>Open Booking</span>
						<ExternalLink class="h-3.5 w-3.5" />
					</a>

					<div class="flex items-center gap-2">
						<Button
							type="button"
							variant="outline"
							size="sm"
							onclick={() => handleRecheckFromFailureModal(failItem.entityId)}
							disabled={syncingBatch || syncingRowId !== null}
							class="h-8 text-xs gap-1.5 cursor-pointer"
						>
							{#if syncingRowId === failItem.entityId}
								<Loader2 class="h-3.5 w-3.5 animate-spin" />
								<span>Checking...</span>
							{:else}
								<RefreshCw class="h-3.5 w-3.5" />
								<span>Check Now</span>
							{/if}
						</Button>
						<Button
							type="button"
							size="sm"
							onclick={() => (selectedFailureItem = null)}
							class="h-8 text-xs cursor-pointer"
						>
							Close
						</Button>
					</div>
				</div>
			</div>
		</div>
	{/if}
{/if}
