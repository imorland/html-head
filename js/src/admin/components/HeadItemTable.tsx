import app from 'flarum/admin/app';
import Component, { type ComponentAttrs } from 'flarum/common/Component';
import type HeadItem from '../model/HeadItem';
import HeadItemListItem from './HeadItemListItem';

export interface IHeadItemTableAttrs extends ComponentAttrs {
  items: HeadItem[];
  onchange: () => void;
  onreorder: (items: HeadItem[]) => void;
}

export default class HeadItemTable<CustomAttrs extends IHeadItemTableAttrs = IHeadItemTableAttrs> extends Component<CustomAttrs> {
  private dragIndex: number | null = null;
  private dragOverIndex: number | null = null;

  view() {
    const { items, onchange } = this.attrs;

    if (!items.length) {
      return <p className="helpText">{app.translator.trans('ianm-html-head.admin.table.empty_text')}</p>;
    }

    return (
      <div className="HtmlHeadTable-wrapper">
        <table className="Table HtmlHeadTable">
          <thead>
            <tr>
              <th className="HtmlHeadTable-drag" />
              <th>{app.translator.trans('ianm-html-head.admin.table.description_label')}</th>
              <th className="HtmlHeadTable-type">{app.translator.trans('ianm-html-head.admin.table.type_label')}</th>
              <th className="HtmlHeadTable-pagesColumn">{app.translator.trans('ianm-html-head.admin.table.pages_label')}</th>
              <th className="HtmlHeadTable-active">{app.translator.trans('ianm-html-head.admin.table.active_label')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <HeadItemListItem
                key={item.id()}
                headItem={item}
                index={index}
                dragOverIndex={this.dragOverIndex}
                onchange={onchange}
                dragging={this.dragIndex !== null}
                ondragstart={(i: number) => {
                  this.dragIndex = i;
                }}
                ondragenter={(i: number) => {
                  this.dragOverIndex = i;
                }}
                ondrop={(i: number) => this.drop(i)}
                ondragend={() => {
                  this.dragIndex = null;
                  this.dragOverIndex = null;
                }}
              />
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  private drop(to: number) {
    const from = this.dragIndex;

    if (from === null || from === to) return;

    const reordered = [...this.attrs.items];
    reordered.splice(to, 0, ...reordered.splice(from, 1));
    this.attrs.onreorder(reordered);
  }
}
