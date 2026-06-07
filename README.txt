SECURE BANK APPLICATION
========================
A Node.js/Express banking application built for cybersecurity training. The project follows a full security lifecycle: building a deliberately vulnerable app, exploiting its weaknesses using Burp Suite, implementing industry-standard mitigations, and auditing the hardened result with OWASP ZAP and Nikto.

Tech Stack: Node.js, Express, EJS, SQLite3, bcrypt, JWT, helmet, csurf, cors, express-rate-limit, winston


CODE CHANGES SUMMARY
========================

1. SQL Injection Prevention — models/userModel.js
   - Replaced raw string concatenation in SQL queries with parameterized queries using placeholder (?) syntax.
   - Applied to findUserByCredentials(), findUserById(), and findUserByUsername() functions.

2. Password Hashing — routes/auth.js, config/db.js
   - Integrated bcrypt to hash passwords before storing in the database.
   - Login now uses bcrypt.compare() instead of plain text comparison.
   - Seed data passwords are also hashed before insertion.

3. JWT Authentication — middleware/authMiddleware.js, routes/auth.js
   - Replaced insecure unsigned userId cookie with signed JSON Web Tokens.
   - Token is stored in an httpOnly cookie with 1-hour expiry.
   - authMiddleware verifies the JWT signature on every protected route.

4. Input Validation — routes/bank.js
   - Added server-side validation to /deposit, /withdraw, and /transfer routes.
   - Rejects negative and non-numeric amounts.
   - Added insufficient funds checks to /withdraw and /transfer.

5. CSRF Protection — app.js, views/dashboard.ejs, views/login.ejs, views/signup.ejs
   - Integrated csurf middleware with httpOnly cookies.
   - Injected CSRF token globally via res.locals.csrfToken.
   - Added hidden _csrf input field to all POST forms.
   - Added a 403 Forbidden error handler for invalid CSRF tokens.

6. Security Headers — app.js
   - Configured helmet middleware with:
     Content-Security-Policy (blocks unauthorized scripts)
     Strict-Transport-Security / HSTS (forces HTTPS for 1 year)
     X-Content-Type-Options (prevents MIME-sniffing)
     X-Frame-Options (prevents clickjacking)

7. CORS Configuration — app.js
   - Restricted cross-origin requests to trusted localhost origins only.
   - Limited allowed methods to GET and POST.

8. Rate Limiting — routes/auth.js
   - Added express-rate-limit on the /login route.
   - Limits each IP to 5 login attempts per 15-minute window.
   - Returns 429 Too Many Requests and logs the blocked IP.

9. Security Logging — utils/logger.js
   - Integrated winston to log all security events to console and Logs/security.log.
   - Logs login attempts, signups, transactions, rate limit violations, and CSRF mismatches.
   - Log file is consumed by Fail2ban on Linux for automated IP banning.
