const express = require('express');
const router = express.Router();
const { isAuthenticated } = require('../middleware/authMiddleware');
const logger = require('../utils/logger');
const bankModel = require('../models/bankModel');
const userModel = require('../models/userModel');

router.get('/dashboard', isAuthenticated, (req, res) => {
  const userId = req.user.id;

  userModel.findUserById(userId, (err, user) => {
    if (err || !user) {
      logger.error(`[DASHBOARD ERROR] ${err ? err.message : 'User not found'}`);
      return res.send('Error loading dashboard user.');
    }

    bankModel.getTransactionHistory(userId, (err, transactions) => {
      if (err) {
        logger.error('[DASHBOARD ERROR]', err.message);
        return res.send('Error loading dashboard.');
      }
      res.render('dashboard', {
        user: user,
        transactions: transactions || [],
      });
    });
  });
});

router.post('/deposit', isAuthenticated, (req, res) => {
  const userId = req.user.id;
  const amount = req.body.amount; 

  logger.info(`DEPOSIT ATTEMPT: User ${req.user.username} | Amount: ${amount}`);

  // Handle the input validation where the neagtive amount cannot be accepted
  const depositAmount = parseFloat(amount);
  if (isNaN(depositAmount) || depositAmount <= 0) {
    logger.warn(`DEPOSIT FAILED: User ${req.user.username}`);
    return res.send('Invalid deposit amount. Amount must be greater than zero. <a href="/dashboard">Go back</a>');
  }

  bankModel.getBalance(userId, (err, row) => {
    if (err) {
      logger.error(`BALANCE ERROR: ${req.user.username}`);
      return res.send('Error fetching balance.');
    }
    const currentBalance = row.balance;
    const newBalance = currentBalance + depositAmount; // Can result in NaN if amount is not a number

    bankModel.updateBalance(userId, newBalance, (err) => {
      if (err){
         logger.error(`BALANCE ERROR CANNOT UPDATE: ${req.user.username}`);
         return res.send('Error updating balance.');
      }
      bankModel.recordTransaction(userId, 'Deposit', depositAmount, `Deposited $${depositAmount}`, (err) => {
        if (err) logger.error(`DEPOSIT RECORD ERROR: ${req.user.username}`);
        logger.info(`[DEPOSIT SUCCESS] User: "${req.user.username}" | New Balance: $${newBalance}`);
        res.redirect('/dashboard');
      });
    });
  });
});

router.post('/withdraw', isAuthenticated, (req, res) => {
  const userId = req.user.id;
  const amount = req.body.amount; // Raw, unvalidated input

  logger.info(`[WITHDRAW ATTEMPT] User: "${req.user.username}" | Amount: ${amount}`);

  // Handle the input validation where the neagtive amount cannot be accepted
  const withdrawAmount = parseFloat(amount);
  if (isNaN(withdrawAmount) || withdrawAmount <= 0) {
    logger.warn(`Invalid Withdraw Ammount: ${req.user.username}`)
    return res.send('Invalid withdraw amount. Amount must be greater than zero. <a href="/dashboard">Go back</a>');
  }

  bankModel.getBalance(userId, (err, row) => {
    if (err) return res.send('Error fetching balance.');

    const currentBalance = row.balance;
    // Validation: Check if user has sufficient funds
    if (currentBalance < withdrawAmount) {
      logger.warn(`[INSUFFICIENT FUNDS] USER: ${req.user.username}`);
      return res.send('Insufficient funds. <a href="/dashboard">Go back</a>');
    }
    const newBalance = currentBalance - withdrawAmount;

    bankModel.updateBalance(userId, newBalance, (err) => {
      if (err) {
        logger.error(`Updating Balance Failed USER: ${req.user.username}`)
        return res.send('Error updating balance.');
      }

      bankModel.recordTransaction(userId, 'Withdrawal', withdrawAmount, `Withdrew $${withdrawAmount}`, (err) => {
        if (err) logger.error('[WITHDRAW RECORD ERROR]', err.message);
        console.log(`[WITHDRAW SUCCESS] User: "${req.user.username}" | New Balance: $${newBalance}`);
        res.redirect('/dashboard');
      });
    });
  });
});

router.post('/transfer', isAuthenticated, (req, res) => {
  const senderId = req.user.id;
  const { recipient, amount, description } = req.body; 

  logger.info(`[TRANSFER ATTEMPT] From: "${req.user.username}" | To: "${recipient}" | Amount: ${amount} | Desc: "${description}"`);

  // Handle the input validation where the neagtive amount cannot be accepted
  const transferAmount = parseFloat(amount);
  if (isNaN(transferAmount) || transferAmount <= 0) {
    logger.warn(`Invalid Amount USER: ${req.user.username}`)
    return res.send('Invalid transfer amount. Amount must be greater than zero. <a href="/dashboard">Go back</a>');
  }

  userModel.findUserByUsername(recipient, (err, recipientUser) => {
    if (err) {
      console.error('[TRANSFER ERROR - DB]', err.message);
      return res.send('Database error during transfer.');
    }

    if (!recipientUser) {
      console.log(`[TRANSFER FAILED] Recipient not found: "${recipient}"`);
      return res.send(`Recipient "${recipient}" not found. <a href="/dashboard">Go back</a>`);
    }

    if (recipientUser.id === senderId) {
      return res.send('Cannot transfer to yourself. <a href="/dashboard">Go back</a>');
    }

    // Deduct from sender with balance check
    bankModel.getBalance(senderId, (err, senderRow) => {
      if (err) return res.send('Error fetching your balance.');

      if (senderRow.balance < transferAmount) {
        return res.send('Insufficient funds to complete transfer. <a href="/dashboard">Go back</a>');
      }

      const senderNewBalance = senderRow.balance - transferAmount;

      bankModel.updateBalance(senderId, senderNewBalance, (err) => {
        if (err) return res.send('Error updating your balance.');

        // Add to recipient
        bankModel.getBalance(recipientUser.id, (err, recipientRow) => {
          if (err) return res.send('Error fetching recipient balance.');

          const recipientNewBalance = recipientRow.balance + transferAmount;

          bankModel.updateBalance(recipientUser.id, recipientNewBalance, (err) => {
            if (err) return res.send('Error updating recipient balance.');

            // Record transaction for sender
            const txDescription = description || `Transfer to ${recipientUser.username}`;
            bankModel.recordTransaction(senderId, 'Transfer Out', transferAmount, `To ${recipientUser.username}: ${txDescription}`, (err) => {
              if (err) console.error('[TRANSFER RECORD ERROR (sender)]', err.message);
            });
            bankModel.recordTransaction(recipientUser.id, 'Transfer In', transferAmount, `From ${req.user.username}: ${txDescription}`, (err) => {
              if (err) console.error('[TRANSFER RECORD ERROR (recipient)]', err.message);
            });

            logger.info(`TRANSFER SUCCESS | amount=${transferAmount} | from=${req.user.username} | to=${recipientUser.username} | senderBalance=${senderNewBalance}`);
            res.redirect('/dashboard');
          });
        });
      });
    });
  });
});


module.exports = router;
