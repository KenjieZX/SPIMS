import mongoose from 'mongoose';

// Fingerprint (SHA-256) of every photo used in a confirmed AI stock-in,
// so uploading the same photo twice can be warned about.
const stockPhotoSchema = new mongoose.Schema({
  hash:       { type: String, required: true, unique: true },
  filename:   { type: String },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export default mongoose.model('StockPhoto', stockPhotoSchema);
