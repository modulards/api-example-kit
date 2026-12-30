import type { H3Event } from 'h3';
import { createError } from 'h3';
import { UPTIME_AVAILABILITY_WINDOWS } from '#shared/constants/uptime';
import type { SingleDocument } from '#shared/types/jsonapi';
import type { SiteUptime, UptimeAvailability, UptimeLastPing } from '#shared/types/modular';

export const SITE_UPTIME_FIELDS = [
  'configured',
  'enabled',
  'status',
  'status_since',
  'last_ping',
  'availability',
] as const satisfies readonly (keyof SiteUptime)[];

function projectLastPing(ping: UptimeLastPing | null | undefined): UptimeLastPing | null | undefined {
  if (!ping) {
    return ping;
  }

  return {
    at: ping.at,
    status: ping.status,
    status_code: ping.status_code,
    response_time_ms: ping.response_time_ms,
    error: typeof ping.error === 'string' ? ping.error : null,
  };
}

function projectAvailability(
  availability: UptimeAvailability | null | undefined,
): UptimeAvailability | null | undefined {
  if (!availability) {
    return availability;
  }

  const projected = {} as UptimeAvailability;

  for (const window of UPTIME_AVAILABILITY_WINDOWS) {
    const measure = availability[window];
    projected[window] = {
      percentage: measure.percentage,
      total_pings: measure.total_pings,
    };
  }

  return projected;
}

/** @see https://api.docs.modulards.com/modular-ds-public-api/uptime-monitor/monitoring-results/retrieve-a-website-s-uptime */
export async function fetchSiteUptime(event: H3Event, siteId: string): Promise<{ uptime: SiteUptime }> {
  const { data } = await modularFetch<SingleDocument<SiteUptime>>(event, { path: `/sites/${siteId}/uptime` });
  const attributes = data.data?.attributes;

  if (!attributes || typeof attributes !== 'object') {
    throw createError({ statusCode: 502, statusMessage: 'Modular API returned an invalid uptime response.' });
  }

  return {
    uptime: {
      configured: attributes.configured,
      enabled: attributes.enabled,
      status: attributes.status,
      status_since: attributes.status_since,
      last_ping: projectLastPing(attributes.last_ping),
      availability: projectAvailability(attributes.availability),
    },
  };
}
