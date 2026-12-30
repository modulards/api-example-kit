export const MAX_SITES_PER_ACTION = 50;
export const MAX_SCHEDULE_DAYS = 14;

export const SITE_ACTION_STATUSES = ['pending', 'in_progress', 'failed', 'done', 'requires_action'] as const;

export const SITE_ACTION_ORIGINS = ['dashboard', 'agent', 'api', 'schedule', 'system'] as const;
