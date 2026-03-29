const Razorpay = require('razorpay');
require('dotenv').config();

const keyId = process.env.RAZORPAY_KEY_ID;
const keySecret = process.env.RAZORPAY_KEY_SECRET;

const isConfigured = Boolean(keyId && keySecret);

const razorpay = isConfigured
    ? new Razorpay({
          key_id: keyId,
          key_secret: keySecret
      })
    : null;

module.exports = {
    razorpay,
    keyId,
    keySecret,
    isConfigured
};
