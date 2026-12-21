export interface ViewHistoryEventMeta {
	label: string;
	badgeClass: string;
	nodeClass: string;
	cardClass: string;
	isAction: boolean;
}

const DEFAULT_META: ViewHistoryEventMeta = {
	label: 'Page View',
	badgeClass: 'border-border bg-muted/50 text-muted-foreground',
	nodeClass: 'bg-muted-foreground/75',
	cardClass: 'border-border bg-card hover:bg-muted/40',
	isAction: false
};

const EVENT_META_MAP: Record<string, ViewHistoryEventMeta> = {
	PortalCheck: {
		label: 'Govt Portal Check',
		badgeClass: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
		nodeClass: 'bg-sky-600 ring-2 ring-sky-500/25',
		cardClass: 'border-sky-500/25 bg-sky-500/5 hover:bg-sky-500/10',
		isAction: true
	},
	Approved: {
		label: 'Approved',
		badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
		nodeClass: 'bg-emerald-600 ring-2 ring-emerald-500/25',
		cardClass: 'border-emerald-500/25 bg-emerald-500/5 hover:bg-emerald-500/10',
		isAction: true
	},
	Completed: {
		label: 'Completed',
		badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
		nodeClass: 'bg-emerald-600 ring-2 ring-emerald-500/25',
		cardClass: 'border-emerald-500/25 bg-emerald-500/5 hover:bg-emerald-500/10',
		isAction: true
	},
	Rejected: {
		label: 'Rejected',
		badgeClass: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
		nodeClass: 'bg-rose-600 ring-2 ring-rose-500/25',
		cardClass: 'border-rose-500/25 bg-rose-500/5 hover:bg-rose-500/10',
		isAction: true
	},
	Cancelled: {
		label: 'Cancelled',
		badgeClass: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
		nodeClass: 'bg-rose-600 ring-2 ring-rose-500/25',
		cardClass: 'border-rose-500/25 bg-rose-500/5 hover:bg-rose-500/10',
		isAction: true
	},
	OperatorWorkComplete: {
		label: 'Operator Complete',
		badgeClass: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
		nodeClass: 'bg-indigo-600 ring-2 ring-indigo-500/25',
		cardClass: 'border-indigo-500/25 bg-indigo-500/5 hover:bg-indigo-500/10',
		isAction: true
	},
	DocUpdateRequested: {
		label: 'Doc Update Req.',
		badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
		nodeClass: 'bg-amber-600 ring-2 ring-amber-500/25',
		cardClass: 'border-amber-500/25 bg-amber-500/5 hover:bg-amber-500/10',
		isAction: true
	},
	PageView: DEFAULT_META
};

export const ACTION_FILTER_OPTIONS = [
	{ value: 'Approved', label: 'Approved' },
	{ value: 'Rejected', label: 'Rejected' },
	{ value: 'PortalCheck', label: 'Govt Portal Check' },
	{ value: 'OperatorWorkComplete', label: 'Operator Complete' },
	{ value: 'DocUpdateRequested', label: 'Doc Update Requested' },
	{ value: 'Completed', label: 'Completed' },
	{ value: 'Cancelled', label: 'Cancelled' },
	{ value: 'PageView', label: 'Page View' }
] as const;

export function getViewHistoryEventMeta(eventType?: string | null): ViewHistoryEventMeta {
	if (!eventType) return DEFAULT_META;
	return (
		EVENT_META_MAP[eventType] ?? {
			...DEFAULT_META,
			label: eventType,
			isAction: eventType !== 'PageView'
		}
	);
}
