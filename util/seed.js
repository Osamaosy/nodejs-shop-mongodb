// Seeds the demo catalogue and accounts.
//
//   node util/seed.js              reset the demo data and seed again
//   node util/seed.js --reset      same as above, spelled out
//   node util/seed.js --if-empty   seed only when there are no products yet
//
// Reset wipes products, every user except the environment admin, and all
// sessions, then writes the demo catalogue and the demo customer again. On a
// hosted demo it is the one-command way to restore a defaced shop:
//   RESET_DEMO_ON_BOOT=true, restart the service, remove the variable.
//
// No secret is ever written to the database. The admin account, when
// ADMIN_EMAIL and ADMIN_PASSWORD are set, gets a hash of a random value nobody
// knows; signing in to it is checked against those two environment variables in
// controllers/auth.js.
require('dotenv').config();
const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const Product = require('../models/product');
const User = require('../models/user');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/shop';
const IF_EMPTY = process.argv.includes('--if-empty');
const CONNECT_ATTEMPTS = Number(process.env.DB_CONNECT_ATTEMPTS) || 6;

// Image paths are relative: the views render them as src="/<imageUrl>", and the
// placeholder files live in public/images.
const products = [
  { title: 'Mechanical Keyboard', price: 89.9, description: 'Hot-swappable 75% keyboard with brown switches.', imageUrl: 'images/keyboard.svg' },
  { title: 'USB-C Hub', price: 34.5, description: 'Seven ports, HDMI 4K, 100W pass-through charging.', imageUrl: 'images/hub.svg' },
  { title: 'Laptop Stand', price: 27.0, description: 'Aluminium stand with adjustable height.', imageUrl: 'images/stand.svg' },
  { title: 'Noise Cancelling Headphones', price: 149.0, description: 'Over-ear, 30 hour battery, USB-C charging.', imageUrl: 'images/headphones.svg' },
  { title: 'Wireless Mouse', price: 22.0, description: 'Silent clicks, 1600 DPI, one AA battery.', imageUrl: 'images/mouse.svg' },
  { title: '27 inch Monitor', price: 219.0, description: 'IPS panel, 1440p, 75Hz, height adjustable.', imageUrl: 'images/monitor.svg' }
];

const demoAccount = {
  name: 'Demo Customer',
  email: 'demo@shop.local',
  password: 'demo1234'
};

function adminEmail() {
  return (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
}

async function connect() {
  for (let attempt = 1; attempt <= CONNECT_ATTEMPTS; attempt += 1) {
    try {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
      return;
    } catch (err) {
      console.error(`MongoDB connection attempt ${attempt}/${CONNECT_ATTEMPTS} failed: ${err.message}`);
      if (attempt === CONNECT_ATTEMPTS) throw err;
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
}

// The admin account carries no usable password: the login is checked against
// ADMIN_EMAIL/ADMIN_PASSWORD in controllers/auth.js.
async function ensureAdmin() {
  const email = adminEmail();
  if (!email || !process.env.ADMIN_PASSWORD) {
    console.log('ADMIN_EMAIL/ADMIN_PASSWORD not set: no admin account, /admin is closed to everyone.');
    return;
  }
  const existing = await User.findOne({ email });
  if (existing) {
    if (!existing.isAdmin) {
      existing.isAdmin = true;
      await existing.save();
    }
    console.log(`Admin account ready: ${email} (password comes from ADMIN_PASSWORD).`);
    return;
  }
  const unusableHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
  await new User({
    name: 'Shop Admin',
    email,
    password: unusableHash,
    isAdmin: true,
    cart: { items: [] }
  }).save();
  console.log(`Created admin account: ${email} (password comes from ADMIN_PASSWORD).`);
}

async function resetDemoData() {
  await Product.deleteMany({});

  // Keep the environment admin (if any); drop every other account, including
  // the ones a visitor may have created while signup was open.
  const keepAdmin = adminEmail();
  await User.deleteMany(keepAdmin ? { email: { $ne: keepAdmin } } : {});

  // Sessions point at deleted users, so start everyone logged out.
  await mongoose.connection.db.collection('sessions').deleteMany({});

  const hashedPassword = await bcrypt.hash(demoAccount.password, 12);
  const customer = await new User({
    name: demoAccount.name,
    email: demoAccount.email,
    password: hashedPassword,
    isAdmin: false,
    cart: { items: [] }
  }).save();

  await Product.insertMany(products.map(product => ({ ...product, userId: customer._id })));

  console.log(`Seeded ${products.length} products. Demo login: ${demoAccount.email} / ${demoAccount.password} (customer, no admin access).`);
}

async function main() {
  await connect();

  if (IF_EMPTY) {
    const existing = await Product.countDocuments();
    if (existing > 0) {
      console.log(`Database already has ${existing} products, keeping them.`);
      await ensureAdmin();
      await mongoose.disconnect();
      return;
    }
  }

  await resetDemoData();
  await ensureAdmin();
  await mongoose.disconnect();
}

main().catch(error => {
  console.error('Seeding failed:', error.message);
  process.exit(1);
});
