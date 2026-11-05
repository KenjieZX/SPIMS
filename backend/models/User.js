import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { normalizeWhatsapp } from '../utils/phone.js';

const isBuyer = function () { return this.role === 'buyer'; };

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },

  // Staff and admins sign in with email. Buyers order through WhatsApp, so for
  // them email is optional and the WhatsApp number is what identifies them.
  email: {
    type: String,
    trim: true,
    required: function () { return !isBuyer.call(this); },
    set: (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined),
  },
  whatsapp: {
    type: String,
    required: isBuyer,
    set: normalizeWhatsapp,
  },

  password:  { type: String, required: true },
  role:      { type: String, enum: ['admin', 'staff', 'buyer'], default: 'buyer' },
  phone:     { type: String },
  isActive:  { type: Boolean, default: true },
}, { timestamps: true, autoIndex: false }); // indexes are synced explicitly in config/db.js

// Unique only where a value actually exists, so many buyers can have no email.
userSchema.index({ email: 1 },    { unique: true, partialFilterExpression: { email: { $gt: '' } } });
userSchema.index({ whatsapp: 1 }, { unique: true, partialFilterExpression: { whatsapp: { $gt: '' } } });

// Hash password whenever it is set or changed
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = async function (entered) {
  return await bcrypt.compare(entered, this.password);
};

export default mongoose.model('User', userSchema);
