import "./itemIcon.css";
import type { MoveId, SnackId } from "../game/dojo/types";

/** The picture of a battle snack or move, sized by the text around it. The name is always written nearby. */
export const ItemIcon = ({ id }: { id: SnackId | MoveId }) => (
  <img className="item-icon" src={`/items/${id}.webp`} alt="" width={192} height={192} draggable={false} />
);
