// Fills a local database with one demo account and a few products so the shop
// can be clicked through right after setup. Local development only.
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const Product = require('../models/product');
const User = require('../models/user');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/shop';

const products = [
  { title: 'Mechanical Keyboard', price: 89.9, description: 'Hot-swappable 75% keyboard with brown switches.', imageUrl: '/images/keyboard.jpg' },
  { title: 'USB-C Hub', price: 34.5, description: 'Seven ports, HDMI 4K, 100W pass-through charging.', imageUrl: '/images/hub.jpg' },
  { title: 'Laptop Stand', price: 27.0, description: 'Aluminium stand with adjustable height.', imageUrl: '/images/stand.jpg' },
  { title: 'Noise Cancelling Headphones', price: 149.0, description: 'Over-ear, 30 hour battery, USB-C charging.', imageUrl: '/images/headphones.jpg' },
  { title: 'Wireless Mouse', price: 22.0, description: 'Silent clicks, 1600 DPI, one AA battery.', imageUrl: '/images/mouse.jpg' },
  { title: '27 inch Monitor', price: 219.0, description: 'IPS panel, 1440p, 75Hz, height adjustable.', imageUrl: '/images/monitor.jpg' }
];

async function seed() {
  await mongoose.connect(MONGODB_URI);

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
  console.error('Seeding failed:', error);
  process.exit(1);
});
