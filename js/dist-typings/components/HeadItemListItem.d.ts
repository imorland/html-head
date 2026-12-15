import Component from 'flarum/common/Component';
import type HeadItem from '../model/HeadItem';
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
    activeLoading: boolean;
    deleting: boolean;
    view(): JSX.Element;
    delete(): Promise<void>;
}
export {};
