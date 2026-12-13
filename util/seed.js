// Fills the database with one demo account and a few products so the shop can
// be clicked through right after setup.
//
//   node util/seed.js              reset the demo data (local development)
//   node util/seed.js --if-empty   seed only when there are no products yet
//                                  (used on deploy: safe to run on every boot)
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const Product = require('../models/product');
const User = require('../models/user');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/shop';
const IF_EMPTY = process.argv.includes('--if-empty');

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

const CONNECT_ATTEMPTS = Number(process.env.DB_CONNECT_ATTEMPTS) || 6;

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

async function seed() {
  await connect();

  if (IF_EMPTY) {
    const existing = await Product.countDocuments();
    if (existing > 0) {
      console.log(`Database already has ${existing} products, skipping seed.`);
      await mongoose.disconnect();
      return;
    }
  }

  await Product.deleteMany({});
  await User.deleteMany({ email: 'demo@shop.local' });

  const hashedPassword = await bcrypt.hash('demo1234', 12);
  const user = await new User({
    name: 'Demo Admin',
    email: 'demo@shop.local',
    password: hashedPassword,
    cart: { items: [] }
  }).save();

  await Product.insertMany(products.map(product => ({ ...product, userId: user._id })));

  console.log(`Seeded ${products.length} products for demo@shop.local (password: demo1234).`);
  await mongoose.disconnect();
}

seed().catch(error => {
  console.error('Seeding failed:', error.message);
  process.exit(1);
});
