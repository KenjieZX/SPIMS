import User from '../models/User.js';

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

// Register Buyer
export const registerBuyer = async (req, res) => {
  const { name, email, password, phone, whatsapp } = req.body;
  try {
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }
    if (await User.findOne({ email })) {
      return res.status(400).json({ message: 'Email already registered' });
    }
    const user = await User.create({ name, email, password, phone, whatsapp, role: 'buyer' });
    res.status(201).json(publicUser(user));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Manage Users — list
export const getUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ role: 1, name: 1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Manage Users — add staff
export const createStaff = async (req, res) => {
  const { name, email, password, phone, whatsapp } = req.body;
  try {
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }
    if (await User.findOne({ email })) {
      return res.status(400).json({ message: 'Email already registered' });
    }
    const user = await User.create({ name, email, password, phone, whatsapp, role: 'staff' });
    res.status(201).json(publicUser(user));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Manage Users — edit. Only whitelisted fields; role can never be changed here.
export const updateUser = async (req, res) => {
  const { name, email, phone, whatsapp, isActive, password } = req.body;
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (isActive === false && isSelf(req, user._id)) {
      return res.status(400).json({ message: 'You cannot deactivate your own account' });
    }
    if (email && email !== user.email && (await User.findOne({ email }))) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    if (name !== undefined)     user.name = name;
    if (email !== undefined)    user.email = email;
    if (phone !== undefined)    user.phone = phone;
    if (whatsapp !== undefined) user.whatsapp = whatsapp;
    if (isActive !== undefined) user.isActive = isActive;
    if (password)               user.password = password; // re-hashed by the pre-save hook

    await user.save();
    res.json(publicUser(user));
  } catch (err) {
    res.status(500).json({ message: err.message });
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
