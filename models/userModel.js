const db = require('../config/db');
const logger = require('../utils/logger');

// ============================================================
//  USER MODEL
//  All database queries related to users are here.

/**
 First Fix: 
 Replace this const query = "SELECT * FROM users WHERE username = '" + username + "' AND password = '" + password + "'";
 with const query = "SELECT * FROM users WHERE username = ? AND password = ?";
*/
function findUserByCredentials(username, password, callback) {
  const query =
    "SELECT * FROM users WHERE username = ? AND password = ?";

  db.get(query, [username, password], (err, row) => {
    if (err) return callback(err, null);
    return callback(null, row);
  });
}
/**
 * Fix 2: SQL Injection inside the transfer money where the system have to find the user
 */
function findUserById(userId, callback) {
  const query = "SELECT * FROM users WHERE id = ?";
  db.get(query, [userId], callback);
}

/**
 * Fix 3: Same as we have done for ID
 */
function findUserByUsername(username, callback) {
  const query = "SELECT * FROM users WHERE username = ?";
  db.get(query, [username], callback);
}

/**
 * Create a new user.
 * 
 * ⚠️  VULNERABILITY: Password is stored in plain text.
 * 🔒 FIX (Phase 2): Hash password with bcrypt before storing.
 */
function createUser(username, password, email, callback) {
  // We use parameterized queries here so XSS payloads containing single quotes
  // (like <script>alert('XSS')</script>) can be stored without crashing the DB.
  // The vulnerability is in the rendering of this data on the dashboard.
  const query = `INSERT INTO users (username, password, email) VALUES (?, ?, ?)`;
  logger.info(`[SIGNUP] New user registering: ${username}`);
  
  db.run(query, [username, password, email], function(err) {
    callback(err, this ? this.lastID : null);
  });
}

module.exports = {
  findUserByCredentials,
  findUserById,
  findUserByUsername,
  createUser,
};
