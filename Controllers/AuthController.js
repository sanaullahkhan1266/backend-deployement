const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const UserModel = require("../Models/User");
const { ethers } = require("ethers");
const { TronWeb } = require('tronweb');
// const { ECPair } = require('bitcoinjs-lib');

const signup = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        const user = await UserModel.findOne({ email });
        if (user) {
            return res.status(409)
                .json({ message: 'User already exists!', success: false });
        }

        let evmAcc = ethers.Wallet.createRandom();

        //Create Addresses
        const bnbAddr = evmAcc.address;
        const ethAddr = evmAcc.address;
        const arbAddr = evmAcc.address;
        const polyAddr = evmAcc.address;
        const bnbKey = evmAcc.privateKey;
        const ethKey = evmAcc.privateKey;
        const arbKey = evmAcc.privateKey;
        const polyKey = evmAcc.privateKey;
        evmAcc = null;

        let tronAcc = await TronWeb.createAccount();
        var tronAddr = tronAcc.address.base58;
        var tronKey = tronAcc.privateKey;
        tronAcc = null;

        // const btcKeyPair = await ECPair.makeRandom();
        // const privateKeyWIF = btcKeyPair.toWIF(); // WIF format for use in wallets
        // const privateKeyHex = btcKeyPair.privateKey.toString('hex'); // Hexadecimal representation
        // console.log('Private Key:', btcKeyPair.privateKey);
        // console.log('Private Key (WIF):', privateKeyWIF);
        // console.log('Private Key (Hex):', privateKeyHex);

        // const publicKey = btcKeyPair.publicKey;
        // const address = bitcoin.address.fromOutputScript(btcKeyPair.publicKey, { network: 'mainnet' }); // Use appropriate network
        // console.log('Public Key:', publicKey.toString('hex'));
        // console.log('Bitcoin Address:', address);

        // var btcAddr = address;
        // var btcKey = btcKeyPair.privateKey;

        var btcAddr = 'btcAddr';
        var btcKey = 'btcKey';

        //Prepare Model
        const userModel = new UserModel({
            name, email, password, bnbAddr, bnbKey, ethAddr, ethKey, arbAddr,
            arbKey, polyAddr, polyKey, tronAddr, tronKey, btcAddr, btcKey
        });

        userModel.password = await bcrypt.hash(password, 10);
        await userModel.save();
        res.status(201)
            .json({
                message: "Signed up successfully!",
                success: true
            })
    } catch (err) {
        res.status(500)
            .json({
                message: "Internal server error",
                success: false
            })
    }
}

const login = async (req, res) => {
    try {
        console.log('Login attempt for:', req.body.email);
        const { email, password } = req.body;
        const user = await UserModel.findOne({ email });
        const errorMsg = 'Authentication failed! Invalid Email or Password';
        if (!user) {
            console.log('User not found:', email);
            return res.status(403)
                .json({ message: errorMsg, success: false });
        }
        const isPassEqual = await bcrypt.compare(password, user.password);
        if (!isPassEqual) {
            console.log('Password mismatch for:', email);
            return res.status(403)
                .json({ message: errorMsg, success: false });
        }
        // Check if 2FA is enabled
        if (user.twoFactorEnabled) {
            // Don't send JWT token yet, require 2FA verification
            return res.status(200).json({
                message: "2FA verification required",
                success: true,
                requiresTwoFactor: true,
                email: email
            });
        }

        const jwtToken = jwt.sign(
            { email: user.email, _id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        )

        res.status(200)
            .json({
                message: "Logged in successfully!",
                success: true,
                jwtToken,
                email,
                name: user.name,
                bnbAddr: user.bnbAddr,
                ethAddr: user.ethAddr,
                arbAddr: user.arbAddr,
                polyAddr: user.polyAddr,
                bnbKey: user.bnbKey,
                ethKey: user.ethKey,
                arbKey: user.arbKey,
                polyKey: user.polyKey,
                tronAddr: user.tronAddr,
                tronKey: user.tronKey,
                btcAddr: user.btcAddr,
                btcKey: user.btcKey
            })
    } catch (err) {
        console.error('Login error:', err);
        res.status(500)
            .json({
                message: "Internal server error",
                success: false,
                error: err.message
            })
    }
}

module.exports = {
    signup,
    login
}