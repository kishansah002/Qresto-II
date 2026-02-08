const con = require('../connection');
const nodemailer = require('nodemailer');
require('dotenv').config();

class SubscriptionEmailService {
  constructor() {
    if (!process.env.EMAIL_PASS) {
      throw new Error('Email password not configured');
    }

    this.transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: 'qresto00@gmail.com',
        pass: process.env.EMAIL_PASS,
      },
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
    });
  }

  // Bulk email sending function
  async sendBulkEmails(emails, subject, message) {
    console.log(`🚀 Preparing to send bulk email. Recipients count: ${emails.length}`);

    if (emails.length === 0) {
      console.log('⚠️ No recipients found. Skipping email send.');
      return;
    }

    const mailOptions = {
      from: 'qresto00@gmail.com',
      to: emails.join(', '),
      subject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #f8f9fa; padding: 20px; text-align: center;">
            <h2 style="color: #343a40;">QResto Subscription Alert</h2>
          </div>
          <div style="padding: 20px;">
            <p>${message}</p>
            <p>If you have any questions, feel free to contact our support.</p>
          </div>
          <div style="background-color: #f8f9fa; padding: 10px; text-align: center; font-size: 12px;">
            <p>© ${new Date().getFullYear()} QResto. All rights reserved.</p>
          </div>
        </div>
      `,
      text: message,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log(`📧 Bulk email sent to ${emails.length} recipients`);
    } catch (error) {
      console.error(`❌ Error sending bulk email:`, error.message);
    }
  }

  async sendExpiryNotifications() {
    try {
      console.log('🔔 Starting subscription email notifications');

      const today = new Date().toISOString().split('T')[0];

      // 1 day from now (tomorrow)
      const oneDayBefore = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      
      // 2 days from now
      const twoDaysBefore = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      

      console.log('📅 Dates:', { today, oneDayBefore, twoDaysBefore });

      const [twoDaysData] = await con.promise().query(`
        SELECT u.email FROM users u 
        INNER JOIN subscriptions s ON u.restaurant_id = s.restaurant_id
        WHERE DATE(s.end_date) = ? AND s.status = 'active'
      `, [twoDaysBefore]);
      console.log('👥 twoDaysData:', twoDaysData);

      const [oneDayData] = await con.promise().query(`
        SELECT u.email FROM users u 
        INNER JOIN subscriptions s ON u.restaurant_id = s.restaurant_id
        WHERE DATE(s.end_date) = ? AND s.status = 'active'
      `, [oneDayBefore]);
      console.log('👥 oneDayData:', oneDayData);

      const [expiredData] = await con.promise().query(`
        SELECT u.email FROM users u 
        INNER JOIN subscriptions s ON u.restaurant_id = s.restaurant_id
        WHERE DATE(s.end_date) <= ? AND s.status = 'expired'
      `, [today]);
      console.log('👥 expiredData:', expiredData);

      // Send emails in batches
      await Promise.all([
        this.sendBulkEmails(twoDaysData.map(u => u.email), 'Your QResto Subscription Expires in 2 Days',
          'Your QResto subscription will expire in 2 days. Please renew to continue enjoying our services.'),

        this.sendBulkEmails(oneDayData.map(u => u.email), 'Your QResto Subscription Expires Tomorrow',
          'Your QResto subscription will expire tomorrow. Please renew to continue using QResto.'),

        this.sendBulkEmails(expiredData.map(u => u.email), 'QResto Subscription Expired',
          'Your QResto subscription has expired. Please renew to restore access to your account.')
      ]);

      console.log('✅ Subscription email notifications sent successfully');
    } catch (err) {
      console.error('🔥 Error during email notifications:', err.message);
    }
  }
}

const emailService = new SubscriptionEmailService();
emailService.sendExpiryNotifications();

module.exports = emailService;
