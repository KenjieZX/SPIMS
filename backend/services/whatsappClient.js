// Sends messages through the WhatsApp Cloud API. Without WHATSAPP_TOKEN /
// WHATSAPP_PHONE_ID it only logs, so the flow can be developed without Meta.
export const sendText = async (to, body) => {
  const { WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_API_VERSION = 'v23.0' } = process.env;
  if (!WHATSAPP_TOKEN || !WHATSAPP_PHONE_ID) {
    console.log(`[whatsapp dry-run] -> ${to}\n${body}\n`);
    return { dryRun: true };
  }
  const res = await fetch(`https://graph.facebook.com/${WHATSAPP_API_VERSION}/${WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body } }),
  });
  if (!res.ok) console.error('[whatsapp] send failed:', res.status, await res.text());
  return { ok: res.ok };
};
