import User from '../models/User.js';
import jwt  from 'jsonwebtoken';
import { normalizeWhatsapp } from '../utils/phone.js';

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

// Login — staff/admin use their email; buyers can use their WhatsApp number (or email if they have one)
export const login = async (req, res) => {
  const { identifier, email, password } = req.body; // `email` kept for older clients
  try {
    const raw = String(identifier ?? email ?? '').trim();
    if (!raw || !password) {
      return res.status(400).json({ message: 'Enter your email or WhatsApp number and your password' });
    }

    const lookup = raw.includes('@') ? raw : normalizeWhatsapp(raw);
    const user = lookup
      ? await User.findOne(raw.includes('@') ? { email: lookup } : { whatsapp: lookup })
      : null;
    if (!user || !user.isActive)
      return res.status(401).json({ message: 'Invalid credentials or account disabled' });

    const match = await user.matchPassword(password);
    if (!match)
      return res.status(401).json({ message: 'Invalid credentials' });

    res.json({
      token: generateToken(user._id),
      user: { _id: user._id, name: user.name, email: user.email, whatsapp: user.whatsapp, role: user.role }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Logout (client-side token removal; this endpoint is optional)
export const logout = (req, res) => {
  res.json({ message: 'Logged out successfully' });
};