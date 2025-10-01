const express = require('express');
const router = express.Router();
const TwoFactorController = require('../Controllers/TwoFactorController');
const ensureAuthenticated = require('../Middlewares/Auth');

// Protected routes (require authentication)
router.post('/enable', ensureAuthenticated, TwoFactorController.enable2FA);
router.post('/verify-setup', ensureAuthenticated, TwoFactorController.verify2FASetup);
router.post('/disable', ensureAuthenticated, TwoFactorController.disable2FA);
router.get('/status', ensureAuthenticated, TwoFactorController.get2FAStatus);
router.post('/backup-codes', ensureAuthenticated, TwoFactorController.generateBackupCodes);

// Public route for 2FA verification during login
router.post('/verify', TwoFactorController.verify2FAToken);

module.exports = router;