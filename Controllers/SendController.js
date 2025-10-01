const { ethers } = require('ethers');

const RPC_BY_NET = {
    ETH: 'https://sepolia.infura.io/v3/d1379e62a3fe4100b3fd6b13a3549432',
    BNB: 'https://bsc-testnet.infura.io/v3/d1379e62a3fe4100b3fd6b13a3549432',
    ARB: 'https://arbitrum-sepolia.infura.io/v3/d1379e62a3fe4100b3fd6b13a3549432',
    POLY: 'https://polygon-amoy.infura.io/v3/d1379e62a3fe4100b3fd6b13a3549432'
};

// Token contract addresses for each network and currency
const TOKEN_CONTRACTS = {
    ETH: {
        USDC: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
        USDT: '0x7169D38820dfd117C3FA1f22a697dBA58d90BA06', // USDT on Sepolia
        // ETH is native, no contract needed
    },
    ARB: {
        USDC: '0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d',
        USDT: '0xb25c4b4a3293d8983d1dc649c4c4e22f9fb1e4b9', // USDT on Arbitrum Sepolia
    },
    BNB: {
        USDC: '0x64544969ed7EBf5f083679233325356EbE738930', // USDC on BSC Testnet
        USDT: '0x337610d27c682E347C9cD60BD4b3b107C9d34dDd', // USDT on BSC Testnet
    },
    POLY: {
        USDC: '0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582', // USDC on Polygon Amoy
        USDT: '0xeef2C4D7aF7e4df0ED4E5DAB8a13eE8d75B12F4c', // USDT on Polygon Amoy
    }
};

// Decimals for each token
const TOKEN_DECIMALS = {
    USDC: 6,
    USDT: 6,
    ETH: 18
};

const MIN_ABI = [
    { "constant": true, "inputs": [{ "name": "_owner", "type": "address" }], "name": "balanceOf", "outputs": [{ "name": "balance", "type": "uint256" }], "type": "function" },
    { "constant": true, "inputs": [], "name": "decimals", "outputs": [{ "name": "", "type": "uint8" }], "type": "function" },
    { "inputs": [{ "internalType": "address", "name": "to", "type": "address" }, { "internalType": "uint256", "name": "value", "type": "uint256" }], "name": "transfer", "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }], "stateMutability": "nonpayable", "type": "function" }
];

// POST /tx/send - Updated to handle frontend parameters: { network, currency, fromKey, toAddress, amount }
const sendErc20 = async (req, res) => {
    try {
        // Map frontend parameters to backend expectations
        const { network, currency, fromKey, toAddress, amount } = req.body || {};
        
        // Validation
        if (!RPC_BY_NET[network]) {
            return res.status(400).json({ success: false, message: 'Unsupported network. Supported: ETH, BNB, ARB, POLY' });
        }
        if (!fromKey || !toAddress || !amount || !currency) {
            return res.status(400).json({ success: false, message: 'Missing required parameters: network, currency, fromKey, toAddress, amount' });
        }
        
        // Validate amount
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            return res.status(400).json({ success: false, message: 'Invalid amount. Must be a positive number.' });
        }
        
        // Validate addresses
        if (!ethers.isAddress(toAddress)) {
            return res.status(400).json({ success: false, message: 'Invalid recipient address' });
        }
        
        // Validate private key format
        try {
            new ethers.Wallet(fromKey);
        } catch (e) {
            return res.status(400).json({ success: false, message: 'Invalid private key format' });
        }
        
        // Handle native ETH transfers
        if (currency === 'ETH') {
            return await sendNativeEth(network, fromKey, toAddress, amount, res);
        }
        
        // Get token contract address
        const tokenContract = TOKEN_CONTRACTS[network]?.[currency];
        if (!tokenContract) {
            return res.status(400).json({ 
                success: false, 
                message: `Token contract not configured for ${currency} on ${network} network` 
            });
        }
        
        // Get token decimals
        const decimals = TOKEN_DECIMALS[currency] || 6;
        
        // Rename toAddress to to for backend consistency
        const to = toAddress;

        const provider = new ethers.JsonRpcProvider(RPC_BY_NET[network]);
        const signer = new ethers.Wallet(fromKey, provider);
        const contract = new ethers.Contract(tokenContract, MIN_ABI, provider).connect(signer);

        const decimalsNum = typeof decimals === 'number' ? decimals : parseInt(decimals || '6', 10);
        const wei = ethers.parseUnits(String(amount), isNaN(decimalsNum) ? 6 : decimalsNum);

        const tx = await contract.transfer(to, wei);
        await tx.wait();

        res.json({ 
            success: true, 
            hash: tx.hash,
            message: `Successfully sent ${amount} ${currency} on ${network}`,
            data: {
                transactionHash: tx.hash,
                network: network,
                currency: currency,
                amount: amount,
                to: to
            }
        });
    } catch (e) {
        console.error('Send transaction error:', e);
        res.status(500).json({ 
            success: false, 
            message: 'Transaction failed', 
            error: String(e && e.message ? e.message : e) 
        });
    }
};

// Handle native ETH transfers (no token contract needed)
const sendNativeEth = async (network, fromKey, toAddress, amount, res) => {
    try {
        const provider = new ethers.JsonRpcProvider(RPC_BY_NET[network]);
        const signer = new ethers.Wallet(fromKey, provider);
        
        const wei = ethers.parseEther(String(amount));
        
        const tx = await signer.sendTransaction({
            to: toAddress,
            value: wei
        });
        
        await tx.wait();
        
        res.json({ 
            success: true, 
            hash: tx.hash,
            message: `Successfully sent ${amount} ETH on ${network}`,
            data: {
                transactionHash: tx.hash,
                network: network,
                currency: 'ETH',
                amount: amount,
                to: toAddress
            }
        });
    } catch (e) {
        console.error('Native ETH send error:', e);
        res.status(500).json({ 
            success: false, 
            message: 'ETH transaction failed', 
            error: String(e && e.message ? e.message : e) 
        });
    }
};

module.exports = { sendErc20 };


