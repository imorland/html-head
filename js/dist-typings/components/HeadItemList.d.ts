import Component from 'flarum/common/Component';
import type Mithril from 'mithril';
import type HeadItem from '../model/HeadItem';
export default class HeadItemList extends Component {
    loading: boolean;
    items: HeadItem[];
    oncreate(vnode: Mithril.VnodeDOM): void;
    view(): JSX.Element;
    table(items: HeadItem[]): JSX.Element;
    /**
     * @param reordered One location's items in their new order. Each location is sorted on its own.
     */
    reorder(reordered: HeadItem[]): void;
    refresh(): Promise<void>;
}
