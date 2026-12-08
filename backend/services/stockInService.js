import mongoose from 'mongoose';
import { httpError } from '../utils/httpError.js';

/**
 * Turns the reviewed sack rows of an AI Stock-In into one change per product.
 * Pure function: validates the rows and groups them; the controller saves.
 *
 *   sacks: [{ productId, ekor, kg?, aiEkor? }]
 *   known: Set of product ids (strings) that exist
 * Returns [{ productId, sacks, ekor, kg, kgEkor, aiEkor }]
 *   kg / kgEkor: total kg and the ekor of the sacks that have a weight, so the
 *   average weight per ekor stays right when only some sacks have kg.
 */
export const planStockIn = (sacks, known) => {
  if (!Array.isArray(sacks) || sacks.length === 0) throw httpError(400, 'Add at least one sack');
  if (sacks.length > 500) throw httpError(400, 'Too many sacks in one stock-in');

  const groups = new Map();
  sacks.forEach((s, i) => {
    const n = i + 1;
    if (!mongoose.isValidObjectId(s.productId) || !known.has(String(s.productId))) {
      throw httpError(400, `Sack ${n}: choose a product`);
    }
    const ekor = Number(s.ekor);
    if (!Number.isInteger(ekor) || ekor < 1 || ekor > 100) {
      throw httpError(400, `Sack ${n}: ekor must be a whole number from 1 to 100`);
    }
    const hasKg = s.kg !== undefined && s.kg !== null && s.kg !== '';
    const kg = hasKg ? Number(s.kg) : undefined;
    if (hasKg && !(kg > 0 && kg < 200)) throw httpError(400, `Sack ${n}: kg must be greater than 0`);
    const ai = Number(s.aiEkor);

    const g = groups.get(String(s.productId)) ||
      { productId: String(s.productId), sacks: 0, ekor: 0, kg: 0, kgEkor: 0, aiEkor: 0 };
    g.sacks += 1;
    g.ekor += ekor;
    if (hasKg) { g.kg += kg; g.kgEkor += ekor; }
    g.aiEkor += Number.isInteger(ai) && ai >= 0 ? ai : ekor;
    groups.set(String(s.productId), g);
  });

  return [...groups.values()].map((g) => ({ ...g, kg: Math.round(g.kg * 100) / 100 }));
};
