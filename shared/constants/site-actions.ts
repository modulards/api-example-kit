export const SITE_ACTION_STATUSES = ['pending', 'in_progress', 'failed', 'done', 'requires_action'] as const;
export type SiteActionStatusValue = typeof SITE_ACTION_STATUSES[number];

export const SITE_ACTION_ORIGINS = ['dashboard', 'agent', 'schedule', 'system'] as const;

/** @see https://api.docs.modulards.com/modular-ds-public-api/site-actions/list-site-actions */
export const SITE_ACTION_TYPES = [
  'manager.install',
  'manager.upgrade',
  'manager.safe_upgrade',
  'security.patchstack.create',
  'security.patchstack.remove',
] as const;

export const SITE_ACTION_ITEM_TYPES = [
  'security.patchstack.trial_check',
] as const;
