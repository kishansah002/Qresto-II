const jwt = require('jsonwebtoken');
const TokenService = require('../services/tokenService');
require('dotenv').config();

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || process.env.SECRET_KEY;

// Middleware to verify access token
const authenticateJWT = (req, res, next) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
        console.error('No Authorization Header');
        return res.status(401).json({ message: 'Unauthorized - No token provided' });
    }

    // Extract token from "Bearer <token>" format
    let token = authHeader;
    if (authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7); // Remove "Bearer " prefix
    }

    // Validate token is not empty and has proper JWT structure
    if (!token || token.trim() === '') {
        console.error('Token is empty');
        return res.status(401).json({ message: 'Unauthorized - Token is empty' });
    }

    // Check if token has the proper JWT structure (3 parts separated by dots)
    const jwtParts = token.split('.');
    if (jwtParts.length !== 3) {
        console.error('Token format invalid. Expected 3 parts, got:', jwtParts.length);
        console.error('Token preview:', token.substring(0, 50) + '...');
        return res.status(401).json({ 
            message: 'Unauthorized - Malformed token',
            details: 'Token must be in JWT format (3 parts separated by dots)'
        });
    }

    // Verify access token
    const verification = TokenService.verifyAccessToken(token);
    
    if (!verification.valid) {
        console.error('Token verification error:', verification.error);
        return res.status(403).json({ 
            message: 'Forbidden - Invalid or expired token',
            error: verification.error,
            requiresRefresh: verification.error.includes('expired')
        });
    }

    req.user = verification.user;
    next();
};

// Middleware to require specific role
const requireRole = (allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Unauthorized - No user data' });
        }

        const userRole = req.user.role || 'admin'; // Default to admin for backward compatibility
        
        if (!allowedRoles.includes(userRole)) {
            return res.status(403).json({ 
                message: `Forbidden - This endpoint requires ${allowedRoles.join(' or ')} role`,
                requiredRole: allowedRoles,
                userRole: userRole
            });
        }

        next();
    };
};

// Middleware to require kitchen role
const requireKitchenRole = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Unauthorized - No user data' });
    }

    if (req.user.role !== 'kitchen') {
        return res.status(403).json({ 
            message: 'Forbidden - Only kitchen staff can access this endpoint',
            requiredRole: 'kitchen',
            userRole: req.user.role
        });
    }

    next();
};

// Middleware to require admin role
const requireAdminRole = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Unauthorized - No user data' });
    }

    const userRole = req.user.role || 'admin'; // Default to admin for backward compatibility
    if (userRole !== 'admin') {
        return res.status(403).json({ 
            message: 'Forbidden - Only admin staff can access this endpoint',
            requiredRole: 'admin',
            userRole: userRole
        });
    }

    next();
};

// Middleware to verify refresh token
const authenticateRefreshToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
        console.error('No Authorization Header');
        return res.status(401).json({ message: 'Unauthorized - No token provided' });
    }

    // Extract token from "Bearer <token>" format
    let token = authHeader;
    if (authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7); // Remove "Bearer " prefix
    }

    // Validate token is not empty and has proper JWT structure
    if (!token || token.trim() === '') {
        console.error('Token is empty');
        return res.status(401).json({ message: 'Unauthorized - Token is empty' });
    }

    // Check if token has the proper JWT structure (3 parts separated by dots)
    const jwtParts = token.split('.');
    if (jwtParts.length !== 3) {
        console.error('Token format invalid. Expected 3 parts, got:', jwtParts.length);
        return res.status(401).json({ 
            message: 'Unauthorized - Malformed token',
            details: 'Token must be in JWT format (3 parts separated by dots)'
        });
    }

    // Verify refresh token
    const verification = TokenService.verifyRefreshToken(token);
    
    if (!verification.valid) {
        console.error('Refresh token verification error:', verification.error);
        return res.status(403).json({ 
            message: 'Forbidden - Invalid or expired refresh token',
            error: verification.error
        });
    }

    req.user = verification.user;
    req.refreshToken = token;
    next();
};

module.exports = { 
    authenticateJWT, 
    authenticateRefreshToken,
    requireRole,
    requireKitchenRole,
    requireAdminRole
};
