const express = require('express');
const router = express.Router();
const CardController = require('../Controllers/CardController');
const ensureAuthenticated = require('../Middlewares/Auth');

// All card routes require authentication
router.use(ensureAuthenticated);

// Card management routes
router.post('/create', CardController.createCard);
router.get('/list', CardController.getCards);
router.get('/:cardId', CardController.getCard);
router.post('/:cardId/freeze', CardController.toggleCardFreeze);
router.delete('/:cardId', CardController.terminateCard);
router.post('/:cardId/fund', CardController.fundCard);
router.get('/:cardId/transactions', CardController.getCardTransactions);
router.put('/:cardId/settings', CardController.updateCardSettings);

module.exports = router;