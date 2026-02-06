// Timeout middleware for file uploads
const timeoutMiddleware = (req, res, next) => {
    req.setTimeout(300000); // 5 minutes
    res.setTimeout(300000);
    next();
};

// Upload timing middleware
const uploadTimingMiddleware = (req, res, next) => {
    req.uploadStart = Date.now();
    // console.log("Upload start time:", req.uploadStart);
    next();
};

module.exports = {
    timeoutMiddleware,
    uploadTimingMiddleware
};
