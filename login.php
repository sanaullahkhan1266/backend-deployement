<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);

if (!isset($input['email']) || !isset($input['password'])) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'message' => 'Email and password required'
    ]);
    exit;
}

// Demo credentials
$validUsers = [
    'demo@demo.com' => 'demo123',
    'test@test.com' => 'test123',
    'client@demo.com' => 'client123'
];

$email = $input['email'];
$password = $input['password'];

if (isset($validUsers[$email]) && $validUsers[$email] === $password) {
    echo json_encode([
        'success' => true,
        'message' => 'Logged in successfully!',
        'jwtToken' => 'demo_jwt_' . base64_encode($email),
        'email' => $email,
        'name' => ucfirst(explode('@', $email)[0]) . ' User',
        'bnbAddr' => '0x742d35cc6634c0532925a3b8d21c3f86cf0b1a0b',
        'ethAddr' => '0x742d35cc6634c0532925a3b8d21c3f86cf0b1a0b',
        'tronAddr' => 'TLPg8Be3W8yUz2zF5YEZz9hG7B9Xk7S5k2',
        'btcAddr' => '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
    ]);
} else {
    http_response_code(403);
    echo json_encode([
        'success' => false,
        'message' => 'Authentication failed! Invalid Email or Password'
    ]);
}
?>