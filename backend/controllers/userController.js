import User from '../models/User.js';

// UC3 — Register Buyer
export const registerBuyer = async (req, res) => {
  const { name, email, password, phone, whatsapp } = req.body;
  try {
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: 'Email already registered' });

    const user = await User.create({ name, email, password, phone, whatsapp, role: 'buyer' });
    res.status(201).json({ _id: user._id, name: user.name, email: user.email, role: user.role });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// UC4 — Get all users
export const getUsers = async (req, res) => {
  const users = await User.find().select('-password');
  res.json(users);
};

// UC4 — Create staff
export const createStaff = async (req, res) => {
  try {
    const user = await User.create({ ...req.body, role: 'staff' });
    res.status(201).json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// UC4 — Update user
export const updateUser = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, req.body, { new: true }).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// UC4 — Deactivate user
export const deactivateUser = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    res.json({ message: 'User deactivated', user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};