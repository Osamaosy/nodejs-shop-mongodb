const nodemailer = require('nodemailer');

// SMTP credentials come from the environment so they never live in the repo.
// For local development point these at a Mailtrap inbox (see .env.example).
const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: Number(process.env.MAIL_PORT) || 587,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS
  }
});

module.exports = transporter;
