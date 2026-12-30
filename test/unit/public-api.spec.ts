import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { H3Event } from 'h3';
import { connectionStatusTone } from '#shared/constants/connection-status';
import { modularFetch } from '../../server/utils/modular/client';
import { toDto, toPage } from '../../server/utils/modular/jsonapi';
import { toQuery } from '../../server/utils/modular/query';
import { fetchSiteAction } from '../../server/utils/modular/site-actions';
import { fetchSiteBackups } from '../../server/utils/modular/site-backups';
import { fetchSiteBrokenLinks } from '../../server/utils/modular/site-broken-links';
import { fetchSiteScans } from '../../server/utils/modular/site-scans';
import { updateSiteTags } from '../../server/utils/modular/site-tags';
import { fetchSiteUptime } from '../../server/utils/modular/site-uptime';
import { related, toSite } from '../../server/utils/modular/sites';
import { fetchVulnerabilities } from '../../server/utils/modular/vulnerabilities';
import { readSiteSelection } from '../../server/utils/validation';

const event = {} as H3Event;

function stubApi(document: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(Response.json(document));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.stubGlobal('readApiKeyToken', async () => 'test-token');
  vi.stubGlobal('modularFetch', modularFetch);
  vi.stubGlobal('toQuery', toQuery);
  vi.stubGlobal('toDto', toDto);
  vi.stubGlobal('toPage', toPage);
  vi.stubGlobal('related', related);
  vi.stubGlobal('toSite', toSite);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('site detail lists', () => {
  it.each([
    ['backups', fetchSiteBackups, '/site-backups', 'filter[site][]'],
    ['broken links', fetchSiteBrokenLinks, '/site-broken-link-issues', 'filter[site]'],
    ['malware scans', fetchSiteScans, '/site-scans', 'filter[site][]'],
  ])('asks for the %s of one site', async (_label, fetchList, path, filter) => {
    const fetchMock = stubApi({ data: [] });

    await fetchList(event, '12');

    const [input, init] = fetchMock.mock.calls[0]!;
    const url = new URL(input);
    expect(init.method).toBe('GET');
    expect(url.pathname).toBe(`/api/public/v1${path}`);
    expect([...url.searchParams].sort()).toEqual([[filter, '12'], ['page[size]', '5'], ['sort', '-created_at']]);
  });
});

describe('site uptime', () => {
  const read = async (attributes: unknown) => {
    stubApi({ data: { type: 'site-uptime-summaries', id: '12', attributes } });
    return (await fetchSiteUptime(event, '12')).uptime;
  };

  it('reads the resource attributes and drops a ping error that is not text', async () => {
    const uptime = await read({
      configured: true,
      status: 'down',
      last_ping: { at: null, status: 'down', status_code: 500, response_time_ms: null, error: { trace: 'x' } },
    });

    expect(uptime).toMatchObject({ configured: true, status: 'down' });
    expect(uptime.last_ping?.error).toBeNull();
  });

  it('keeps a ping error that is text', async () => {
    const uptime = await read({
      configured: true,
      last_ping: { at: null, status: 'down', status_code: null, response_time_ms: null, error: 'Timed out' },
    });

    expect(uptime.last_ping?.error).toBe('Timed out');
  });

  it('keeps an unmonitored site empty', async () => {
    const uptime = await read({
      configured: false,
      enabled: null,
      status: null,
      status_since: null,
      last_ping: null,
      availability: null,
    });

    expect(uptime).toEqual({
      configured: false,
      enabled: null,
      status: null,
      status_since: null,
      last_ping: null,
      availability: null,
    });
  });
});

describe('vulnerabilities', () => {
  it('asks for sites and component, resolves them and drops other attributes', async () => {
    const fetchMock = stubApi({
      data: [{
        type: 'vulnerabilities',
        id: '1',
        attributes: { name: 'Example issue', severity: 'h', extra: 'x' },
        relationships: {
          sites: { data: [{ type: 'sites', id: '2' }, { type: 'sites', id: '3' }] },
          component: { data: { type: 'components', id: '4' } },
        },
      }],
      included: [
        { type: 'sites', id: '9', attributes: { name: 'Unrelated' } },
        { type: 'sites', id: '2', attributes: { name: 'First', extra: 'x' } },
        { type: 'sites', id: '3', attributes: { name: 'Second' } },
        { type: 'components', id: '4', attributes: { name: 'Plugin', type: 'plugin', slug: 'plugin', extra: 'x' } },
      ],
    });

    const [vulnerability] = (await fetchVulnerabilities(event)).items;

    const { searchParams } = new URL(fetchMock.mock.calls[0]![0]);

    expect(searchParams.get('include')?.split(',').sort()).toEqual(['component', 'sites']);
    expect(searchParams.get('fields[vulnerabilities]')?.split(',')).toContain('discovered_at');
    expect(vulnerability).not.toHaveProperty('extra');
    expect(vulnerability?.sites).toEqual([{ id: '2', name: 'First' }, { id: '3', name: 'Second' }]);
    expect(vulnerability?.component).toEqual({ id: '4', name: 'Plugin', type: 'plugin', slug: 'plugin' });
  });
});

describe('site action steps', () => {
  it('keeps the steps linked to the action, in its order', async () => {
    const step = (id: string) => ({ type: 'steps', id, attributes: { type: `step_${id}`, status: 'done', extra: 'x' } });
    const fetchMock = stubApi({
      data: {
        type: 'site-actions',
        id: '1',
        attributes: { type: 'manager.safe_upgrade', status: 'done' },
        relationships: { items: { data: [{ type: 'steps', id: '7' }, { type: 'steps', id: '6' }] } },
      },
      included: [step('6'), step('7'), step('8')],
    });

    const { action } = await fetchSiteAction(event, '1');

    expect(new URL(fetchMock.mock.calls[0]![0]).searchParams.get('include')?.split(',')).toContain('items');
    expect(action.steps?.map(({ id, type }) => [id, type])).toEqual([['7', 'step_7'], ['6', 'step_6']]);
    expect(action.steps?.[0]).not.toHaveProperty('extra');
  });
});

describe('site tags', () => {
  it('sends integer ids in a JSON body', async () => {
    const fetchMock = stubApi({ data: { type: 'sites', id: '12', attributes: {} } });

    await updateSiteTags(event, '12', { addTagIds: [2], removeTagIds: [3] });

    const [input, init] = fetchMock.mock.calls[0]!;
    expect(init.method).toBe('PATCH');
    expect(new URL(input).pathname).toBe('/api/public/v1/sites/12/tags');
    expect(new Headers(init.headers).get('content-type')).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ add_tags: [2], remove_tags: [3] });
  });
});

describe('readSiteSelection', () => {
  const ids = (length: number) => Array.from({ length }, (_, index) => index + 1);

  it('accepts 50 sites and refuses 51', () => {
    expect(readSiteSelection(ids(50))).toHaveLength(50);
    expect(() => readSiteSelection(ids(51))).toThrow(expect.objectContaining({ statusCode: 400 }));
  });
});

describe('connectionStatusTone', () => {
  it.each([
    ['maintaining', 'success'],
    ['some_error_code', 'error'],
    [null, 'neutral'],
  ])('maps %s to %s', (status, tone) => {
    expect(connectionStatusTone(status)).toBe(tone);
  });
});
