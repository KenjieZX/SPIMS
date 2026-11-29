/**
 * Price per piece (ekor) from the weight on the label:
 *   price per ekor = (COGS per kg × kg) / ekor
 * COGS = cost of goods sold, in IDR per kg. kg and ekor come from the same
 * sack or batch, so weight is used only for pricing — stock is counted in ekor.
 */
export const pricePerPcs = (cogsPerKg, kg, ekor) => {
  const c = Number(cogsPerKg), w = Number(kg), n = Number(ekor);
  if (!(c > 0) || !(w > 0) || !(n > 0)) return 0;
  return Math.round((c * w) / n);
};

export const isPieceUnit = (unit) => ['ekor', 'pcs'].includes(String(unit || '').toLowerCase());
