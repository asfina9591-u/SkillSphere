const multer = require('multer');
const { uploadBufferToCloudinary } = require('../config/cloudinary');

const storage = multer.memoryStorage();

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'application/zip',
];

const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error(`Unsupported file type: ${file.mimetype}`);
    err.statusCode = 400;
    cb(err, false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
});

const uploadFileToCloud = async (file, folder = 'skillsphere/uploads') => {
  const isImage = file.mimetype.startsWith('image/');
  const result = await uploadBufferToCloudinary(file.buffer, {
    folder,
    resource_type: isImage ? 'image' : 'raw',
  });
  return {
    name: file.originalname,
    url: result.secure_url,
    publicId: result.public_id,
    mimeType: file.mimetype,
    size: file.size,
  };
};

module.exports = { upload, uploadFileToCloud };
