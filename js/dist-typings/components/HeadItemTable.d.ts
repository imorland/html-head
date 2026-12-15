import Component, { type ComponentAttrs } from 'flarum/common/Component';
import type HeadItem from '../model/HeadItem';
export interface IHeadItemTableAttrs extends ComponentAttrs {
    items: HeadItem[];
    onchange: () => void;
    onreorder: (items: HeadItem[]) => void;
}
export default class HeadItemTable<CustomAttrs extends IHeadItemTableAttrs = IHeadItemTableAttrs> extends Component<CustomAttrs> {
    private dragIndex;
    private dragOverIndex;
    view(): JSX.Element;
    private drop;
}
