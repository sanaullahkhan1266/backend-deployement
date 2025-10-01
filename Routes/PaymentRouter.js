const express = require('express');
const router = express.Router();
const PaymentController = require('../Controllers/PaymentController');
const ensureAuthenticated = require('../Middlewares/Auth');

// Protected routes (require authentication)
router.post('/charge', ensureAuthenticated, PaymentController.createCharge);
router.get('/charge/:chargeId', ensureAuthenticated, PaymentController.getCharge);
router.get('/charges', ensureAuthenticated, PaymentController.listCharges);
router.post('/charge/:chargeId/cancel', ensureAuthenticated, PaymentController.cancelCharge);
router.post('/checkout', ensureAuthenticated, PaymentController.createCheckout);


router.post('/webhook', PaymentController.handleWebhook);

module.exports = router;