import mongoose from 'mongoose';

// Usage: router.get('/:id', validateObjectId('id', 'Order not found'), handler)
export const validateObjectId = (param = 'id', message = 'Resource not found') =>
  (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params[param])) {
      return res.status(404).json({ message });
    }
    next();
  };
