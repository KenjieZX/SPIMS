import multer from 'multer';

const upload = multer({
  storage: multer.memoryStorage(), // photos are forwarded to the AI service, never written to disk
  limits: { fileSize: 12 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) =>
    file.mimetype.startsWith('image/')
      ? cb(null, true)
      : cb(Object.assign(new Error('Only image files are allowed'), { status: 400 })),
});

// Wraps multer so its errors become tidy JSON instead of Express's default HTML 500.
export const uploadImages = (field = 'images') => (req, res, next) =>
  upload.array(field, 10)(req, res, (err) => {
    if (!err) return next();
    const message =
      err.code === 'LIMIT_FILE_SIZE'  ? 'Each photo must be under 12 MB' :
      err.code === 'LIMIT_FILE_COUNT' ? 'Upload at most 10 photos at a time' :
      err.message;
    res.status(err.status || 400).json({ message });
  });
