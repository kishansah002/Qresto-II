#!/usr/bin/env node

/**
 * Session-Based Table Locking System - Testing Script
 * 
 * This script tests the complete session lifecycle and validates implementation
 * 
 * Usage: node backend/test-session-system.js
 */

const http = require('http');
const BASE_URL = 'http://localhost:5000/api';

// Color codes for console output
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m'
};

const log = {
    test: (msg) => console.log(`${colors.blue}📝 TEST: ${msg}${colors.reset}`),
    pass: (msg) => console.log(`${colors.green}✅ PASS: ${msg}${colors.reset}`),
    fail: (msg) => console.log(`${colors.red}❌ FAIL: ${msg}${colors.reset}`),
    info: (msg) => console.log(`${colors.bright}ℹ️  INFO: ${msg}${colors.reset}`),
    warn: (msg) => console.log(`${colors.yellow}⚠️  WARN: ${msg}${colors.reset}`)
};

// Helper to make HTTP requests
function makeRequest(method, path, body = null) {
    return new Promise((resolve, reject) => {
        const url = new URL(`${BASE_URL}${path}`);
        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname + url.search,
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = data ? JSON.parse(data) : null;
                    resolve({
                        status: res.statusCode,
                        headers: res.headers,
                        body: parsed
                    });
                } catch (e) {
                    resolve({
                        status: res.statusCode,
                        headers: res.headers,
                        body: data
                    });
                }
            });
        });

        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

// Test suite
const tests = {
    async testQRScan() {
        log.test('QR Scan - Create Session');
        
        // Test with valid table
        const response = await makeRequest('POST', '/tables/occupy/1/T1-1');
        
        if (response.status === 200 && response.body.session_id) {
            log.pass('Session created successfully');
            log.info(`Session ID: ${response.body.session_id}`);
            log.info(`Expires: ${response.body.expires_at}`);
            return response.body.session_id;
        } else {
            log.fail(`Unexpected response: ${response.status}`);
            console.log(response.body);
            throw new Error('QR Scan failed');
        }
    },

    async testDuplicateQRScan(sessionId) {
        log.test('Duplicate QR Scan - Should Return 409');
        
        const response = await makeRequest('POST', '/tables/occupy/1/T1-1');
        
        if (response.status === 409) {
            log.pass('Correctly rejected duplicate QR scan (409)');
            log.info(`Response: ${response.body.message}`);
        } else {
            log.fail(`Expected 409, got ${response.status}`);
            console.log(response.body);
        }
    },

    async testGetSession(sessionId) {
        log.test('Get Session Details');
        
        const response = await makeRequest('GET', `/tables/session/${sessionId}`);
        
        if (response.status === 200 && response.body.session_id) {
            log.pass('Session retrieved successfully');
            log.info(`Status: ${response.body.status}`);
            log.info(`Started: ${response.body.started_at}`);
            return response.body;
        } else {
            log.fail(`Failed to get session: ${response.status}`);
            console.log(response.body);
        }
    },

    async testPlaceOrder(sessionId) {
        log.test('Place Order - First Order (active → occupied)');
        
        const order = {
            session_id: sessionId,
            items: [
                { menuid: 1, quantity: 2 },
                { menuid: 2, quantity: 1 }
            ]
        };
        
        const response = await makeRequest('POST', '/orders', order);
        
        if (response.status === 201 && response.body.order_id) {
            log.pass('Order placed successfully');
            log.info(`Order ID: ${response.body.order_id}`);
            return true;
        } else {
            log.fail(`Failed to place order: ${response.status}`);
            console.log(response.body);
        }
    },

    async testSessionTransitioned(sessionId) {
        log.test('Verify Session Transitioned to Occupied');
        
        const response = await makeRequest('GET', `/tables/session/${sessionId}`);
        
        if (response.status === 200) {
            if (response.body.status === 'occupied') {
                log.pass('Session correctly transitioned to occupied');
                log.info(`Status: ${response.body.status}`);
                log.info(`Expires_at: ${response.body.expires_at}`);
            } else {
                log.fail(`Session status is ${response.body.status}, expected occupied`);
            }
        } else {
            log.fail(`Failed to get session: ${response.status}`);
        }
    },

    async testAddOrderItem(sessionId) {
        log.test('Add Order Item - Additional Order');
        
        const order = {
            session_id: sessionId,
            items: [
                { menuid: 3, quantity: 1 }
            ]
        };
        
        const response = await makeRequest('POST', '/orders', order);
        
        if (response.status === 201) {
            log.pass('Additional order item added');
            log.info(`Order ID: ${response.body.order_id}`);
        } else {
            log.fail(`Failed to add item: ${response.status}`);
            console.log(response.body);
        }
    },

    async testCompleteOrder(sessionId) {
        log.test('Complete Order - Close Session');
        
        const response = await makeRequest('POST', '/orders/complete', { session_id: sessionId });
        
        if (response.status === 200) {
            log.pass('Order completed, session closed');
            log.info(`Message: ${response.body.message}`);
        } else {
            log.fail(`Failed to complete order: ${response.status}`);
            console.log(response.body);
        }
    },

    async testSessionClosed(sessionId) {
        log.test('Verify Session is Closed');
        
        const response = await makeRequest('GET', `/tables/session/${sessionId}`);
        
        if (response.status === 200) {
            if (response.body.status === 'close') {
                log.pass('Session correctly closed');
                log.info(`Status: ${response.body.status}`);
            } else {
                log.fail(`Session status is ${response.body.status}, expected close`);
            }
        }
    },

    async testNewQRAfterClose() {
        log.test('New QR Scan After Close - Should Succeed');
        
        const response = await makeRequest('POST', '/tables/occupy/1/T1-1');
        
        if (response.status === 200 && response.body.session_id) {
            log.pass('New session created after previous closed');
            log.info(`New Session ID: ${response.body.session_id}`);
            return response.body.session_id;
        } else {
            log.fail(`Failed to create new session: ${response.status}`);
            console.log(response.body);
        }
    },

    async testInvalidSession() {
        log.test('Invalid Session ID - Should Return 404');
        
        const response = await makeRequest('POST', '/orders', {
            session_id: 'invalid-session-id-12345',
            items: [{ menuid: 1, quantity: 1 }]
        });
        
        if (response.status === 404) {
            log.pass('Correctly rejected invalid session (404)');
        } else {
            log.fail(`Expected 404, got ${response.status}`);
        }
    },

    async testClosedSessionOrder(sessionId) {
        log.test('Order on Closed Session - Should Return 410');
        
        const response = await makeRequest('POST', '/orders', {
            session_id: sessionId,
            items: [{ menuid: 1, quantity: 1 }]
        });
        
        if (response.status === 410) {
            log.pass('Correctly rejected order on closed session (410)');
        } else {
            log.fail(`Expected 410, got ${response.status}`);
        }
    }
};

// Run all tests
async function runAllTests() {
    console.log(`\n${colors.bright}🧪 Session-Based Table Locking System - Test Suite${colors.reset}\n`);
    
    try {
        // Clean up first test (different table to avoid conflicts)
        await makeRequest('POST', '/tables/occupy/2/T2-5').catch(() => {});
        
        log.info('Starting test sequence...\n');

        // Test 1: QR Scan
        let sessionId = await tests.testQRScan();
        console.log();

        // Test 2: Duplicate QR Scan
        await tests.testDuplicateQRScan(sessionId);
        console.log();

        // Test 3: Get Session
        await tests.testGetSession(sessionId);
        console.log();

        // Test 4: Place Order
        await tests.testPlaceOrder(sessionId);
        console.log();

        // Test 5: Verify Transition
        await tests.testSessionTransitioned(sessionId);
        console.log();

        // Test 6: Add Item
        await tests.testAddOrderItem(sessionId);
        console.log();

        // Test 7: Complete Order
        await tests.testCompleteOrder(sessionId);
        console.log();

        // Test 8: Verify Closed
        await tests.testSessionClosed(sessionId);
        console.log();

        // Test 9: New QR After Close
        let newSessionId = await tests.testNewQRAfterClose();
        console.log();

        // Test 10: Invalid Session
        await tests.testInvalidSession();
        console.log();

        // Test 11: Closed Session Order
        await tests.testClosedSessionOrder(sessionId);
        console.log();

        log.info('All tests completed!');
        console.log(`\n${colors.green}${colors.bright}✅ Test suite finished${colors.reset}\n`);

    } catch (error) {
        log.fail(`Test suite failed: ${error.message}`);
        console.error(error);
        process.exit(1);
    }
}

// Run tests
runAllTests().then(() => process.exit(0)).catch(err => {
    console.error(err);
    process.exit(1);
});
