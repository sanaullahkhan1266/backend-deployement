const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const User = require('../Models/User');

// Enable 2FA for user
const enable2FA = async (req, res) => {
    try {
        const userId = req.userId;
        const user = await User.findById(userId);
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Generate secret for user
        const secret = speakeasy.generateSecret({
            name: `EnPaying (${user.email})`,
            issuer: 'EnPaying',
            length: 32
        });

        // Save temporary secret (not enabled yet)
        user.twoFactorTempSecret = secret.base32;
        await user.save();

        // Generate QR code
        const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

        res.status(200).json({
            success: true,
            message: '2FA setup initiated',
            data: {
                secret: secret.base32,
                qrCode: qrCodeUrl,
                manualEntryKey: secret.base32
            }
        });
    } catch (error) {
        console.error('Error enabling 2FA:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to enable 2FA',
            error: error.message
        });
    }
};

// Verify and confirm 2FA setup
const verify2FASetup = async (req, res) => {
    try {
        const userId = req.userId;
        const { token } = req.body;

        if (!token) {
            return res.status(400).json({
                success: false,
                message: 'Verification token required'
            });
        }

        const user = await User.findById(userId);
        
        if (!user || !user.twoFactorTempSecret) {
            return res.status(400).json({
                success: false,
                message: '2FA setup not initiated'
            });
        }

        // Verify the token
        const verified = speakeasy.totp.verify({
            secret: user.twoFactorTempSecret,
            encoding: 'base32',
            token: token,
            window: 2
        });

        if (!verified) {
            return res.status(400).json({
                success: false,
                message: 'Invalid verification code'
            });
        }

        // Enable 2FA for user
        user.twoFactorSecret = user.twoFactorTempSecret;
        user.twoFactorEnabled = true;
        user.twoFactorTempSecret = undefined;
        
        // Generate backup codes
        const backupCodes = [];
        for (let i = 0; i < 10; i++) {
            backupCodes.push(
                Math.random().toString(36).substring(2, 15).toUpperCase()
            );
        }
        user.twoFactorBackupCodes = backupCodes;
        
        await user.save();

        res.status(200).json({
            success: true,
            message: '2FA enabled successfully',
            data: {
                backupCodes: backupCodes
            }
        });
    } catch (error) {
        console.error('Error verifying 2FA setup:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to verify 2FA setup',
            error: error.message
        });
    }
};

// Disable 2FA
const disable2FA = async (req, res) => {
    try {
        const userId = req.userId;
        const { password, token } = req.body;

        const user = await User.findById(userId).select('+password +twoFactorSecret');
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Verify password
        const bcrypt = require('bcrypt');
        const isPasswordValid = await bcrypt.compare(password, user.password);
        
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid password'
            });
        }

        // If 2FA is enabled, verify the token
        if (user.twoFactorEnabled && user.twoFactorSecret) {
            const verified = speakeasy.totp.verify({
                secret: user.twoFactorSecret,
                encoding: 'base32',
                token: token,
                window: 2
            });

            if (!verified) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid 2FA code'
                });
            }
        }

        // Disable 2FA
        user.twoFactorEnabled = false;
        user.twoFactorSecret = undefined;
        user.twoFactorTempSecret = undefined;
        user.twoFactorBackupCodes = [];
        await user.save();

        res.status(200).json({
            success: true,
            message: '2FA disabled successfully'
        });
    } catch (error) {
        console.error('Error disabling 2FA:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to disable 2FA',
            error: error.message
        });
    }
};

// Verify 2FA token during login
const verify2FAToken = async (req, res) => {
    try {
        const { email, token } = req.body;

        if (!email || !token) {
            return res.status(400).json({
                success: false,
                message: 'Email and token required'
            });
        }

        const user = await User.findOne({ email }).select('+twoFactorSecret +twoFactorBackupCodes');
        
        if (!user || !user.twoFactorEnabled) {
            return res.status(400).json({
                success: false,
                message: '2FA not enabled for this user'
            });
        }

        // Check if it's a backup code
        const backupCodeIndex = user.twoFactorBackupCodes.indexOf(token.toUpperCase());
        let verified = false;

        if (backupCodeIndex !== -1) {
            // Remove used backup code
            user.twoFactorBackupCodes.splice(backupCodeIndex, 1);
            await user.save();
            verified = true;
        } else {
            // Verify TOTP token
            verified = speakeasy.totp.verify({
                secret: user.twoFactorSecret,
                encoding: 'base32',
                token: token,
                window: 2
            });
        }

        if (!verified) {
            return res.status(400).json({
                success: false,
                message: 'Invalid 2FA code'
            });
        }

        // Generate JWT token for authenticated session
        const jwt = require('jsonwebtoken');
        const jwtToken = jwt.sign(
            { email: user.email, _id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.status(200).json({
            success: true,
            message: '2FA verification successful',
            jwtToken: jwtToken,
            twoFactorVerified: true
        });
    } catch (error) {
        console.error('Error verifying 2FA token:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to verify 2FA token',
            error: error.message
        });
    }
};

// Get 2FA status
const get2FAStatus = async (req, res) => {
    try {
        const userId = req.userId;
        const user = await User.findById(userId);
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.status(200).json({
            success: true,
            data: {
                twoFactorEnabled: user.twoFactorEnabled || false,
                backupCodesRemaining: user.twoFactorBackupCodes ? user.twoFactorBackupCodes.length : 0
            }
        });
    } catch (error) {
        console.error('Error getting 2FA status:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get 2FA status',
            error: error.message
        });
    }
};

// Generate new backup codes
const generateBackupCodes = async (req, res) => {
    try {
        const userId = req.userId;
        const { password } = req.body;

        const user = await User.findById(userId).select('+password');
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        if (!user.twoFactorEnabled) {
            return res.status(400).json({
                success: false,
                message: '2FA not enabled'
            });
        }

        // Verify password
        const bcrypt = require('bcrypt');
        const isPasswordValid = await bcrypt.compare(password, user.password);
        
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid password'
            });
        }

        // Generate new backup codes
        const backupCodes = [];
        for (let i = 0; i < 10; i++) {
            backupCodes.push(
                Math.random().toString(36).substring(2, 15).toUpperCase()
            );
        }
        
        user.twoFactorBackupCodes = backupCodes;
        await user.save();

        res.status(200).json({
            success: true,
            message: 'New backup codes generated',
            data: {
                backupCodes: backupCodes
            }
        });
    } catch (error) {
        console.error('Error generating backup codes:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate backup codes',
            error: error.message
        });
    }
};

module.exports = {
    enable2FA,
    verify2FASetup,
    disable2FA,
    verify2FAToken,
    get2FAStatus,
    generateBackupCodes
};