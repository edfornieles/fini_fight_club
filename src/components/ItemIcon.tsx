import "./itemIcon.css";
import type { ItemId } from "./three/itemModels";

/** The picture of a snack or move, sized by the text around it. The name is always written nearby. */
export const ItemIcon = ({ id }: { id: ItemId }) => (
  <img className="item-icon" src={`/items/${id}.webp`} alt="" width={192} height={192} draggable={false} />
);
