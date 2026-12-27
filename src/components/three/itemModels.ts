/** Every treat, battle move and piece of gear as a little 3D model. Lists show pictures of these, made by scripts/item-icons/shoot.mjs. */
import { paintedItems } from "./paintedItems";

export type ItemId = keyof typeof paintedItems;
export const ITEM_MODELS = Object.keys(paintedItems) as ItemId[];
/** About 1 tall and centred on the origin. */
export const itemModel = (id: ItemId) => paintedItems[id]();
