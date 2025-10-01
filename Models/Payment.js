const mongoose = require('mongoose');

const PaymentSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    chargeId: {
        type: String,
        required: true,
        unique: true
    },
    chargeCode: {
        type: String,
        required: true
    },
    amount: {
        type: Number,
        required: true
    },
    currency: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'created', 'confirmed', 'failed', 'delayed', 'resolved', 'cancelled'],
        default: 'pending'
    },
    paymentMethod: {
        type: String,
        default: 'crypto'
    },
    cryptoCurrency: {
        type: String  // BTC, ETH, USDC, etc.
    },
    cryptoAmount: {
        type: String
    },
    transactionHash: {
        type: String
    },
    hostedUrl: {
        type: String
    },
    expiresAt: {
        type: Date
    },
    confirmedAt: {
        type: Date
    },
    failedAt: {
        type: Date
    },
    resolvedAt: {
        type: Date
    },
    webhookProcessedAt: {
        type: Date
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed
    },
    webhookEvents: [{
        eventType: String,
        receivedAt: Date,
        data: mongoose.Schema.Types.Mixed
    }]
}, {
    timestamps: true
});

// Indexes for efficient querying
PaymentSchema.index({ userId: 1, status: 1 });
PaymentSchema.index({ createdAt: -1 });

const Payment = mongoose.model('Payment', PaymentSchema);

module.exports = Payment;