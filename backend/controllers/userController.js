import User from '../models/User.js';
import { normalizeWhatsapp, isValidWhatsapp, WHATSAPP_HINT } from '../utils/phone.js';

const publicUser = (u) => ({
  _id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  phone: u.phone,
  whatsapp: u.whatsapp,
  isActive: u.isActive,
});

const isSelf = (req, id) => String(req.user._id) === String(id);

const clean = (v) => (typeof v === 'string' ? v.trim() : v);

// Returns a message if the email or WhatsApp number already belongs to another user.
const findConflict = async ({ email, whatsapp, excludeId }) => {
  const others = excludeId ? { _id: { $ne: excludeId } } : {};
  if (email && (await User.findOne({ ...others, email }))) return 'Email already registered';
  if (whatsapp && (await User.findOne({ ...others, whatsapp }))) return 'WhatsApp number already registered';
  return null;
};

const handleError = (res, err) =>
  err.code === 11000
    ? res.status(400).json({ message: 'That email or WhatsApp number is already registered' })
    : res.status(500).json({ message: err.message });

// Register Buyer — buyers order via WhatsApp, so the WhatsApp number is required and email is optional
export const registerBuyer = async (req, res) => {
  const { name, password, phone } = req.body;
  const email = clean(req.body.email);
  const whatsapp = normalizeWhatsapp(req.body.whatsapp);
  try {
    if (!clean(name) || !password) {
      return res.status(400).json({ message: 'Name and password are required' });
    }
    if (!isValidWhatsapp(whatsapp)) {
      return res.status(400).json({ message: WHATSAPP_HINT });
    }
    const conflict = await findConflict({ email, whatsapp });
    if (conflict) return res.status(400).json({ message: conflict });

    const user = await User.create({ name, email, whatsapp, password, phone, role: 'buyer' });
    res.status(201).json(publicUser(user));
  } catch (err) {
    handleError(res, err);
  }
};

// Manage Users — list
// Active buyers for the staff "New Order" form (names and numbers only).
export const listBuyers = async (req, res) => {
  try {
    const buyers = await User.find({ role: 'buyer', isActive: true }).select('name whatsapp').sort({ name: 1 }).lean();
    res.json(buyers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ role: 1, name: 1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Manage Users — add staff (email is their login, so it is required; WhatsApp is optional)
export const createStaff = async (req, res) => {
  const { name, password, phone } = req.body;
  const email = clean(req.body.email);
  const whatsapp = normalizeWhatsapp(req.body.whatsapp);
  try {
    if (!clean(name) || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }
    if (whatsapp && !isValidWhatsapp(whatsapp)) {
      return res.status(400).json({ message: WHATSAPP_HINT });
    }
    const conflict = await findConflict({ email, whatsapp });
    if (conflict) return res.status(400).json({ message: conflict });

    const user = await User.create({ name, email, whatsapp, password, phone, role: 'staff' });
    res.status(201).json(publicUser(user));
  } catch (err) {
    handleError(res, err);
  }
};

// Manage Users — edit. Only whitelisted fields; role can never be changed here.
export const updateUser = async (req, res) => {
  const { name, phone, isActive, password } = req.body;
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (isActive === false && isSelf(req, user._id)) {
      return res.status(400).json({ message: 'You cannot deactivate your own account' });
    }

    const email = req.body.email !== undefined ? clean(req.body.email) : undefined;
    const whatsapp = req.body.whatsapp !== undefined ? normalizeWhatsapp(req.body.whatsapp) : undefined;

    if (user.role === 'buyer' && whatsapp === undefined && req.body.whatsapp !== undefined) {
      return res.status(400).json({ message: 'Buyers need a WhatsApp number — it is how they order' });
    }
    if (user.role !== 'buyer' && req.body.email !== undefined && !email) {
      return res.status(400).json({ message: 'Staff and admins need an email address to sign in' });
    }
    if (whatsapp && !isValidWhatsapp(whatsapp)) {
      return res.status(400).json({ message: WHATSAPP_HINT });
    }

    const conflict = await findConflict({
      email: email && email !== user.email ? email : undefined,
      whatsapp: whatsapp && whatsapp !== user.whatsapp ? whatsapp : undefined,
      excludeId: user._id,
    });
    if (conflict) return res.status(400).json({ message: conflict });

    if (name !== undefined)     user.name = name;
    if (email !== undefined)    user.email = email;       // blank clears it (buyers only, checked above)
    if (whatsapp !== undefined || req.body.whatsapp === '') user.whatsapp = req.body.whatsapp;
    if (phone !== undefined)    user.phone = phone;
    if (isActive !== undefined) user.isActive = isActive;
    if (password)               user.password = password; // re-hashed by the pre-save hook

    await user.save();
    res.json(publicUser(user));
  } catch (err) {
    handleError(res, err);
  }
};

// Manage Users — deactivate
export const deactivateUser = async (req, res) => {
  try {
    if (isSelf(req, req.params.id)) {
      return res.status(400).json({ message: 'You cannot deactivate your own account' });
    }
    const user = await User.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'User deactivated', user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
