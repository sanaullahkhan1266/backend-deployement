const mongoose = require('mongoose');
const crypto = require('crypto');

// Encryption configuration
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32);
const ALGORITHM = 'aes-256-gcm';

// Encryption functions for card data
const encrypt = (text) => {
    if (!text) return null;
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipher(ALGORITHM, ENCRYPTION_KEY);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();
    return {
        encrypted,
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex')
    };
};

const decrypt = (encryptedData) => {
    if (!encryptedData || !encryptedData.encrypted) return null;
    try {
        const decipher = crypto.createDecipher(ALGORITHM, ENCRYPTION_KEY);
        let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch (error) {
        console.error('Card decryption error:', error);
        return null;
    }
};

const CardSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    marqetaCardToken: {
        type: String,
        required: true,
        unique: true
    },
    marqetaUserToken: {
        type: String,
        required: true
    },
    cardNumber: {
        type: mongoose.Schema.Types.Mixed, // Store encrypted object
        required: true,
        select: false // Don't return by default for security
    },
    cardNumberMasked: {
        type: String,
        required: true
    },
    cardholderName: {
        type: String,
        required: true
    },
    expiryMonth: {
        type: String,
        required: true
    },
    expiryYear: {
        type: String,
        required: true
    },
    cvv: {
        type: mongoose.Schema.Types.Mixed, // Store encrypted object
        required: true,
        select: false // Don't return by default for security
    },
    cardType: {
        type: String,
        enum: ['VIRTUAL', 'PHYSICAL'],
        default: 'VIRTUAL'
    },
    brand: {
        type: String,
        enum: ['VISA', 'MASTERCARD'],
        default: 'VISA'
    },
    status: {
        type: String,
        enum: ['ACTIVE', 'SUSPENDED', 'TERMINATED', 'FROZEN'],
        default: 'ACTIVE'
    },
    balance: {
        type: Number,
        default: 0
    },
    spendLimit: {
        type: Number,
        default: 1000
    },
    dailySpendLimit: {
        type: Number,
        default: 500
    },
    monthlySpendLimit: {
        type: Number,
        default: 5000
    },
    totalSpent: {
        type: Number,
        default: 0
    },
    currency: {
        type: String,
        default: 'USD'
    },
    billingAddress: {
        line1: String,
        line2: String,
        city: String,
        state: String,
        postalCode: String,
        country: { type: String, default: 'US' }
    },
    metadata: {
        nickname: String,
        color: String,
        category: String,
        notes: String
    },
    transactions: [{
        transactionId: String,
        amount: Number,
        currency: String,
        merchantName: String,
        merchantCategory: String,
        status: String,
        timestamp: Date
    }],
    frozenAt: Date,
    lastUsedAt: Date,
    expiresAt: Date
}, {
    timestamps: true
});

// Indexes for efficient querying
CardSchema.index({ userId: 1, status: 1 });
CardSchema.index({ createdAt: -1 });

// Virtual for card display (last 4 digits)
CardSchema.virtual('last4').get(function() {
    return this.cardNumberMasked ? this.cardNumberMasked.slice(-4) : '';
});

// Pre-save middleware to encrypt sensitive card data
CardSchema.pre('save', function(next) {
    if (this.isModified('cardNumber') && typeof this.cardNumber === 'string') {
        this.cardNumber = encrypt(this.cardNumber);
    }
    if (this.isModified('cvv') && typeof this.cvv === 'string') {
        this.cvv = encrypt(this.cvv);
    }
    next();
});

// Instance methods to decrypt sensitive data when needed
CardSchema.methods.getDecryptedCardNumber = function() {
    return decrypt(this.cardNumber);
};

CardSchema.methods.getDecryptedCVV = function() {
    return decrypt(this.cvv);
};

// Method to get safe card object with decrypted data (for authorized access)
CardSchema.methods.toSafeObjectWithDecryption = function(includeCardNumber = false, includeCVV = false) {
    const obj = this.toObject();
    if (includeCardNumber && this.cardNumber) {
        obj.cardNumber = decrypt(this.cardNumber);
    } else {
        delete obj.cardNumber;
    }
    if (includeCVV && this.cvv) {
        obj.cvv = decrypt(this.cvv);
    } else {
        delete obj.cvv;
    }
    delete obj.__v;
    return obj;
};

// Method to mask sensitive data
CardSchema.methods.toSafeObject = function() {
    const obj = this.toObject();
    delete obj.cardNumber;
    delete obj.cvv;
    delete obj.__v;
    return obj;
};

// Static methods for encryption/decryption utilities
CardSchema.statics.encryptData = encrypt;
CardSchema.statics.decryptData = decrypt;

const Card = mongoose.model('Card', CardSchema);

module.exports = Card;