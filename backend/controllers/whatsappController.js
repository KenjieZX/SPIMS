import crypto from 'node:crypto';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import WhatsappSession from '../models/WhatsappSession.js';
import WhatsappMessage from '../models/WhatsappMessage.js';
import { createOrderRecord } from '../services/orderService.js';
import { runFlow } from '../services/whatsappFlow.js';
import { sendText } from '../services/whatsappClient.js';
import { normalizeWhatsapp, isValidWhatsapp, WHATSAPP_HINT } from '../utils/phone.js';

// ---- Meta webhook verification (GET) ----
export const verifyWebhook = (req, res) => {
  const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
  if (mode === 'subscribe' && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  res.sendStatus(403);
};

// ---- Signature check: Meta signs the raw body with the app secret ----
export const isValidSignature = (rawBody, header, secret) => {
  if (!secret) return true; // not configured (local dev) — set WHATSAPP_APP_SECRET in production
  if (!rawBody || !header?.startsWith('sha256=')) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const given = header.slice(7);
  return given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
};

// Pulls plain messages out of Meta's nested payload (ignores delivery/read "statuses").
export const extractMessages = (body) =>
  (body?.entry ?? [])
    .flatMap((e) => e.changes ?? [])
    .flatMap((c) => c.value?.messages ?? [])
    .map((m) => ({
      id: m.id,
      from: m.from,
      text: m.type === 'text' ? m.text?.body : m.type === 'interactive' ? (m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title) : undefined,
    }));

const deps = {
  listProducts: () => Product.find({ quantity: { $gt: 0 } }).sort({ name: 1 }).lean(),
  findProduct: (id) => Product.findById(id).lean(),
  createOrder: ({ buyerId, productId, quantity }) =>
    createOrderRecord({ buyerId, productId, quantity, notes: 'Placed via WhatsApp', source: 'whatsapp' }),
  recentOrders: async (buyerId) => {
    const orders = await Order.find({ buyer: buyerId }).sort({ createdAt: -1 }).limit(3).populate('product', 'name').lean();
    return orders.map((o) => ({ ...o, productName: o.product?.name ?? 'Produk' }));
  },
};

// Send a reply and keep it in the log (a failed log write must never block the chat).
const reply = async (phone, text, simulated = false) => {
  if (!simulated) await sendText(phone, text);
  await WhatsappMessage.create({ phone, direction: 'out', text, simulated }).catch((e) => console.error('[whatsapp] log failed:', e.message));
};

const handleMessage = async ({ id, from, text, simulated = false }) => {
  let session = (await WhatsappSession.findOne({ phone: from })) || new WhatsappSession({ phone: from });
  if (session.seenIds.includes(id)) return; // duplicate delivery

  await WhatsappMessage.create({ phone: from, direction: 'in', text: text ?? '[non-text message]', waId: id, simulated })
    .catch((e) => console.error('[whatsapp] log failed:', e.message));

  const buyer = await User.findOne({ role: 'buyer', whatsapp: from, isActive: true });
  session.seenIds = [...session.seenIds, id].slice(-20);

  if (!buyer) {
    await session.save();
    return reply(from, 'Nomor ini belum terdaftar sebagai pembeli SPIMS. Silakan hubungi admin untuk mendaftar.', simulated);
  }
  if (!text) {
    await session.save();
    return reply(from, 'Maaf, saya hanya bisa membaca pesan teks. Ketik *PESAN* untuk memesan.', simulated);
  }

  const result = await runFlow({ state: session.state, data: session.data, text, buyer }, deps);
  session.state = result.state;
  session.data = result.data;
  session.markModified('data');
  await session.save();
  for (const r of result.replies) await reply(from, r, simulated);
};

// Delivery reports Meta sends back; failures (e.g. 131031 account locked) used to be ignored silently.
export const extractFailures = (body) =>
  (body?.entry ?? [])
    .flatMap((e) => e.changes ?? [])
    .flatMap((c) => c.value?.statuses ?? [])
    .filter((s) => s.status === 'failed')
    .map((s) => ({ to: s.recipient_id, code: s.errors?.[0]?.code, title: s.errors?.[0]?.title }));

// ---- Incoming messages (POST) ----
export const receiveWebhook = async (req, res) => {
  if (!isValidSignature(req.rawBody, req.get('x-hub-signature-256'), process.env.WHATSAPP_APP_SECRET)) {
    console.warn('[whatsapp] webhook rejected: bad signature. Check WHATSAPP_APP_SECRET (App settings > Basic > App secret of THIS app).');
    return res.sendStatus(401);
  }
  res.sendStatus(200); // acknowledge fast; Meta retries slow responses
  for (const f of extractFailures(req.body)) {
    console.error(`[whatsapp] delivery FAILED to ${f.to}: ${f.code} ${f.title}`);
  }
  for (const msg of extractMessages(req.body)) {
    console.log(`[whatsapp] incoming from ${msg.from}: ${msg.text ?? '[non-text]'}`);
    try { await handleMessage(msg); } catch (err) { console.error('[whatsapp] handler error:', err); }
  }
};

// ---- Staff view of the conversations (admin/staff only, see routes) ----
export const listConversations = async (req, res) => {
  try {
    const last = await WhatsappMessage.aggregate([
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$phone', text: { $first: '$text' }, direction: { $first: '$direction' }, lastAt: { $first: '$createdAt' }, count: { $sum: 1 } } },
      { $sort: { lastAt: -1 } },
      { $limit: 100 },
    ]);
    const buyers = await User.find({ whatsapp: { $in: last.map((c) => c._id) } }).select('name whatsapp').lean();
    const nameOf = new Map(buyers.map((u) => [u.whatsapp, u.name]));
    res.json(last.map((c) => ({
      phone: c._id, name: nameOf.get(c._id) || null,
      lastText: c.text, lastDirection: c.direction, lastAt: c.lastAt, count: c.count,
    })));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getConversation = async (req, res) => {
  try {
    const { phone } = req.params;
    if (!/^\d{6,15}$/.test(phone)) return res.status(400).json({ message: 'Invalid phone number' });
    const messages = await WhatsappMessage.find({ phone }).sort({ createdAt: -1 }).limit(200).lean();
    res.json(messages.reverse().map(({ _id, direction, text, createdAt, simulated }) => ({ _id, direction, text, createdAt, simulated })));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ---- Test chat: type as a buyer in the web app. Runs the real bot (and creates real orders)
// but never contacts Meta. Off in production unless WHATSAPP_SIMULATOR=true.
export const simulateMessage = async (req, res) => {
  if (process.env.NODE_ENV === 'production' && process.env.WHATSAPP_SIMULATOR !== 'true') {
    return res.status(404).json({ message: 'The test chat is disabled' });
  }
  const phone = normalizeWhatsapp(req.body?.phone);
  const text = String(req.body?.text ?? '').trim();
  if (!isValidWhatsapp(phone)) return res.status(400).json({ message: WHATSAPP_HINT });
  if (!text) return res.status(400).json({ message: 'Type a message first' });
  try {
    await handleMessage({ id: `sim-${crypto.randomUUID()}`, from: phone, text, simulated: true });
    res.json({ phone });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
