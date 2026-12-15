import { jest } from '@jest/globals';
import app from 'flarum/admin/app';
import mq from 'mithril-query';
import HtmlHeadSettingsPage from '../../../src/admin/htmlHeadSettingsPage';
import bootAdmin, { settle, text } from './boot';

const row = (id: string, description: string, location: string, sortOrder: number) => ({
  type: 'html-headers',
  id,
  attributes: { description, location, sortOrder, type: 'raw', pages: ['forum'], active: true, attributes: {} },
});

let request: ReturnType<typeof jest.spyOn>;

beforeAll(() => {
  bootAdmin();

  app.data.extensions = {
    'ianm-html-head': {
      id: 'ianm-html-head',
      name: 'ianm/html-head',
      version: '2.1.0',
      description: '',
      icon: { name: 'fas fa-heading' },
      links: { authors: [] },
      extra: { 'flarum-extension': { title: 'HTML Head Items' } },
    },
  } as any;
  app.data.settings.extensions_enabled = JSON.stringify(['ianm-html-head']);
});

beforeEach(() => {
  request = jest.spyOn(app, 'request').mockImplementation(((options: any) => {
    if (options.method === 'PATCH') return Promise.resolve({ data: options.body.data });
    if (options.method === 'DELETE') return Promise.resolve(null);

    return Promise.resolve({ data: [row('1', 'Ad network', 'head', 0), row('2', 'Chat widget', 'foot', 0), row('3', 'Analytics', 'foot', 1)] });
  }) as never);
});

afterEach(() => jest.restoreAllMocks());

async function openPage(attrs = {}) {
  const page = mq(HtmlHeadSettingsPage, { id: 'ianm-html-head', routeName: 'extension', ...attrs } as any);
  await settle();
  page.redraw();

  return page;
}

const section = (page: any, location: string) => page.rootEl.querySelector(`#ianm-html-head-section-${location}`) as HTMLElement;

it('lists the head and footer items in a section each', async () => {
  const page = await openPage();

  expect(section(page, 'head').textContent).toContain('Ad network');
  expect(section(page, 'head').textContent).not.toContain('Analytics');
  expect(section(page, 'foot').textContent).toContain('Chat widget');
  expect(section(page, 'foot').textContent).toContain('Analytics');
});

it('explains how items work in a tab of its own', async () => {
  const items = await openPage();
  expect(text(items)).not.toContain('preconnect');

  const help = await openPage({ tab: 'help' });
  expect(text(help)).toContain('preconnect');
  expect(text(help)).not.toContain('Ad network');
});

it('reorders items within their section only', async () => {
  const page = await openPage();
  const drag = (location: string, index: number, type: string) =>
    page.trigger(
      `#ianm-html-head-section-${location} tbody tr:nth-child(${index + 1})${type === 'dragstart' ? ' td.HtmlHeadTable-drag' : ''}`,
      type,
      {
        dataTransfer: { setData() {} },
      } as any
    );
  const saved = () => request.mock.calls.map(([o]: any) => o).filter((o: any) => o.method === 'PATCH');

  drag('head', 0, 'dragstart');
  drag('foot', 1, 'dragenter');
  drag('foot', 1, 'drop');
  drag('head', 0, 'dragend');
  expect(saved()).toEqual([]);

  drag('foot', 1, 'dragstart');
  drag('foot', 0, 'dragenter');
  drag('foot', 1, 'dragend');
  expect(saved()).toEqual([]);

  drag('foot', 1, 'dragstart');
  drag('foot', 0, 'dragenter');
  drag('foot', 0, 'drop');
  drag('foot', 1, 'dragend');
  await settle();

  expect(saved().map((o: any) => [o.body.data.id, o.body.data.attributes.sortOrder])).toEqual([
    ['3', 0],
    ['2', 1],
  ]);
  page.redraw();
  expect(section(page, 'foot').textContent).toMatch(/Analytics.*Chat widget/);
});

it.each([
  [false, 0],
  [true, 1],
])('asks in a Flarum dialog before deleting (confirmed: %s)', async (confirmed, deletions) => {
  const confirm = jest.spyOn(app, 'confirm').mockResolvedValue(confirmed as never);
  const page = await openPage();

  (section(page, 'head').querySelector('.Button--danger') as HTMLElement).click();
  await settle();

  expect(confirm).toHaveBeenCalled();
  expect(request.mock.calls.filter(([o]: any) => o.method === 'DELETE')).toHaveLength(deletions);
});

it('reloads the list after an edit, as a new location changes the order', async () => {
  const show = jest.spyOn(app.modal, 'show').mockImplementation((() => {}) as never);
  const page = await openPage();
  request.mockClear();

  page.click('#ianm-html-head-section-head tbody .Button--icon:first-child');
  (show.mock.calls[0] as any)[1].onsave();

  expect(request.mock.calls.map(([o]: any) => o.method)).toEqual(['GET']);
});
