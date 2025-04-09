const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: {
    user: 'qresto00@gmail.com',
    pass: 'kxow gohw gkav ptpy',
  },
});

const mailOptions = {
  from: 'qresto00@gmail.com',
  to: 'kishansah12223@gmail.com',
  subject: 'SMTP Test',
  text: 'If you received this, SMTP works!',
};

transporter.sendMail(mailOptions, (error, info) => {
  if (error) {
    return console.error('Error:', error);
  }
  console.log('Email sent:', info.response);
});