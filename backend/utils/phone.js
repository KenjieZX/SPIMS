/**
 * WhatsApp numbers are stored as digits with country code and no "+"
 * (e.g. 6281234567890) — the same shape the WhatsApp Business API uses, so
 * an incoming WhatsApp message can be matched to a buyer with a plain lookup.
 *
 *   "0812-3456-7890"     -> "6281234567890"   (leading 0 = Indonesia)
 *   "+62 812 3456 7890"  -> "6281234567890"
 *   "0062812..."         -> "62812..."
 */
export const normalizeWhatsapp = (value) => {
  if (value === undefined || value === null) return undefined;
  let digits = String(value).replace(/[^\d]/g, '');
  if (!digits) return undefined;
  if (digits.startsWith('00')) digits = digits.slice(2);      // international prefix
  else if (digits.startsWith('0')) digits = `62${digits.slice(1)}`; // local Indonesian format
  return digits;
};

// E.164: up to 15 digits, no leading zero.
export const isValidWhatsapp = (normalized) => /^[1-9]\d{8,14}$/.test(normalized || '');

export const WHATSAPP_HINT = 'Enter a valid WhatsApp number, e.g. 0812-3456-7890 or +62 812 3456 7890';
