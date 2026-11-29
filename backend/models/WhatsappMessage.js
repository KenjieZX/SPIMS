import mongoose from 'mongoose';

// Audit log of every WhatsApp message in or out, shown on the "WhatsApp Messages" page.
const messageSchema = new mongoose.Schema({
  phone:     { type: String, required: true, index: true }, // buyer's number (digits, country code)
  direction: { type: String, enum: ['in', 'out'], required: true },
  text:      { type: String, default: '' },
  waId:      { type: String }, // Meta's message ID (inbound only)
  simulated: { type: Boolean, default: false }, // typed in the web test chat, never sent to WhatsApp
}, { timestamps: { createdAt: true, updatedAt: false } });

messageSchema.index({ phone: 1, createdAt: 1 });

export default mongoose.model('WhatsappMessage', messageSchema);
