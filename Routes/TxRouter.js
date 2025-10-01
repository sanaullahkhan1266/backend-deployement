const router = require('express').Router();
const ensureAuthenticated = require('../Middlewares/Auth');
const { history } = require('../Controllers/TxController');
const { sendErc20 } = require('../Controllers/SendController');

// Protect the route with JWT to avoid abuse
router.get('/history', ensureAuthenticated, history);

module.exports = router;

// POST send endpoint
router.post('/send', ensureAuthenticated, sendErc20);


