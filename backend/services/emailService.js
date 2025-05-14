const nodemailer = require('nodemailer');
require('dotenv').config();

class EmailService {
  constructor() {
    if (!process.env.EMAIL_PASS) {
      throw new Error('Email password not configured');
    }
    
    this.transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true, // true for 465, false for other ports
      auth: {
        user: 'qresto00@gmail.com',
        pass: process.env.EMAIL_PASS
      }
    });
  }

  async sendVerificationEmail(email, verificationToken) {
    const verificationLink = `${process.env.BACKEND_URL}/verify?token=${verificationToken}`;
    console.log(email);
    const mailOptions = {
      from: 'qresto00@gmail.com',
      to: email,
      subject: 'Verify Your Email',
      html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #f8f9fa; padding: 20px; text-align: center;">
          <h2 style="color: #343a40;">Welcome to QResto!</h2>
        </div>
        <div style="padding: 20px;">
          <p>Thank you for registering. Please verify your email address by clicking the button below:</p>
          <a href="${verificationLink}" 
             style="display: inline-block; background-color: #28a745; color: white; 
                    padding: 10px 20px; text-decoration: none; border-radius: 5px; margin: 20px 0;">
            Verify Email
          </a>
          <p>Or copy and paste this link into your browser:</p>
          <p style="word-break: break-all;">${verificationLink}</p>
          <p>If you didn't request this, please ignore this email.</p>
        </div>
        <div style="background-color: #f8f9fa; padding: 10px; text-align: center; font-size: 12px;">
          <p>© ${new Date().getFullYear()} QResto. All rights reserved.</p>
        </div>
      </div>
      `,
      text: `Please verify your email by visiting this link: ${verificationLink}`
    };

    try {
      await this.transporter.sendMail(mailOptions);
      return { success: true };
    } catch (error) {
      console.error('Email error:', error);
      return { success: false, error };
    }
  }
}

module.exports = new EmailService();