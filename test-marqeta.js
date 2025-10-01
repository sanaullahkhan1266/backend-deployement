const axios = require('axios');

// Test configuration
const API_BASE_URL = 'http://localhost:8080';
let authToken = '';
let testUserId = '';
let testCardId = '';

// Colors for console output
const colors = {
    reset: '\x1b[0m',
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m'
};

// Helper function to print results
function printResult(testName, success, message = '') {
    const status = success ? `${colors.green}✓${colors.reset}` : `${colors.red}✗${colors.reset}`;
    console.log(`${status} ${testName}`);
    if (message) {
        console.log(`  ${colors.yellow}→${colors.reset} ${message}`);
    }
}

// Helper function to make API requests
async function makeRequest(method, endpoint, data = null, token = null) {
    try {
        const config = {
            method,
            url: `${API_BASE_URL}${endpoint}`,
            headers: {}
        };

        if (token) {
            config.headers.authorization = token;
        }

        if (data) {
            config.data = data;
            config.headers['Content-Type'] = 'application/json';
        }

        const response = await axios(config);
        return { success: true, data: response.data };
    } catch (error) {
        return { 
            success: false, 
            error: error.response?.data?.message || error.message 
        };
    }
}

// Test Suite
async function runTests() {
    console.log(`\n${colors.blue}=== Marqeta Virtual Card Integration Tests ===${colors.reset}\n`);

    // Test 1: User Registration
    console.log(`${colors.blue}1. User Registration${colors.reset}`);
    const signupData = {
        name: 'Test User',
        email: `test_${Date.now()}@example.com`,
        password: 'TestPassword123!'
    };
    
    const signupResult = await makeRequest('POST', '/auth/signup', signupData);
    if (signupResult.success) {
        printResult('User registration', true, `Email: ${signupData.email}`);
        // Signup doesn't return token, we'll get it from login
    } else {
        printResult('User registration', false, signupResult.error);
        return;
    }

    // Test 2: User Login
    console.log(`\n${colors.blue}2. User Login${colors.reset}`);
    const loginData = {
        email: signupData.email,
        password: signupData.password
    };
    
    const loginResult = await makeRequest('POST', '/auth/login', loginData);
    if (loginResult.success) {
        printResult('User login', true, 'Authentication successful');
        authToken = loginResult.data.jwtToken; // Use correct field name
        console.log(`  Token received: ${authToken.substring(0, 20)}...`);
    } else {
        printResult('User login', false, loginResult.error);
        return;
    }

    // Test 3: Create Virtual Card
    console.log(`\n${colors.blue}3. Create Virtual Card (Marqeta Integration)${colors.reset}`);
    const cardData = {
        nickname: 'Test Shopping Card',
        color: '#10B981',
        fundingAmount: 250,
        spendLimit: 2000
    };
    
    const createCardResult = await makeRequest('POST', '/card/create', cardData, authToken);
    if (createCardResult.success) {
        printResult('Virtual card creation', true, 'Card created successfully');
        testCardId = createCardResult.data.data._id;
        
        console.log(`  Card Details:`);
        console.log(`    - Card Number: ${createCardResult.data.data.cardNumber || 'Masked'}`);
        console.log(`    - Masked Number: ${createCardResult.data.data.cardNumberMasked}`);
        console.log(`    - Cardholder: ${createCardResult.data.data.cardholderName}`);
        console.log(`    - Expiry: ${createCardResult.data.data.expiryMonth}/${createCardResult.data.data.expiryYear}`);
        console.log(`    - Balance: $${createCardResult.data.data.balance}`);
        console.log(`    - Status: ${createCardResult.data.data.status}`);
        
        if (createCardResult.data.data.marqetaCardToken) {
            console.log(`    - ${colors.green}Marqeta Integration: Active${colors.reset}`);
            console.log(`    - Marqeta Card Token: ${createCardResult.data.data.marqetaCardToken}`);
        } else {
            console.log(`    - ${colors.yellow}Marqeta Integration: Sandbox Mode${colors.reset}`);
        }
    } else {
        printResult('Virtual card creation', false, createCardResult.error);
    }

    // Test 4: Get User's Cards
    console.log(`\n${colors.blue}4. Get User's Cards${colors.reset}`);
    const getCardsResult = await makeRequest('GET', '/card/list', null, authToken);
    if (getCardsResult.success) {
        printResult('Fetch user cards', true, `Found ${getCardsResult.data.data.length} card(s)`);
        
        getCardsResult.data.data.forEach((card, index) => {
            console.log(`  Card ${index + 1}: ${card.metadata?.nickname || 'Unnamed'} - ${card.status}`);
        });
    } else {
        printResult('Fetch user cards', false, getCardsResult.error);
    }

    // Test 5: Fund Card
    console.log(`\n${colors.blue}5. Fund Virtual Card${colors.reset}`);
    const fundData = { amount: 150 };
    
    const fundResult = await makeRequest('POST', `/card/${testCardId}/fund`, fundData, authToken);
    if (fundResult.success) {
        printResult('Fund card', true, `New balance: $${fundResult.data.data.newBalance}`);
    } else {
        printResult('Fund card', false, fundResult.error);
    }

    // Test 6: Freeze Card
    console.log(`\n${colors.blue}6. Freeze Card${colors.reset}`);
    const freezeData = { action: 'freeze' };
    
    const freezeResult = await makeRequest('POST', `/card/${testCardId}/freeze`, freezeData, authToken);
    if (freezeResult.success) {
        printResult('Freeze card', true, `Card status: ${freezeResult.data.data.status}`);
    } else {
        printResult('Freeze card', false, freezeResult.error);
    }

    // Test 7: Unfreeze Card
    console.log(`\n${colors.blue}7. Unfreeze Card${colors.reset}`);
    const unfreezeData = { action: 'unfreeze' };
    
    const unfreezeResult = await makeRequest('POST', `/card/${testCardId}/freeze`, unfreezeData, authToken);
    if (unfreezeResult.success) {
        printResult('Unfreeze card', true, `Card status: ${unfreezeResult.data.data.status}`);
    } else {
        printResult('Unfreeze card', false, unfreezeResult.error);
    }

    // Test 8: Update Card Settings
    console.log(`\n${colors.blue}8. Update Card Settings${colors.reset}`);
    const updateData = {
        nickname: 'Updated Card Name',
        color: '#EF4444',
        dailySpendLimit: 750
    };
    
    const updateResult = await makeRequest('PUT', `/card/${testCardId}/settings`, updateData, authToken);
    if (updateResult.success) {
        printResult('Update card settings', true, 'Settings updated successfully');
    } else {
        printResult('Update card settings', false, updateResult.error);
    }

    // Test 9: Get Card Transactions
    console.log(`\n${colors.blue}9. Get Card Transactions${colors.reset}`);
    const transactionsResult = await makeRequest('GET', `/card/${testCardId}/transactions`, null, authToken);
    if (transactionsResult.success) {
        printResult('Get card transactions', true, `Found ${transactionsResult.data.data.length} transaction(s)`);
    } else {
        printResult('Get card transactions', false, transactionsResult.error);
    }

    // Test 10: Test Marqeta Direct API
    console.log(`\n${colors.blue}10. Test Direct Marqeta API Connection${colors.reset}`);
    try {
        const marqetaAuth = Buffer.from(`${process.env.MARQETA_APP_TOKEN || 'ca842405-66cd-418b-837e-1e0aaf26c25e'}:${process.env.MARQETA_ADMIN_TOKEN || 'a7b1ed2e-6272-4386-a3e2-845a134882c5'}`).toString('base64');
        
        const marqetaResponse = await axios({
            method: 'GET',
            url: 'https://sandbox-api.marqeta.com/v3/users',
            headers: {
                'Authorization': `Basic ${marqetaAuth}`,
                'Accept': 'application/json'
            },
            params: {
                count: 1
            }
        });
        
        printResult('Marqeta API connection', true, `API Status: Connected (${marqetaResponse.data.count || 0} users)`);
    } catch (error) {
        printResult('Marqeta API connection', false, error.response?.data?.error_message || error.message);
    }

    // Test 11: Terminate Card (Cleanup)
    console.log(`\n${colors.blue}11. Terminate Card (Cleanup)${colors.reset}`);
    const terminateResult = await makeRequest('DELETE', `/card/${testCardId}`, null, authToken);
    if (terminateResult.success) {
        printResult('Terminate card', true, 'Card terminated successfully');
    } else {
        printResult('Terminate card', false, terminateResult.error);
    }

    console.log(`\n${colors.blue}=== Test Suite Completed ===${colors.reset}\n`);
}

// Run the tests
runTests().catch(error => {
    console.error(`${colors.red}Test suite failed:${colors.reset}`, error);
    process.exit(1);
});