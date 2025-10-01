const axios = require('axios');
const crypto = require('crypto');
const Payment = require('../Models/Payment');
const User = require('../Models/User');
const Card = require('../Models/Card');

// Coinbase Commerce Configuration
const COINBASE_COMMERCE_API_KEY = process.env.COINBASE_COMMERCE_API_KEY;
const COINBASE_WEBHOOK_SECRET = process.env.COINBASE_WEBHOOK_SECRET;
const COINBASE_API_URL = 'https://api.commerce.coinbase.com';
// Create a payment charge for crypto payments
const createCharge = async (req, res) => {
    try {
        const { amount, currency, name, description, email, redirect_url, cancel_url } = req.body;
        
        // Validate required fields
        if (!amount || !currency || !name || !description) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: amount, currency, name, description'
            });
        }

        // Create charge payload
        const chargeData = {
            name: name,
            description: description,
            pricing_type: 'fixed_price',
            local_price: {
                amount: amount.toString(),
                currency: currency.toUpperCase()
            },
            metadata: {
                customer_email: email || '',
                user_id: req.userId || ''
            },
            redirect_url: redirect_url || `${process.env.FRONTEND_URL}/dashboard`,
            cancel_url: cancel_url || `${process.env.FRONTEND_URL}/dashboard`
        };

        // Make request to Coinbase Commerce
        const response = await axios.post(
            `${COINBASE_API_URL}/charges`,
            chargeData,
            {
                headers: {
                    'X-CC-Api-Key': COINBASE_API_KEY,
                    'X-CC-Version': '2018-03-22',
                    'Content-Type': 'application/json'
                }
            }
        );

        // Save payment to database
        const payment = new Payment({
            userId: req.userId,
            chargeId: response.data.data.id,
            chargeCode: response.data.data.code,
            amount: parseFloat(amount),
            currency: currency.toUpperCase(),
            status: 'pending',
            hostedUrl: response.data.data.hosted_url,
            expiresAt: new Date(response.data.data.expires_at),
            metadata: {
                name: name,
                description: description,
                email: email
            }
        });

        await payment.save();

        res.status(200).json({
            success: true,
            message: 'Payment charge created successfully',
            data: {
                id: response.data.data.id,
                code: response.data.data.code,
                hosted_url: response.data.data.hosted_url,
                expires_at: response.data.data.expires_at,
                pricing: response.data.data.pricing
            }
        });

    } catch (error) {
        console.error('Error creating charge:', error.response?.data || error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to create payment charge',
            error: error.response?.data?.error?.message || error.message
        });
    }
};

// Get charge details
const getCharge = async (req, res) => {
    try {
        const { chargeId } = req.params;

        if (!chargeId) {
            return res.status(400).json({
                success: false,
                message: 'Charge ID is required'
            });
        }

        const response = await axios.get(
            `${COINBASE_API_URL}/charges/${chargeId}`,
            {
                headers: {
                    'X-CC-Api-Key': COINBASE_API_KEY,
                    'X-CC-Version': '2018-03-22'
                }
            }
        );

        res.status(200).json({
            success: true,
            data: response.data.data
        });

    } catch (error) {
        console.error('Error fetching charge:', error.response?.data || error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch charge details',
            error: error.response?.data?.error?.message || error.message
        });
    }
};

// List all charges
const listCharges = async (req, res) => {
    try {
        const response = await axios.get(
            `${COINBASE_API_URL}/charges`,
            {
                headers: {
                    'X-CC-Api-Key': COINBASE_API_KEY,
                    'X-CC-Version': '2018-03-22'
                }
            }
        );

        res.status(200).json({
            success: true,
            data: response.data.data
        });

    } catch (error) {
        console.error('Error listing charges:', error.response?.data || error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to list charges',
            error: error.response?.data?.error?.message || error.message
        });
    }
};

// Cancel a charge
const cancelCharge = async (req, res) => {
    try {
        const { chargeId } = req.params;

        if (!chargeId) {
            return res.status(400).json({
                success: false,
                message: 'Charge ID is required'
            });
        }

        const response = await axios.post(
            `${COINBASE_API_URL}/charges/${chargeId}/cancel`,
            {},
            {
                headers: {
                    'X-CC-Api-Key': COINBASE_API_KEY,
                    'X-CC-Version': '2018-03-22'
                }
            }
        );

        res.status(200).json({
            success: true,
            message: 'Charge cancelled successfully',
            data: response.data.data
        });

    } catch (error) {
        console.error('Error cancelling charge:', error.response?.data || error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to cancel charge',
            error: error.response?.data?.error?.message || error.message
        });
    }
};

// Webhook handler for payment events
const handleWebhook = async (req, res) => {
    try {
        const rawBody = JSON.stringify(req.body);
        const signature = req.headers['x-cc-webhook-signature'];
        
        // Verify webhook signature
        const computedSignature = crypto
            .createHmac('sha256', COINBASE_WEBHOOK_SECRET)
            .update(rawBody, 'utf8')
            .digest('hex');

        if (signature !== computedSignature) {
            return res.status(401).json({
                success: false,
                message: 'Invalid webhook signature'
            });
        }

        const event = req.body;
        
        // Handle different event types
        const eventData = event.event.data;
        const chargeId = eventData.id;
        
        switch(event.event.type) {
            case 'charge:created':
                console.log('Charge created:', chargeId);
                await Payment.findOneAndUpdate(
                    { chargeId },
                    { status: 'created', webhookProcessedAt: new Date() },
                    { upsert: false }
                );
                break;
                
            case 'charge:confirmed':
                console.log('Payment confirmed:', chargeId);
                const confirmedPayment = await Payment.findOneAndUpdate(
                    { chargeId },
                    { 
                        status: 'confirmed',
                        confirmedAt: new Date(),
                        webhookProcessedAt: new Date(),
                        transactionHash: eventData.timeline?.[eventData.timeline.length - 1]?.context?.transaction?.hash
                    },
                    { new: true }
                );
                
                if (confirmedPayment) {
                    // Credit user's account or process the confirmed payment
                    const user = await User.findById(confirmedPayment.userId);
                    if (user) {
                        // Add logic to credit user's balance or handle confirmed payment
                        console.log(`Payment confirmed for user ${user.email}: $${confirmedPayment.amount}`);
                    }
                }
                break;
                
            case 'charge:failed':
                console.log('Payment failed:', chargeId);
                await Payment.findOneAndUpdate(
                    { chargeId },
                    { 
                        status: 'failed',
                        failedAt: new Date(),
                        webhookProcessedAt: new Date()
                    },
                    { upsert: false }
                );
                break;
                
            case 'charge:delayed':
                console.log('Payment delayed:', chargeId);
                await Payment.findOneAndUpdate(
                    { chargeId },
                    { 
                        status: 'delayed',
                        webhookProcessedAt: new Date()
                    },
                    { upsert: false }
                );
                break;
                
            case 'charge:pending':
                console.log('Payment pending:', chargeId);
                await Payment.findOneAndUpdate(
                    { chargeId },
                    { 
                        status: 'pending',
                        webhookProcessedAt: new Date()
                    },
                    { upsert: false }
                );
                break;
                
            case 'charge:resolved':
                console.log('Payment resolved:', chargeId);
                await Payment.findOneAndUpdate(
                    { chargeId },
                    { 
                        status: 'resolved',
                        resolvedAt: new Date(),
                        webhookProcessedAt: new Date()
                    },
                    { upsert: false }
                );
                break;
                
            default:
                console.log('Unhandled event type:', event.event.type);
        }

        res.status(200).json({ success: true });

    } catch (error) {
        console.error('Webhook error:', error);
        res.status(500).json({
            success: false,
            message: 'Webhook processing failed'
        });
    }
};

// Create a checkout session
const createCheckout = async (req, res) => {
    try {
        const { name, description, pricing_type = 'fixed_price', local_price } = req.body;
        
        const checkoutData = {
            name,
            description,
            pricing_type,
            requested_info: ['email', 'name']
        };

        if (pricing_type === 'fixed_price' && local_price) {
            checkoutData.local_price = local_price;
        }

        const response = await axios.post(
            `${COINBASE_API_URL}/checkouts`,
            checkoutData,
            {
                headers: {
                    'X-CC-Api-Key': COINBASE_API_KEY,
                    'X-CC-Version': '2018-03-22',
                    'Content-Type': 'application/json'
                }
            }
        );

        res.status(200).json({
            success: true,
            message: 'Checkout created successfully',
            data: {
                id: response.data.data.id,
                resource: response.data.data.resource,
                name: response.data.data.name,
                description: response.data.data.description,
                logo_url: response.data.data.logo_url,
                requested_info: response.data.data.requested_info
            }
        });

    } catch (error) {
        console.error('Error creating checkout:', error.response?.data || error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to create checkout',
            error: error.response?.data?.error?.message || error.message
        });
    }
};

module.exports = {
    createCharge,
    getCharge,
    listCharges,
    cancelCharge,
    handleWebhook,
    createCheckout
};