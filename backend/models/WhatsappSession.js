import mongoose from 'mongoose';

// Where a buyer is in the WhatsApp ordering chat. One document per phone number;
// it expires after an hour of silence so a half-finished order never lingers.
const sessionSchema = new mongoose.Schema({
  phone:   { type: String, required: true, unique: true },
  state:   { type: String, enum: ['idle', 'choose_product', 'enter_qty', 'confirm'], default: 'idle' },
  data:    { type: mongoose.Schema.Types.Mixed, default: {} },
  seenIds: { type: [String], default: [] }, // Meta retries webhooks; remember recent message IDs
}, { timestamps: true });

sessionSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 3600 });

export default mongoose.model('WhatsappSession', sessionSchema);
