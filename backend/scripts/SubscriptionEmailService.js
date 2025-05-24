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
      pool: true,               // Connection pooling
      maxConnections: 5,        // Max 5 simultaneous connections
      maxMessages: 100,         // Max 100 messages per connection
    });
  }

  // Bulk email sending function
  async sendBulkEmails(emails, subject, message) {
    if (emails.length === 0) return;

    const mailOptions = {
      from: 'qresto00@gmail.com',
      to: emails.join(', '),    // Multiple recipients in one go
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
      console.log("error aa raha hai");
      console.error(`❌ Error sending bulk email:`, error.message);
    }
  }

  async sendExpiryNotifications() {
    try {
      console.log('🔔 Starting subscription email notifications');

      const today = new Date().toISOString().split('T')[0];
      const oneDayBefore = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const twoDaysBefore = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      // Fetch user emails in batches
      const [twoDaysData] = await con.promise().query(`
        SELECT email FROM users WHERE enddate = ? AND active_status = 1
      `, [twoDaysBefore]);

      const [oneDayData] = await con.promise().query(`
        SELECT email FROM users WHERE enddate = ? AND active_status = 1
      `, [oneDayBefore]);

      const [expiredData] = await con.promise().query(`
        SELECT email FROM users WHERE enddate = ? AND active_status = 0
      `, [today]);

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
