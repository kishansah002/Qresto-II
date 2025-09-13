const multer = require('multer');
const path = require('path');

// Banner storage configuration
const bannerStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/banners');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

// Banner upload configuration
const bannerUpload = multer({
    storage: bannerStorage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only images allowed'));
        }
    }
});

module.exports = {
    bannerUpload
};
