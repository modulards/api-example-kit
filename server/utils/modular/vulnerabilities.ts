import type { H3Event } from 'h3';
import type { VulnerabilityComponentType, VulnerabilitySeverity } from '#shared/constants/vulnerabilities';
import type { CollectionDocument, ResourceObject } from '#shared/types/jsonapi';
import type {
  Page,
  Vulnerability,
  VulnerabilityAttributes,
  VulnerabilityComponentRef,
} from '#shared/types/modular';

export const VULNERABILITY_FIELDS = [
  'name',
  'description',
  'severity',
  'score',
  'affected_version_range',
  'unfixed',
  'discovered_at',
  'source_name',
  'source_url',
] as const satisfies readonly (keyof VulnerabilityAttributes)[];

export function toVulnerability(
  resource: ResourceObject<VulnerabilityAttributes>,
  included: ResourceObject[] = [],
): Vulnerability {
  const sites = related<{ name: string }>(resource, included, 'sites');
  const component = related<Omit<VulnerabilityComponentRef, 'id'>>(resource, included, 'component')[0];

  return {
    ...toDto(resource, VULNERABILITY_FIELDS),
    sites: sites.map((site) => ({ id: site.id, name: site.attributes?.name ?? '' })),
    component: component?.attributes
      ? {
          id: component.id,
          name: component.attributes.name,
          type: component.attributes.type,
          slug: component.attributes.slug,
        }
      : null,
  };
}

export interface VulnerabilitiesListInput {
  severity?: VulnerabilitySeverity[];
  componentType?: VulnerabilityComponentType[];
  page?: number;
}

/** Sends no sort: the default order is already worst-first. @see https://api.docs.modulards.com/modular-ds-public-api/security-health/vulnerabilities/list-vulnerabilities */
export async function fetchVulnerabilities(event: H3Event, input: VulnerabilitiesListInput = {}): Promise<Page<Vulnerability>> {
  const query = toQuery({
    filter: { severity: input.severity, component_type: input.componentType },
    page: input.page,
    include: ['sites', 'component'],
    fields: { vulnerabilities: VULNERABILITY_FIELDS, sites: ['name'] },
  });
  const { data } = await modularFetch<CollectionDocument<VulnerabilityAttributes>>(event, {
    path: '/vulnerabilities',
    query,
  });
  return toPage(data, (resource) => toVulnerability(resource, data.included ?? []));
}
