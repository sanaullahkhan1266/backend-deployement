const router = require('express').Router();
const axios = require('axios');

// Get crypto prices from Binance
router.get('/crypto', async (req, res) => {
    try {
        const { symbol } = req.query;
        
        if (!symbol) {
            return res.status(400).json({
                success: false,
                message: 'Symbol parameter is required'
            });
        }

        // Fetch price from Binance API
        const response = await axios.get(`https://api.binance.com/api/v3/ticker/price`, {
            params: { symbol }
        });

        res.json({
            success: true,
            data: response.data
        });
    } catch (error) {
        console.error('Error fetching price:', error.message);
        
        // Return a default price if Binance is unavailable
        if (error.response && error.response.status === 400) {
            res.status(400).json({
                success: false,
                message: 'Invalid trading pair symbol'
            });
        } else {
            res.status(500).json({
                success: false,
                message: 'Failed to fetch price data',
                error: error.message
            });
        }
    }
});

// Get multiple crypto prices at once
router.post('/crypto/batch', async (req, res) => {
    try {
        const { symbols } = req.body;
        
        if (!symbols || !Array.isArray(symbols)) {
            return res.status(400).json({
                success: false,
                message: 'Symbols array is required'
            });
        }

        const promises = symbols.map(symbol => 
            axios.get(`https://api.binance.com/api/v3/ticker/price`, {
                params: { symbol }
            }).catch(err => ({
                symbol,
                error: err.message
            }))
        );

        const results = await Promise.all(promises);
        
        const prices = {};
        results.forEach((result, index) => {
            if (result.data) {
                prices[symbols[index]] = result.data.price;
            } else {
                prices[symbols[index]] = null;
            }
        });

        res.json({
            success: true,
            data: prices
        });
    } catch (error) {
        console.error('Error fetching batch prices:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch price data',
            error: error.message
        });
    }
});

module.exports = router;