import app from 'flarum/admin/app';
import SettingsSection from 'flarum/admin/components/SettingsSection';
import Component from 'flarum/common/Component';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import type Mithril from 'mithril';
import type HeadItem from '../model/HeadItem';
import HeadItemTable from './HeadItemTable';
import HeaderModal from './HeaderModal';

export default class HeadItemList extends Component {
  loading = true;
  items: HeadItem[] = [];

  oncreate(vnode: Mithril.VnodeDOM) {
    super.oncreate(vnode);
    this.refresh();
  }

  view() {
    return (
      <div className="HtmlHeadItems">
        <div className="HtmlHeadItems-controls">
          <Button className="Button Button--primary" icon="fas fa-plus" onclick={() => app.modal.show(HeaderModal, { onsave: () => this.refresh() })}>
            {app.translator.trans('ianm-html-head.admin.create_button')}
          </Button>
        </div>

        {this.loading ? (
          <LoadingIndicator />
        ) : (
          <>
            <SettingsSection
              id="ianm-html-head-section-head"
              icon="fas fa-heading"
              label={app.translator.trans('ianm-html-head.admin.sections.head.label')}
              description={app.translator.trans('ianm-html-head.admin.sections.head.description')}
            >
              {this.table(this.items.filter((item) => item.location() !== 'foot'))}
            </SettingsSection>
            <SettingsSection
              id="ianm-html-head-section-foot"
              icon="fas fa-shoe-prints"
              label={app.translator.trans('ianm-html-head.admin.sections.foot.label')}
              description={app.translator.trans('ianm-html-head.admin.sections.foot.description')}
            >
              {this.table(this.items.filter((item) => item.location() === 'foot'))}
            </SettingsSection>
          </>
        )}
      </div>
    );
  }

  table(items: HeadItem[]) {
    return <HeadItemTable items={items} onchange={() => this.refresh()} onreorder={(reordered: HeadItem[]) => this.reorder(reordered)} />;
  }

  /**
   * @param reordered One location's items in their new order. Each location is sorted on its own.
   */
  reorder(reordered: HeadItem[]) {
    this.items = [...this.items.filter((item) => !reordered.includes(item)), ...reordered];
    m.redraw();

    const saves = reordered.flatMap((item, i) => (item.sortOrder() === i ? [] : [item.save({ sortOrder: i })]));
    Promise.all(saves).catch(() => this.refresh());
  }

  refresh() {
    this.loading = true;
    return app.store.find('html-headers', { sort: 'sortOrder' }).then((results) => {
      this.items = results as unknown as HeadItem[];
      this.loading = false;
      m.redraw();
    });
  }
}
