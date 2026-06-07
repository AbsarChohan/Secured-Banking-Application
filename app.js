const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
const logger = require('./utils/logger');
const cors = require('cors');
const app = express();

// Set trust proxy so rate limiting gets the real IP behind reverse proxies
app.set('trust proxy', 1);

// --------------------------------------------------------
//  MIDDLEWARE SETUP
//  Added helmet to secure HTTP headers.
// --------------------------------------------------------
//  SECURITY HEADERS & CSP CONFIGURATION (Helmet)
// --------------------------------------------------------
const helmet = require('helmet');

app.use(helmet({
  xContentTypeOptions: true,
  //Content Security Policy (CSP)
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"], 
      // Allows styles from our own server and inline styles
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"],
      // upgradeInsecureRequests: [], 
    },
  },
  // Strict-Transport-Security (HSTS)
  hsts: {
    maxAge: 31536000, // 1 year in seconds
    includeSubDomains: true,
    preload: true
  }
}));

app.use(express.urlencoded({ extended: true })); // Parse form data
app.use(express.json());

// --------------------------------------------------------
//  CORS CONFIGURATION
//  Restrict unauthorized cross-origin requests
// --------------------------------------------------------
const corsOptions = {
  
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  methods: ['GET', 'POST'],
  credentials: true
};
app.use(cors(corsOptions));

app.use(cookieParser()); // Parse cookies (needed for weak auth)
app.use(express.static(path.join(__dirname, 'public'))); // Serve CSS/static files

// --------------------------------------------------------
//  CSRF PROTECTION
// --------------------------------------------------------
const csurf = require('csurf');
const csrfProtection = csurf({ cookie: { httpOnly: true } });
app.use(csrfProtection);

// Make the CSRF token available to all views automatically
app.use((req, res, next) => {
  res.locals.csrfToken = req.csrfToken();
  next();
});

// --------------------------------------------------------
//  VIEW ENGINE
//  Using EJS for simple server-side HTML rendering.
//  Views are stored in the /views directory.
// --------------------------------------------------------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// --------------------------------------------------------
//  DATABASE INITIALIZATION
//  Importing db.js triggers the database setup and seeding.
// --------------------------------------------------------
require('./config/db');

// --------------------------------------------------------
//  ROUTES
// --------------------------------------------------------
const authRoutes = require('./routes/auth');
const bankRoutes = require('./routes/bank');

app.use('/', authRoutes); // /login, /signup, /logout
app.use('/', bankRoutes); // /dashboard, /deposit, /withdraw, /transfer

// Root redirect
app.get('/', (req, res) => {
  if (req.cookies.token) {
    return res.redirect('/dashboard');
  }
  res.redirect('/login');
});

// --------------------------------------------------------
//  CSRF ERROR HANDLER
// --------------------------------------------------------
app.use((err, req, res, next) => {
  if (err.code !== 'EBADCSRFTOKEN') return next(err);
  logger.warn(`CSRF TOKEN MISMATCH OR MISSING: ${req.ip}`);
  res.status(403).send('<h2>403 - Forbidden</h2><p>Invalid CSRF Token. The request was blocked.</p><a href="/dashboard">Go back</a>');
});

// --------------------------------------------------------
//  404 HANDLER
// --------------------------------------------------------
app.use((req, res) => {
  res.status(404).send('<h2>404 - Page Not Found</h2><a href="/dashboard">Go to Dashboard</a>');
});

// --------------------------------------------------------
//  START SERVER
// --------------------------------------------------------
const PORT = process.env.PORT || 3000;
logger.info("Application started");
app.listen(PORT, () => {
  console.log('');
  console.log('====================================================');
  console.log('  ⚠️   VULNERABLE BANKING APP — PHASE 1');
  console.log('  🚨  FOR CYBERSECURITY TRAINING ONLY');
  console.log('====================================================');
  console.log(`  🌐  Running at: http://localhost:${PORT}`);
  console.log('');
  console.log('  📋  Default Test Accounts:');
  console.log('      alice / 123   (Balance: $5000)');
  console.log('      bob   / 123   (Balance: $3000)');
  console.log('      admin / admin (Balance: $99999)');
  console.log('');
  console.log('  🎯  Attack Testing Points:');
  console.log("      SQL Injection  -> /login (username field)");
  console.log("      Stored XSS     -> /transfer (description field) -> /dashboard");
  console.log("      Logic Flaw     -> /deposit or /withdraw (negative amounts)");
  console.log("      IDOR/Auth      -> Change 'userId' cookie in browser dev tools");
  console.log('====================================================');
  console.log('');
});

module.exports = app;
