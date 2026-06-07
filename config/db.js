const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// ============================================================
//  DATABASE SETUP
//  Using SQLite so no external DB server is needed.
//  The database file is created in the project root.
// ============================================================
const DB_PATH = path.join(__dirname, '..', 'bank.sqlite');

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('[DB ERROR] Could not connect to database:', err.message);
  } else {
    console.log('[DB] Connected to SQLite database at:', DB_PATH);
    initializeDatabase();
  }
});

function initializeDatabase() {
  // -------------------------------------------------------
  //  Create USERS table
  //  VULNERABILITY: 'password' is stored as plain text.
  //  FIX (Phase 2): Hash password with bcrypt before storing.
  // -------------------------------------------------------
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id       INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      email    TEXT,
      balance  REAL DEFAULT 1000.00
    )
  `, (err) => {
    if (err) {
      console.error('[DB ERROR] Failed to create users table:', err.message);
    } else {
      console.log('[DB] Users table ready.');
      seedUsers(); // Seed default accounts after table is ready
    }
  });

  // -------------------------------------------------------
  //  Create TRANSACTIONS table
  //  Stores all financial activity for history display.
  //  'description' field is displayed raw on dashboard -> XSS vector.
  // -------------------------------------------------------
  db.run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL,
      type        TEXT NOT NULL,
      amount      REAL NOT NULL,
      description TEXT,
      created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `, (err) => {
    if (err) console.error('[DB ERROR] Failed to create transactions table:', err.message);
    else console.log('[DB] Transactions table ready.');
  });
}

const bcrypt = require('bcrypt');

// ============================================================
//  SEED DATA
//  Creates default admin account.
// ============================================================
async function seedUsers() {
  const testUsers = [
    { username: 'admin', password: 'admin', email: 'admin@bank.com', balance: 99999.00 },
  ];

  for (const user of testUsers) {
    const hashedPassword = await bcrypt.hash(user.password, 10);
    // Use INSERT OR IGNORE so seeds are only applied once on first run
    db.run(
      `INSERT OR IGNORE INTO users (username, password, email, balance) VALUES (?, ?, ?, ?)`,
      [user.username, hashedPassword, user.email, user.balance],
      function(err) {
        if (err) {
          console.error(`[DB ERROR] Could not seed user '${user.username}':`, err.message);
        } else if (this.changes > 0) {
          console.log(`[DB] Seeded user: ${user.username} (balance: $${user.balance})`);
        }
      }
    );
  }
}

module.exports = db;
