const express = require('express');
const app = express();
const bodyParser = require('body-parser');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { cacheMiddleware } = require('./Middlewares/Cache');
const AuthRouter = require('./Routes/AuthRouter');
const TxRouter = require('./Routes/TxRouter');
const PaymentRouter = require('./Routes/PaymentRouter');
const CardRouter = require('./Routes/CardRouter');
const PriceRouter = require('./Routes/PriceRouter');
const TwoFactorRouter = require('./Routes/TwoFactorRouter');

require('dotenv').config();
require('./Models/db');
const PORT = process.env.PORT || 8080;

// Security middleware
app.use(helmet());

// Configure CORS properly (supports multiple origins via env)
const rawOrigins = process.env.FRONTEND_ORIGINS || process.env.FRONTEND_URL || '';
const envOrigins = rawOrigins.split(',').map(o => o.trim()).filter(Boolean);
const defaultOrigins = [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
    'http://staging.enpaying.com',
    'https://staging.enpaying.com',
    'ftp://staging.enpaying.com',
];
const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

const corsOptions = {
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or Postman)
        if (!origin) return callback(null, true);

        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    optionsSuccessStatus: 200
};


// Rate limiting configurations
const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Limit each IP to 5 requests per windowMs
    message: 'Too many authentication attempts, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
});

const paymentLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 20, // Limit each IP to 20 payment requests per hour
    message: 'Too many payment requests, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
});

app.get('/', (req, res) => {
    res.json({ status: 'ok', service: 'enpaying-backend', ping: '/ping' });
})

app.get('/ping', (req, res) => {
    res.send('Got the Ping'); // Fresh deployment
})

app.use(bodyParser.json());
app.use(cors(corsOptions));

// Apply general rate limiting to all routes
app.use(generalLimiter);

// Apply specific rate limiting to sensitive routes
// Temporarily disabled for demo - re-enable in production
// app.use('/auth/login', authLimiter);
// app.use('/auth/signup', authLimiter);
app.use('/payment', paymentLimiter);

// API Routes
app.use('/auth', AuthRouter);
app.use('/tx', cacheMiddleware(300), TxRouter); // Cache for 5 minutes
app.use('/payment', PaymentRouter);
app.use('/card', CardRouter);
app.use('/price', cacheMiddleware(60), PriceRouter); // Cache for 1 minute
app.use('/2fa', TwoFactorRouter);

// Global error handler
app.use((err, req, res, next) => {
    console.error('Global error handler:', err);
    
    // CORS error
    if (err.message === 'Not allowed by CORS') {
        return res.status(403).json({
            success: false,
            message: 'CORS policy violation',
            error: 'Origin not allowed'
        });
    }
    
    // Rate limit error
    if (err.status === 429) {
        return res.status(429).json({
            success: false,
            message: err.message,
            retryAfter: err.retryAfter
        });
    }
    
    // Default error
    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
});

app.listen(PORT, () => {
    console.log(`Server is running on ${PORT}`)
})