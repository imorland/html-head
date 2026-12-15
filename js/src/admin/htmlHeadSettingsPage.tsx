import app from 'flarum/admin/app';
import ExtensionPage, { type ExtensionPageAttrs } from 'flarum/admin/components/ExtensionPage';
import SettingsSection from 'flarum/admin/components/SettingsSection';
import type { TabItem } from 'flarum/common/components/Tabs';
import type ItemList from 'flarum/common/utils/ItemList';
import type Mithril from 'mithril';
import HeadItemList from './components/HeadItemList';

export default class HtmlHeadSettingsPage extends ExtensionPage {
  pageTabItems(): ItemList<TabItem> {
    const items = super.pageTabItems();

    items.add('items', { id: 'items', label: app.translator.trans('ianm-html-head.admin.tabs.items'), icon: 'fas fa-code' }, 100);
    items.add('help', { id: 'help', label: app.translator.trans('ianm-html-head.admin.tabs.help'), icon: 'fas fa-circle-question' }, 90);

    return items;
  }

  pageTabContent(tab: string, vnode: Mithril.VnodeDOM<ExtensionPageAttrs, this>): Mithril.Children {
    if (tab === 'items') return <HeadItemList />;
    if (tab === 'help') return this.help();

    return super.pageTabContent(tab, vnode);
  }

  help(): Mithril.Children {
    return (
      <>
        <SettingsSection
          icon="fas fa-bolt"
          label={app.translator.trans('ianm-html-head.admin.help.preconnect_title')}
          description={app.translator.trans('ianm-html-head.admin.help.preconnect')}
        />
        <SettingsSection
          icon="fas fa-window-restore"
          label={app.translator.trans('ianm-html-head.admin.help.pages_title')}
          description={app.translator.trans('ianm-html-head.admin.help.pages')}
        />
        <SettingsSection
          icon="fas fa-database"
          label={app.translator.trans('ianm-html-head.admin.help.cache_title')}
          description={app.translator.trans('ianm-html-head.admin.help.cache')}
        />
      </>
    );
  }
}
