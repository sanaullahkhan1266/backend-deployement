const mongoose = require('mongoose');
const crypto = require('crypto');
const Schema = mongoose.Schema;

// Encryption configuration
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32);
const ALGORITHM = 'aes-256-gcm';

// Encryption functions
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
        console.error('Decryption error:', error);
        return null;
    }
};

const UserSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    password: {
        type: String,
        required: true
    },
    // 2FA fields
    twoFactorEnabled: {
        type: Boolean,
        default: false
    },
    twoFactorSecret: {
        type: String,
        select: false
    },
    twoFactorTempSecret: {
        type: String,
        select: false
    },
    twoFactorBackupCodes: [{
        type: String,
        select: false
    }],
    bnbAddr: {
        type: String,
        required: true,
    },
    bnbKey: {
        type: mongoose.Schema.Types.Mixed, // Store encrypted object
        required: true,
        select: false
    },
    ethAddr: {
        type: String,
        required: true,
    },
    ethKey: {
        type: mongoose.Schema.Types.Mixed, // Store encrypted object
        required: true,
        select: false
    },
    arbAddr: {
        type: String,
        required: true,
    },
    arbKey: {
        type: mongoose.Schema.Types.Mixed, // Store encrypted object
        required: true,
        select: false
    },
    polyAddr: {
        type: String,
        required: true,
    },
    polyKey: {
        type: mongoose.Schema.Types.Mixed, // Store encrypted object
        required: true,
        select: false
    },
    tronAddr: {
        type: String,
        required: true,
    },
    tronKey: {
        type: mongoose.Schema.Types.Mixed, // Store encrypted object
        required: true,
        select: false
    },
    btcAddr: {
        type: String,
        required: true,
    },
    btcKey: {
        type: mongoose.Schema.Types.Mixed, // Store encrypted object
        required: true,
        select: false
    }
});

// Blockchain Addresses as follows
// BNB => USDT, USDC, ETH //bsc testnet
// ETH => USDT, USDC, ETH //sepolia ethscan
// ARBITRUM => USDT, USDC //sepolia arbiscan
// POLY => USDC //amoy

// TRON => USDT
// BTC => BTC

//Currency Wise Chains
// USDT => BNB, ETH, ARBI, TRON
// USDC => BNB, ETH, ARBI, POLY
// ETH => BNB, ETH
// BTC => BTC

// Pre-save middleware to encrypt private keys
UserSchema.pre('save', function(next) {
    if (this.isModified('bnbKey') && typeof this.bnbKey === 'string') {
        this.bnbKey = encrypt(this.bnbKey);
    }
    if (this.isModified('ethKey') && typeof this.ethKey === 'string') {
        this.ethKey = encrypt(this.ethKey);
    }
    if (this.isModified('arbKey') && typeof this.arbKey === 'string') {
        this.arbKey = encrypt(this.arbKey);
    }
    if (this.isModified('polyKey') && typeof this.polyKey === 'string') {
        this.polyKey = encrypt(this.polyKey);
    }
    if (this.isModified('tronKey') && typeof this.tronKey === 'string') {
        this.tronKey = encrypt(this.tronKey);
    }
    if (this.isModified('btcKey') && typeof this.btcKey === 'string') {
        this.btcKey = encrypt(this.btcKey);
    }
    next();
});

// Instance methods to decrypt keys when needed
UserSchema.methods.getDecryptedKey = function(keyType) {
    const encryptedKey = this[`${keyType}Key`];
    return decrypt(encryptedKey);
};

UserSchema.methods.setEncryptedKey = function(keyType, plainKey) {
    this[`${keyType}Key`] = encrypt(plainKey);
};

// Static methods for encryption/decryption utilities
UserSchema.statics.encryptData = encrypt;
UserSchema.statics.decryptData = decrypt;

//DB Name = users
const UserModel = mongoose.model('users', UserSchema);
module.exports = UserModel;
