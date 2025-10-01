<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

// Simple demo authentication
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (isset($input['email']) && isset($input['password'])) {
        // Demo authentication - in production, use proper password hashing
        if ($input['email'] === 'demo@demo.com' && $input['password'] === 'demo123') {
            echo json_encode([
                'success' => true,
                'message' => 'Logged in successfully!',
                'jwtToken' => 'demo_jwt_token_12345',
                'name' => 'Demo User',
                'email' => $input['email']
            ]);
        } else {
            echo json_encode([
                'success' => false,
                'message' => 'Authentication failed! Invalid Email or Password'
            ]);
        }
    } else {
        echo json_encode([
            'success' => false,
            'message' => 'Email and password required'
        ]);
    }
} else {
    echo json_encode([
        'success' => false,
        'message' => 'Method not allowed'
    ]);
}
?>