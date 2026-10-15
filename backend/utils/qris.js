/**
 * QRIS helpers (Indonesian QR standard, EMV-Co TLV format).
 *
 * A merchant's printed QRIS is a *static* code (no amount). To collect an exact
 * amount we convert it to a *dynamic* code: switch tag 01 from "11" to "12",
 * add the amount in tag 54, and recompute the CRC-16 in tag 63.
 *
 * Set QRIS_STATIC in backend/.env to the merchant's static QRIS string to get
 * real, scannable codes. Without it, a clearly-marked demo payload is used.
 */

// CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) — the checksum QRIS uses.
export const crc16 = (str) => {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
};

export const parseTlv = (s) => {
  const out = [];
  let i = 0;
  while (i < s.length) {
    const tag = s.slice(i, i + 2);
    const len = parseInt(s.slice(i + 2, i + 4), 10);
    const value = s.slice(i + 4, i + 4 + len);
    if (Number.isNaN(len) || value.length !== len) {
      throw new Error('QRIS_STATIC is not a valid QRIS string');
    }
    out.push([tag, value]);
    i += 4 + len;
  }
  return out;
};

const toTlv = (entries) =>
  entries.map(([tag, value]) => `${tag}${String(value.length).padStart(2, '0')}${value}`).join('');

export const toDynamicQris = (staticQris, amount) => {
  const entries = parseTlv(staticQris.trim()).filter(([tag]) => tag !== '63' && tag !== '54');
  const initiation = entries.find(([tag]) => tag === '01');
  if (!initiation) throw new Error('QRIS_STATIC is missing the point-of-initiation tag (01)');
  initiation[1] = '12'; // 11 = static, 12 = dynamic

  entries.push(['54', String(Math.round(amount))]);
  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

  const body = `${toTlv(entries)}6304`;
  return body + crc16(body);
};

// Returns { payload, isDemo }. Demo payloads are NOT payable — they only make
// the flow demonstrable before a real merchant QRIS is configured.
export const buildPaymentPayload = ({ reference, amount }) => {
  const staticQris = process.env.QRIS_STATIC;
  if (staticQris) {
    return { payload: toDynamicQris(staticQris, amount), isDemo: false };
  }
  return { payload: `SPIMS-DEMO|${reference}|IDR ${Math.round(amount)}`, isDemo: true };
};
