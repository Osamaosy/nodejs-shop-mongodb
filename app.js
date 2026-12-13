require('dotenv').config();
const path = require('path');

const express = require('express');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoDBStore = require('connect-mongodb-session')(session);
const csrf = require('csurf')
const flash = require('connect-flash')
const multer = require('multer');

const errorController = require('./controllers/error');
const User = require('./models/user');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/shop';
const PORT = Number(process.env.PORT) || 3000;


const app = express();

// Health check used by hosting platforms (Render health check, Docker HEALTHCHECK).
// It answers before sessions, CSRF and the database-backed routes, so a cold
// start can be probed without touching MongoDB.
app.get('/health', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({
    status: dbUp ? 'ok' : 'starting',
    db: dbUp ? 'up' : 'down',
    uptime: Math.round(process.uptime())
  });
});
const store = new MongoDBStore({
  uri: MONGODB_URI,
  collection: 'sessions'
});

const csfrProtection = csrf();

const fileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'images');
  },
  filename: (req, file, cb) => {
    cb(null, new Date().toISOString() + '-' + file.originalname);
  }
});

const fileFilter = (req, file, cb) => {
  if (
    file.mimetype === 'image/png' ||
    file.mimetype === 'image/jpg' ||
    file.mimetype === 'image/jpeg'
  ) {
    cb(null, true);
  } else {
    cb(null, false);
  }
};


app.set('view engine', 'ejs');
app.set('views', 'views');

const adminRoutes = require('./routes/admin');
const shopRoutes = require('./routes/shop');
const authRoutes = require('./routes/auth');

app.use(bodyParser.urlencoded({ extended: false }));
app.use(
  multer({ storage: fileStorage, fileFilter: fileFilter }).single('image')
);
app.use(express.static(path.join(__dirname, 'public')));
app.use('/images', express.static(path.join(__dirname, 'images')));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'my secret',
    resave: false,
    saveUninitialized: false,
    store: store
  })
);

app.use((req, res, next) => {
  // throw new Error('Sync Dummy');
  if (!req.session.user) {
    return next();
  }
  User.findById(req.session.user._id)
    .then(user => {
      if (!user) {
        return next();
      }
      req.user = user;
      next();
    })
    .catch(err => {
      next(new Error(err));
    });
});

app.use(csfrProtection);
app.use(flash());

app.use((req, res, next) => {
  res.locals.isAuthenticated = req.session.isLoggedIn;
  // Admin links and the signup link are rendered from these two flags.
  res.locals.isAdmin = Boolean(req.user && req.user.isAdmin);
  res.locals.allowSignup = process.env.ALLOW_SIGNUP !== 'false';
  res.locals.csrfToken = req.csrfToken();
  next();
});

app.use('/admin', adminRoutes);
app.use(shopRoutes);
app.use(authRoutes);

app.get('/500', errorController.get500);
app.use(errorController.get404);

app.use((error, req, res, next) => {
  console.log("🔴 Error occurred:", error); // عشان تشوف سبب الخطأ في الترمينال

  const isLoggedIn = req.session && req.session.isLoggedIn;

  res.status(500).render('500', {
    pageTitle: 'Error!',
    path: '/500',
    isAuthenticated: isLoggedIn
  });
});

// Managed MongoDB (Atlas) can be a few seconds away when the container starts,
// so retry instead of dying on the first refused connection.
const CONNECT_ATTEMPTS = Number(process.env.DB_CONNECT_ATTEMPTS) || 6;

async function connectWithRetry() {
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

connectWithRetry()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Shop listening on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error('Could not connect to MongoDB, exiting:', err.message);
    process.exit(1);
  });