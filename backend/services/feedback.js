const express = require('express');
const router = express.Router();
const con = require('../connection');

// Middleware to check JWT token
const authenticateJWT = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (authHeader) {
        const token = authHeader.split(' ')[1];
        const jwt = require('jsonwebtoken');
        const secretKey = process.env.SECRET_KEY;
        jwt.verify(token, secretKey, (err, user) => {
            if (err) {
                return res.status(403).json({ message: 'Forbidden' });
            }
            req.user = user;
            next();
        });
    } else {
        res.status(401).json({ message: 'Unauthorized' });
    }
};

router.post('/', authenticateJWT, async (req, res) => {
    const email = req.user.email;
    const { stars, message } = req.body;

    if (typeof stars !== 'number' || stars < 1 || stars > 5) {
        return res.status(400).json({ message: 'Stars must be a number between 1 and 5' });
    }

    try {
        const sql = 'INSERT INTO feedback (email, stars, message) VALUES (?, ?, ?)';
        await con.promise().query(sql, [email, stars, message]);
        res.json({ message: 'Feedback submitted successfully' });
    } catch (err) {
        console.error('Error saving feedback:', err);
        res.status(500).json({ message: 'Internal server error' });
    }
});

module.exports = router;
