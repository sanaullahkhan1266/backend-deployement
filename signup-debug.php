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

// Get raw input
$rawInput = file_get_contents('php://input');
$input = json_decode($rawInput, true);

// Debug output
echo json_encode([
    'raw_input' => $rawInput,
    'decoded_input' => $input,
    'json_error' => json_last_error_msg(),
    'has_name' => isset($input['name']),
    'has_email' => isset($input['email']),
    'has_password' => isset($input['password']),
    'name_value' => $input['name'] ?? null,
    'email_value' => $input['email'] ?? null,
    'password_value' => $input['password'] ?? null
]);
?>