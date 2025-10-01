const axios = require('axios');
const Card = require('../Models/Card');
const User = require('../Models/User');
const crypto = require('crypto');

// Generate UUID v4
const uuidv4 = () => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
};

// Marqeta Configuration
const MARQETA_BASE_URL = process.env.MARQETA_BASE_URL || 'https://sandbox-api.marqeta.com/v3';
const MARQETA_APP_TOKEN = process.env.MARQETA_APP_TOKEN || '';
const MARQETA_ADMIN_TOKEN = process.env.MARQETA_ADMIN_TOKEN || '';

// Create Marqeta API client
const marqetaApi = axios.create({
    baseURL: MARQETA_BASE_URL,
    auth: {
        username: MARQETA_APP_TOKEN,
        password: MARQETA_ADMIN_TOKEN
    },
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    }
});

// Helper function to generate card number (for demo/sandbox)
const generateCardNumber = () => {
    // Visa test card pattern
    const prefix = '4111';
    const middle = Math.floor(Math.random() * 100000000).toString().padStart(8, '0');
    const suffix = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return prefix + middle + suffix;
};

// Helper function to mask card number
const maskCardNumber = (cardNumber) => {
    return '**** **** **** ' + cardNumber.slice(-4);
};

// Create a new virtual card
const createCard = async (req, res) => {
    try {
        const userId = req.userId;
        const { 
            fundingAmount = 100,
            nickname = 'My Virtual Card',
            color = '#3B82F6',
            spendLimit = 1000,
            billingAddress 
        } = req.body;

        // Get user details
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Check if user already has maximum cards (limit to 5)
        const existingCards = await Card.countDocuments({ userId, status: { $ne: 'TERMINATED' } });
        if (existingCards >= 5) {
            return res.status(400).json({
                success: false,
                message: 'Maximum card limit reached (5 cards)'
            });
        }

        // Generate unique tokens
        const userToken = `usr_${uuidv4()}`;
        const cardToken = `card_${uuidv4()}`;

        // In production, this would create actual Marqeta user and card
        // For now, we'll simulate the response
        let marqetaUser, marqetaCard;

        if (MARQETA_APP_TOKEN && MARQETA_ADMIN_TOKEN) {
            try {
                // Create Marqeta user
                marqetaUser = await marqetaApi.post('/users', {
                    token: userToken,
                    email: user.email,
                    first_name: user.name.split(' ')[0],
                    last_name: user.name.split(' ')[1] || 'User',
                    active: true
                });

                // Create card product (if not exists)
                const cardProduct = await marqetaApi.post('/cardproducts', {
                    token: 'virtual_card_product',
                    name: 'Virtual Card',
                    active: true,
                    start_date: new Date().toISOString().split('T')[0]
                }).catch(() => null);

                // Create virtual card
                marqetaCard = await marqetaApi.post('/cards', {
                    token: cardToken,
                    user_token: userToken,
                    card_product_token: 'virtual_card_product',
                    fulfillment: {
                        card_personalization: {
                            text: {
                                name_line_1: {
                                    value: user.name.toUpperCase()
                                }
                            }
                        }
                    }
                });

                // Fund the card
                await marqetaApi.post('/gpaorders', {
                    user_token: userToken,
                    amount: fundingAmount,
                    currency_code: 'USD',
                    funding_source_token: 'program_funding'
                });

            } catch (marqetaError) {
                console.log('Marqeta API not configured, using sandbox mode');
            }
        }

        // Generate card details for sandbox
        const cardNumber = generateCardNumber();
        const expiryMonth = '12';
        const expiryYear = '28';
        const cvv = Math.floor(Math.random() * 900 + 100).toString();

        // Create card in database
        const newCard = new Card({
            userId,
            marqetaCardToken: cardToken,
            marqetaUserToken: userToken,
            cardNumber: cardNumber,
            cardNumberMasked: maskCardNumber(cardNumber),
            cardholderName: user.name.toUpperCase(),
            expiryMonth,
            expiryYear,
            cvv,
            cardType: 'VIRTUAL',
            brand: 'VISA',
            status: 'ACTIVE',
            balance: fundingAmount,
            spendLimit: spendLimit,
            dailySpendLimit: spendLimit / 2,
            monthlySpendLimit: spendLimit * 20,
            currency: 'USD',
            billingAddress: billingAddress || {
                line1: '123 Main Street',
                city: 'San Francisco',
                state: 'CA',
                postalCode: '94105',
                country: 'US'
            },
            metadata: {
                nickname,
                color,
                category: 'general'
            },
            expiresAt: new Date(Date.now() + 5 * 365 * 24 * 60 * 60 * 1000) // 5 years
        });

        await newCard.save();

        // Return safe card object with decrypted sensitive data (only on creation)
        const safeCard = newCard.toSafeObjectWithDecryption(true, true);

        res.status(201).json({
            success: true,
            message: 'Virtual card created successfully',
            data: safeCard
        });

    } catch (error) {
        console.error('Error creating card:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create virtual card',
            error: error.message
        });
    }
};

// Get all user's cards
const getCards = async (req, res) => {
    try {
        const userId = req.userId;
        
        const cards = await Card.find({ 
            userId,
            status: { $ne: 'TERMINATED' }
        }).sort({ createdAt: -1 });

        // Return safe card objects
        const safeCards = cards.map(card => card.toSafeObject());

        res.status(200).json({
            success: true,
            data: safeCards
        });

    } catch (error) {
        console.error('Error fetching cards:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch cards',
            error: error.message
        });
    }
};

// Get single card details
const getCard = async (req, res) => {
    try {
        const userId = req.userId;
        const { cardId } = req.params;

        const card = await Card.findOne({ _id: cardId, userId });
        
        if (!card) {
            return res.status(404).json({
                success: false,
                message: 'Card not found'
            });
        }

        res.status(200).json({
            success: true,
            data: card.toSafeObject()
        });

    } catch (error) {
        console.error('Error fetching card:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch card details',
            error: error.message
        });
    }
};

// Freeze/unfreeze card
const toggleCardFreeze = async (req, res) => {
    try {
        const userId = req.userId;
        const { cardId } = req.params;
        const { action } = req.body; // 'freeze' or 'unfreeze'

        const card = await Card.findOne({ _id: cardId, userId });
        
        if (!card) {
            return res.status(404).json({
                success: false,
                message: 'Card not found'
            });
        }

        if (card.status === 'TERMINATED') {
            return res.status(400).json({
                success: false,
                message: 'Cannot modify terminated card'
            });
        }

        // Update card status
        if (action === 'freeze') {
            card.status = 'FROZEN';
            card.frozenAt = new Date();
            
            // Call Marqeta API to suspend card
            if (MARQETA_APP_TOKEN && MARQETA_ADMIN_TOKEN) {
                try {
                    await marqetaApi.put(`/cards/${card.marqetaCardToken}/transitions`, {
                        card_token: card.marqetaCardToken,
                        channel: 'API',
                        state: 'SUSPENDED',
                        reason_code: '02' // Lost card
                    });
                } catch (marqetaError) {
                    console.log('Marqeta API error:', marqetaError.message);
                }
            }
        } else if (action === 'unfreeze') {
            card.status = 'ACTIVE';
            card.frozenAt = null;
            
            // Call Marqeta API to reactivate card
            if (MARQETA_APP_TOKEN && MARQETA_ADMIN_TOKEN) {
                try {
                    await marqetaApi.put(`/cards/${card.marqetaCardToken}/transitions`, {
                        card_token: card.marqetaCardToken,
                        channel: 'API',
                        state: 'ACTIVE',
                        reason_code: '00'
                    });
                } catch (marqetaError) {
                    console.log('Marqeta API error:', marqetaError.message);
                }
            }
        } else {
            return res.status(400).json({
                success: false,
                message: 'Invalid action. Use "freeze" or "unfreeze"'
            });
        }

        await card.save();

        res.status(200).json({
            success: true,
            message: `Card ${action === 'freeze' ? 'frozen' : 'unfrozen'} successfully`,
            data: card.toSafeObject()
        });

    } catch (error) {
        console.error('Error toggling card freeze:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update card status',
            error: error.message
        });
    }
};

// Terminate card
const terminateCard = async (req, res) => {
    try {
        const userId = req.userId;
        const { cardId } = req.params;

        const card = await Card.findOne({ _id: cardId, userId });
        
        if (!card) {
            return res.status(404).json({
                success: false,
                message: 'Card not found'
            });
        }

        if (card.status === 'TERMINATED') {
            return res.status(400).json({
                success: false,
                message: 'Card already terminated'
            });
        }

        // Terminate card
        card.status = 'TERMINATED';
        await card.save();

        // Call Marqeta API to terminate card
        if (MARQETA_APP_TOKEN && MARQETA_ADMIN_TOKEN) {
            try {
                await marqetaApi.put(`/cards/${card.marqetaCardToken}/transitions`, {
                    card_token: card.marqetaCardToken,
                    channel: 'API',
                    state: 'TERMINATED',
                    reason_code: '03' // Card terminated
                });
            } catch (marqetaError) {
                console.log('Marqeta API error:', marqetaError.message);
            }
        }

        res.status(200).json({
            success: true,
            message: 'Card terminated successfully'
        });

    } catch (error) {
        console.error('Error terminating card:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to terminate card',
            error: error.message
        });
    }
};

// Fund card (add money)
const fundCard = async (req, res) => {
    try {
        const userId = req.userId;
        const { cardId } = req.params;
        const { amount } = req.body;

        if (!amount || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid funding amount'
            });
        }

        const card = await Card.findOne({ _id: cardId, userId });
        
        if (!card) {
            return res.status(404).json({
                success: false,
                message: 'Card not found'
            });
        }

        if (card.status !== 'ACTIVE') {
            return res.status(400).json({
                success: false,
                message: 'Can only fund active cards'
            });
        }

        // Update card balance
        card.balance += amount;
        await card.save();

        // Call Marqeta API to fund card
        if (MARQETA_APP_TOKEN && MARQETA_ADMIN_TOKEN) {
            try {
                await marqetaApi.post('/gpaorders', {
                    user_token: card.marqetaUserToken,
                    amount: amount,
                    currency_code: 'USD',
                    funding_source_token: 'program_funding'
                });
            } catch (marqetaError) {
                console.log('Marqeta API error:', marqetaError.message);
            }
        }

        res.status(200).json({
            success: true,
            message: 'Card funded successfully',
            data: {
                newBalance: card.balance
            }
        });

    } catch (error) {
        console.error('Error funding card:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fund card',
            error: error.message
        });
    }
};

// Get card transactions
const getCardTransactions = async (req, res) => {
    try {
        const userId = req.userId;
        const { cardId } = req.params;

        const card = await Card.findOne({ _id: cardId, userId });
        
        if (!card) {
            return res.status(404).json({
                success: false,
                message: 'Card not found'
            });
        }

        // In production, fetch from Marqeta
        // For now, return stored transactions
        const transactions = card.transactions || [];

        res.status(200).json({
            success: true,
            data: transactions
        });

    } catch (error) {
        console.error('Error fetching transactions:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch transactions',
            error: error.message
        });
    }
};

// Update card settings
const updateCardSettings = async (req, res) => {
    try {
        const userId = req.userId;
        const { cardId } = req.params;
        const { nickname, color, spendLimit, dailySpendLimit, monthlySpendLimit } = req.body;

        const card = await Card.findOne({ _id: cardId, userId });
        
        if (!card) {
            return res.status(404).json({
                success: false,
                message: 'Card not found'
            });
        }

        // Update metadata
        if (nickname) card.metadata.nickname = nickname;
        if (color) card.metadata.color = color;
        
        // Update limits
        if (spendLimit) card.spendLimit = spendLimit;
        if (dailySpendLimit) card.dailySpendLimit = dailySpendLimit;
        if (monthlySpendLimit) card.monthlySpendLimit = monthlySpendLimit;

        await card.save();

        res.status(200).json({
            success: true,
            message: 'Card settings updated successfully',
            data: card.toSafeObject()
        });

    } catch (error) {
        console.error('Error updating card settings:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update card settings',
            error: error.message
        });
    }
};

module.exports = {
    createCard,
    getCards,
    getCard,
    toggleCardFreeze,
    terminateCard,
    fundCard,
    getCardTransactions,
    updateCardSettings
};