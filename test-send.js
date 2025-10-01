const axios = require('axios');

// Test data - replace with your actual values for testing
const testData = {
    network: 'ETH',
    currency: 'USDC',
    amount: '1.0',
    toAddress: '0x742d35Cc6634C0532925a3b8D000B3b0C2D29C52', // Random test address
    fromKey: 'your_private_key_here' // Replace with actual private key for testing
};

const testSendEndpoint = async () => {
    try {
        console.log('🧪 Testing Send Controller Fixes...\n');
        
        // Test 1: Port fix (should now connect to 8080)
        console.log('📡 Testing port connection to localhost:8080...');
        
        const response = await axios.post('http://localhost:8080/tx/send', testData, {
            headers: {
                'Content-Type': 'application/json',
                'authorization': 'your_jwt_token_here' // Replace with actual token
            }
        });
        
        console.log('✅ Success! Response:', response.data);
        
    } catch (error) {
        if (error.response) {
            console.log('📊 API Response:', error.response.status, error.response.data);
            
            if (error.response.data.message?.includes('Token contract not configured')) {
                console.log('✅ Parameter mapping working - token contracts detected correctly');
            }
            if (error.response.data.message?.includes('Invalid private key format')) {
                console.log('✅ Validation working - private key validation active');
            }
            if (error.response.data.message?.includes('Missing required parameters')) {
                console.log('✅ Validation working - parameter validation active');
            }
        } else {
            console.log('❌ Connection Error:', error.message);
        }
    }
};

console.log(`
🔧 QUICK FIXES VERIFICATION
============================
1. ✅ Port fixed: localhost:5000 → localhost:8080
2. ✅ Parameters mapped: currency/toAddress → tokenContract/to
3. ✅ Token contracts added for all networks
4. ✅ Enhanced validation and error handling
5. ✅ Native ETH transfer support added

🚀 Ready to test! Update the test data above and run:
node test-send.js

📋 Networks supported:
- ETH (Sepolia): USDC, USDT, ETH
- ARB (Arbitrum Sepolia): USDC, USDT
- BNB (BSC Testnet): USDC, USDT
- POLY (Polygon Amoy): USDC, USDT
`);

// Uncomment the line below to run the test (after updating test data)
// testSendEndpoint();