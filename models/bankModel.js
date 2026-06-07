const db = require('../config/db');

// ============================================================
//  BANK MODEL
//  All database queries related to banking operations.
// ============================================================


/**
 * Get a user's current balance.
 */

/** Fix SQL Vulnerability */
function getBalance(userId, callback) {
  // SECURITY FIX: Parameterized query prevents SQL Injection
  const query = "SELECT balance FROM users WHERE id = ?";

  db.get(query, [userId], callback);
}

/**
 * Update a user's balance (used for deposit, withdraw, transfer).
 * 
 * ⚠️  VULNERABILITY: No validation here — negative amounts are accepted.
 * A negative deposit effectively becomes a withdrawal.
 */
function updateBalance(userId, newBalance, callback) {
  // VULNERABLE: String concatenation
  const query = `UPDATE users SET balance = ${newBalance} WHERE id = ${userId}`;
  db.run(query, callback);
}

function recordTransaction(userId, type, amount, description, callback) {
  const query = `
    INSERT INTO transactions (user_id, type, amount, description)
    VALUES (?, ?, ?, ?)
  `;
  db.run(query, [userId, type, amount, description], callback);
}

/**
 * Get all transactions for a user, ordered newest first.
 * Displayed directly on the dashboard without HTML escaping.
 */
function getTransactionHistory(userId, callback) {
  // Security Fix SQL vulnerability
  const query = `
    SELECT * FROM transactions
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 20
  `;

  db.all(query, [userId], callback);
}


module.exports = {
  getBalance,
  updateBalance,
  recordTransaction,
  getTransactionHistory,
};
