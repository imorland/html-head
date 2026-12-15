import app from 'flarum/admin/app';
import Component from 'flarum/common/Component';
import Button from 'flarum/common/components/Button';
import Switch from 'flarum/common/components/Switch';
import type Mithril from 'mithril';
import type HeadItem from '../model/HeadItem';
import HeaderModal from './HeaderModal';

interface Attrs {
  headItem: HeadItem;
  index: number;
  dragOverIndex: number | null;
  /** Whether a row of this table is being dragged. Rows of the other table can't be dropped here. */
  dragging: boolean;
  onchange: () => void;
  ondragstart: (index: number) => void;
  ondragenter: (index: number) => void;
  ondrop: (index: number) => void;
  ondragend: () => void;
}

export default class HeadItemListItem extends Component<Attrs> {
  activeLoading = false;
  deleting = false;

  view() {
    const item = this.attrs.headItem;
    const type = item.type() || 'raw';
    const pages = item.pages() || ['forum'];
    const isDragTarget = this.attrs.dragOverIndex === this.attrs.index;

    return (
      <tr
        className={isDragTarget ? 'HtmlHeadTable-row--dragover' : ''}
        draggable={false}
        ondragenter={(e: DragEvent) => {
          if (!this.attrs.dragging) return;
          e.preventDefault();
          this.attrs.ondragenter(this.attrs.index);
        }}
        ondragover={(e: DragEvent) => {
          if (!this.attrs.dragging) return;
          e.preventDefault();
          e.dataTransfer!.dropEffect = 'move';
        }}
        ondrop={(e: DragEvent) => {
          if (!this.attrs.dragging) return;
          e.preventDefault();
          this.attrs.ondrop(this.attrs.index);
        }}
      >
        <td
          className="HtmlHeadTable-drag"
          draggable={true}
          title={app.translator.trans('ianm-html-head.admin.table.drag_handle')}
          aria-label={app.translator.trans('ianm-html-head.admin.table.drag_handle')}
          ondragstart={(e: DragEvent) => {
            e.dataTransfer!.effectAllowed = 'move';
            // Minimal payload — actual data lives in parent state
            e.dataTransfer!.setData('text/plain', String(this.attrs.index));
            this.attrs.ondragstart(this.attrs.index);
          }}
          ondragend={() => {
            this.attrs.ondragend();
          }}
        >
          <i className="fas fa-grip-vertical HtmlHeadTable-gripIcon" />
        </td>

        <td className="HtmlHeadTable-description">{item.description()}</td>

        <td>
          <span className={`HtmlHeadBadge HtmlHeadBadge--type HtmlHeadBadge--${type}`}>
            {app.translator.trans(`ianm-html-head.admin.modal.type.${type}`)}
          </span>
        </td>

        <td>
          <div className="HtmlHeadTable-pages">
            {pages.map((p: string) => (
              <span className="HtmlHeadBadge HtmlHeadBadge--page">{app.translator.trans(`ianm-html-head.admin.modal.pages.${p}`)}</span>
            ))}
          </div>
        </td>

        <td>
          <Switch
            state={item.active()}
            loading={this.activeLoading}
            onchange={(value: boolean) => {
              this.activeLoading = true;
              item
                .save({ active: value })
                .then(() => {
                  this.activeLoading = false;
                  m.redraw();
                })
                .catch(() => {
                  this.activeLoading = false;
                  m.redraw();
                });
            }}
          />
        </td>

        <td>
          <div className="ButtonGroup">
            <Button
              className="Button Button--icon"
              icon="fas fa-pencil-alt"
              title={app.translator.trans('ianm-html-head.admin.table.edit_button')}
              aria-label={app.translator.trans('ianm-html-head.admin.table.edit_button')}
              onclick={() => app.modal.show(HeaderModal, { item, onsave: this.attrs.onchange })}
            />
            <Button
              className="Button Button--icon Button--danger"
              icon="fas fa-times"
              title={app.translator.trans('ianm-html-head.admin.table.delete_button')}
              aria-label={app.translator.trans('ianm-html-head.admin.table.delete_button')}
              loading={this.deleting}
              onclick={() => this.delete()}
            />
          </div>
        </td>
      </tr>
    );
  }

  async delete() {
    const confirmed = await app.confirm({
      message: app.translator.trans('ianm-html-head.admin.table.delete_confirm'),
      confirmText: app.translator.trans('ianm-html-head.admin.table.delete_button'),
      danger: true,
    });

    if (!confirmed) return;

    this.deleting = true;
    m.redraw();

    try {
      await this.attrs.headItem.delete();
      this.attrs.onchange();
    } catch {
      // The request error handler has already told the admin.
    } finally {
      this.deleting = false;
      m.redraw();
    }
  }
}
