const express = require('express');
const router = express.Router();
const userModel = require('../models/userModel');
const logger = require('../utils/logger');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');

// --------------------------------------------------------
//  RATE LIMITING CONFIGURATION
// --------------------------------------------------------
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per `window` (here, per 15 minutes)
  message: 'Too many login attempts from this IP, please try again after 15 minutes.',
  handler: (req, res, next, options) => {
    logger.warn(`RATE LIMIT EXCEEDED: ${req.ip} triggered application block.`);
    res.status(options.statusCode).render('login', { error: options.message });
  }
});

// ============================================================
//  AUTH ROUTES: /login, /signup, /logout
// ============================================================


// ----------------------------------------
//  GET /login — Show the login form
// ----------------------------------------
router.get('/login', (req, res) => {
  if (req.cookies.token) return res.redirect('/dashboard');
  res.render('login', { error: null });
});

// ----------------------------------------
//  POST /login — Process login credentials
//
// ----------------------------------------
router.post('/login', loginLimiter, (req, res) => {
  const { username, password } = req.body;

  // Console log for demo/report visibility
  logger.info(`LOGIN ATTEMPT: ${username} [IP: ${req.ip}]`);

  // VULNERABILITY: Passing raw input directly to the model (no sanitization)
  userModel.findUserByUsername(username, async (err, user) => {
    if (err) {
      logger.warn(`LOGIN FAILED Database error: ${username} [IP: ${req.ip}]`);
      return res.render('login', { error: 'Database error' });      
    }

    if (!user) {
      logger.warn(`LOGIN FAILED Invalid Username or Password: ${username} [IP: ${req.ip}]`);
      return res.render('login', { error: 'Invalid username or password' });      
    }

    // 🔐 Compare hashed password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      logger.warn(`LOGIN FAILED Invalid Username or Password: ${username} [IP: ${req.ip}]`);
      return res.render('login', { error: 'Invalid username or password' });      
    }

    // Login success
    const token = jwt.sign(
      { id: user.id, username: user.username },
      process.env.JWT_SECRET || 'supersecretkey',
      { expiresIn: '1h' }
    );

// Store token in cookie
res.cookie('token', token, {
  httpOnly: true
});

logger.info(`LOGIN SUCCESS: ${user.username} (ID: ${user.id}) [IP: ${req.ip}]`);

res.redirect('/dashboard');
  });
});


// ----------------------------------------
//  GET /signup — Show the registration form
// ----------------------------------------
router.get('/signup', (req, res) =>{
  if (req.cookies.token) return res.redirect('/dashboard');
  res.render('signup', { error: null });
});


router.post('/signup', async (req, res) => {
  const { username, password, email } = req.body;

  // No validation whatsoever — any input is accepted
  if (!username || !password) {
    return res.render('signup', { error: 'Username and password are required.' });
  }

  logger.info(`SIGNUP ATTEMPT: ${username} | Email: ${email} [IP: ${req.ip}]`);
  
// Implementing Bycrypt to save the password in Hash instead of Plain Text

  try {
    // Hash password before storing
    const hashedPassword = await bcrypt.hash(password, 10);

    userModel.createUser(username, hashedPassword, email, (err, newUserId) => {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          return res.render('signup', { error: 'Username already exists.' });
        }
        return res.render('signup', { error: 'Could not create account.' });
      }
      const token = jwt.sign(
        { id: newUserId, username: username },
        process.env.JWT_SECRET || 'supersecretkey',
        { expiresIn: '1h' }
      );
      res.cookie('token', token, { httpOnly: true });
      res.redirect('/dashboard');
    });

  } catch (err) {
    return res.render('signup', { error: 'Server error' });
  }
});


// ----------------------------------------
//  GET /logout — Clear the cookie and redirect
// ----------------------------------------
router.get('/logout', (req, res) => {
  logger.info('User logged out');
  res.clearCookie('token');
  res.redirect('/login');
});


module.exports = router;
