/**
 * EnPaying - Comprehensive Test Suite
 * Tests all major functionality of the application
 */

const axios = require('axios');
const colors = require('colors');

// Configuration
const API_BASE = 'http://localhost:8080';
const TEST_USER = {
    name: 'Test User',
    email: `test_${Date.now()}@example.com`,
    password: 'TestPassword123!'
};

let authToken = '';
let userId = '';
let cardId = '';
let paymentId = '';

// Test results tracking
const testResults = {
    passed: 0,
    failed: 0,
    total: 0,
    details: []
};

// Helper function for API calls
async function apiCall(method, endpoint, data = null, token = null) {
    try {
        const config = {
            method,
            url: `${API_BASE}${endpoint}`,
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
            error: error.response?.data?.message || error.message,
            status: error.response?.status
        };
    }
}

// Test runner
async function runTest(name, testFn) {
    testResults.total++;
    process.stdout.write(`Testing ${name}... `);
    
    try {
        const result = await testFn();
        if (result.success) {
            console.log('✓'.green);
            testResults.passed++;
            testResults.details.push({ name, status: 'PASSED', message: result.message });
        } else {
            console.log('✗'.red);
            testResults.failed++;
            testResults.details.push({ name, status: 'FAILED', error: result.error });
        }
        return result;
    } catch (error) {
        console.log('✗'.red);
        testResults.failed++;
        testResults.details.push({ name, status: 'ERROR', error: error.message });
        return { success: false, error: error.message };
    }
}

// Test Suite Categories
const testSuites = {
    // 1. Authentication Tests
    auth: {
        signup: async () => {
            const result = await apiCall('POST', '/auth/signup', TEST_USER);
            return {
                success: result.success,
                message: 'User registered successfully',
                error: result.error
            };
        },
        
        login: async () => {
            const result = await apiCall('POST', '/auth/login', {
                email: TEST_USER.email,
                password: TEST_USER.password
            });
            
            if (result.success) {
                authToken = result.data.jwtToken;
                return {
                    success: true,
                    message: 'Login successful'
                };
            }
            return { success: false, error: result.error };
        },
        
        loginInvalidPassword: async () => {
            const result = await apiCall('POST', '/auth/login', {
                email: TEST_USER.email,
                password: 'WrongPassword'
            });
            
            return {
                success: !result.success && result.status === 403,
                message: 'Invalid password rejected correctly',
                error: result.success ? 'Should have failed' : null
            };
        }
    },

    // 2. 2FA Tests
    twoFactor: {
        checkStatus: async () => {
            const result = await apiCall('GET', '/2fa/status', null, authToken);
            return {
                success: result.success,
                message: '2FA status retrieved',
                error: result.error
            };
        },
        
        initiate2FA: async () => {
            const result = await apiCall('POST', '/2fa/enable', null, authToken);
            
            if (result.success && result.data.data.qrCode) {
                return {
                    success: true,
                    message: '2FA setup initiated with QR code'
                };
            }
            return { success: false, error: result.error };
        }
    },

    // 3. Virtual Card Tests
    cards: {
        createCard: async () => {
            const cardData = {
                nickname: 'Test Card',
                color: '#10B981',
                fundingAmount: 100,
                spendLimit: 500
            };
            
            const result = await apiCall('POST', '/card/create', cardData, authToken);
            
            if (result.success) {
                cardId = result.data.data._id;
                return {
                    success: true,
                    message: `Card created: ${result.data.data.cardNumberMasked}`
                };
            }
            return { success: false, error: result.error };
        },
        
        listCards: async () => {
            const result = await apiCall('GET', '/card/list', null, authToken);
            
            return {
                success: result.success && Array.isArray(result.data.data),
                message: `Found ${result.data.data?.length || 0} cards`,
                error: result.error
            };
        },
        
        freezeCard: async () => {
            if (!cardId) return { success: false, error: 'No card ID' };
            
            const result = await apiCall('POST', `/card/${cardId}/freeze`, 
                { action: 'freeze' }, authToken);
            
            return {
                success: result.success,
                message: 'Card frozen successfully',
                error: result.error
            };
        },
        
        unfreezeCard: async () => {
            if (!cardId) return { success: false, error: 'No card ID' };
            
            const result = await apiCall('POST', `/card/${cardId}/freeze`, 
                { action: 'unfreeze' }, authToken);
            
            return {
                success: result.success,
                message: 'Card unfrozen successfully',
                error: result.error
            };
        },
        
        fundCard: async () => {
            if (!cardId) return { success: false, error: 'No card ID' };
            
            const result = await apiCall('POST', `/card/${cardId}/fund`, 
                { amount: 50 }, authToken);
            
            return {
                success: result.success,
                message: `Card funded, new balance: $${result.data.data?.newBalance}`,
                error: result.error
            };
        }
    },

    // 4. Payment Tests
    payments: {
        createCharge: async () => {
            const chargeData = {
                amount: 25.00,
                currency: 'USD',
                description: 'Test payment'
            };
            
            const result = await apiCall('POST', '/payment/charge', chargeData, authToken);
            
            if (result.success) {
                paymentId = result.data.data?.id;
                return {
                    success: true,
                    message: 'Payment charge created'
                };
            }
            return { success: false, error: result.error };
        },
        
        listCharges: async () => {
            const result = await apiCall('GET', '/payment/charges', null, authToken);
            
            return {
                success: result.success,
                message: `Retrieved ${result.data.data?.length || 0} charges`,
                error: result.error
            };
        }
    },

    // 5. Transaction Tests
    transactions: {
        getHistory: async () => {
            const result = await apiCall('GET', '/tx/history', null, authToken);
            
            return {
                success: result.success,
                message: 'Transaction history retrieved',
                error: result.error
            };
        }
    },

    // 6. Price API Tests
    prices: {
        getCryptoPrice: async () => {
            const result = await apiCall('GET', '/price/crypto?symbol=BTCUSDT');
            
            return {
                success: result.success && result.data.data?.price,
                message: `BTC Price: $${result.data.data?.price || 'N/A'}`,
                error: result.error
            };
        }
    },

    // 7. Security Tests
    security: {
        unauthorizedAccess: async () => {
            const result = await apiCall('GET', '/card/list', null, 'invalid_token');
            
            return {
                success: !result.success && result.status === 403,
                message: 'Unauthorized access blocked correctly',
                error: result.success ? 'Should have been blocked' : null
            };
        },
        
        sqlInjection: async () => {
            const result = await apiCall('POST', '/auth/login', {
                email: "' OR '1'='1",
                password: "' OR '1'='1"
            });
            
            return {
                success: !result.success,
                message: 'SQL injection attempt blocked',
                error: result.success ? 'SQL injection not blocked!' : null
            };
        }
    },

    // 8. Cleanup Tests
    cleanup: {
        terminateCard: async () => {
            if (!cardId) return { success: true, message: 'No card to terminate' };
            
            const result = await apiCall('DELETE', `/card/${cardId}`, null, authToken);
            
            return {
                success: result.success,
                message: 'Card terminated',
                error: result.error
            };
        }
    }
};

// Main test runner
async function runAllTests() {
    console.log('\n' + '='.repeat(60));
    console.log('EnPaying - Comprehensive Test Suite'.bold.cyan);
    console.log('='.repeat(60) + '\n');

    // Check if server is running
    console.log('Checking server status...'.yellow);
    const serverCheck = await apiCall('GET', '/ping');
    if (!serverCheck.success) {
        console.log('❌ Server is not running! Please start the backend server.'.red.bold);
        process.exit(1);
    }
    console.log('✓ Server is running'.green);
    console.log();

    // Run test suites in order
    const suiteOrder = [
        { name: 'Authentication', tests: testSuites.auth },
        { name: '2FA Security', tests: testSuites.twoFactor },
        { name: 'Virtual Cards', tests: testSuites.cards },
        { name: 'Payments', tests: testSuites.payments },
        { name: 'Transactions', tests: testSuites.transactions },
        { name: 'Price API', tests: testSuites.prices },
        { name: 'Security', tests: testSuites.security },
        { name: 'Cleanup', tests: testSuites.cleanup }
    ];

    for (const suite of suiteOrder) {
        console.log(`\n${suite.name} Tests`.bold.blue);
        console.log('-'.repeat(40));
        
        for (const [testName, testFn] of Object.entries(suite.tests)) {
            await runTest(testName, testFn);
            await new Promise(resolve => setTimeout(resolve, 100)); // Small delay between tests
        }
    }

    // Print summary
    console.log('\n' + '='.repeat(60));
    console.log('Test Summary'.bold.cyan);
    console.log('='.repeat(60));
    console.log(`Total Tests: ${testResults.total}`);
    console.log(`Passed: ${testResults.passed}`.green);
    console.log(`Failed: ${testResults.failed}`.red);
    console.log(`Success Rate: ${((testResults.passed / testResults.total) * 100).toFixed(1)}%`);

    // Print failed tests details
    if (testResults.failed > 0) {
        console.log('\nFailed Tests:'.red.bold);
        testResults.details
            .filter(d => d.status === 'FAILED' || d.status === 'ERROR')
            .forEach(d => {
                console.log(`  - ${d.name}: ${d.error}`.red);
            });
    }

    // Generate test report
    const reportFile = `test-report-${new Date().toISOString().split('T')[0]}.json`;
    const fs = require('fs');
    fs.writeFileSync(reportFile, JSON.stringify(testResults, null, 2));
    console.log(`\nTest report saved to: ${reportFile}`.gray);

    // Exit code based on test results
    process.exit(testResults.failed > 0 ? 1 : 0);
}

// Run tests
console.log('Starting test suite...'.yellow);
runAllTests().catch(error => {
    console.error('Test suite failed:', error);
    process.exit(1);
});