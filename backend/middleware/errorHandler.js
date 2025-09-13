const multer = require('multer');

// Global error handler middleware
const globalErrorHandler = (err, req, res, next) => {
    console.error('Global error handler caught an error:', err);
    
    if (!res.headersSent) {
        res.status(500).json({ 
            message: 'Internal Server Error', 
            error: err.message || err.toString() 
        });
    } else {
        next(err);
    }
};

// Multer error handler
const multerErrorHandler = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        console.error('Multer error:', err);
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({ message: 'File too large. Max 10MB allowed.' });
        }
        return res.status(400).json({ message: 'File upload error.', error: err.message });
    }
    next(err);
};

// Unhandled error handler
const unhandledErrorHandler = (err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ message: 'Unexpected server error' });
};

module.exports = {
    globalErrorHandler,
    multerErrorHandler,
    unhandledErrorHandler
};
