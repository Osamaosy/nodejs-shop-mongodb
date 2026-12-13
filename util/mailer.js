const nodemailer = require('nodemailer');

// SMTP credentials come from the environment so they never live in the repo.
// For local development point these at a Mailtrap inbox (see .env.example).
//
// On a public demo there is often no SMTP account configured. Without this
// fallback nodemailer would fail on signup and password reset and the visitor
// would get a 500 page. jsonTransport accepts the message and discards it, so
// those flows keep working (nothing is actually delivered).
const smtpConfigured = Boolean(process.env.MAIL_HOST && process.env.MAIL_USER);

const transporter = smtpConfigured
  ? nodemailer.createTransport({
      host: process.env.MAIL_HOST,
      port: Number(process.env.MAIL_PORT) || 587,
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS
      }
    })
  : nodemailer.createTransport({ jsonTransport: true });

if (!smtpConfigured) {
  console.log('No MAIL_HOST/MAIL_USER set: emails are accepted and discarded (demo mode).');
}

module.exports = transporter;
