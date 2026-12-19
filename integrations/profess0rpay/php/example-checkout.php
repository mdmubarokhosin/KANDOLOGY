<?php
require_once __DIR__ . '/Profess0rPay.php';

$pp = new Profess0rPayClient(
    'https://pay.yourdomain.com',
    'YOUR_BRAND_API_KEY'
);

$payment = $pp->createPayment([
    'full_name'     => 'Arif Rahman',
    'email_address' => 'arif@example.com',
    'mobile_number' => '01700000000',
    'amount'        => 500.00,
    'currency'      => 'BDT',
    'return_url'    => 'https://shop.yourdomain.com/thank-you',
    'webhook_url'   => 'https://shop.yourdomain.com/webhook.php',
    'metadata'      => ['order_id' => 1001],
]);

if ($payment['ok']) {
    header('Location: ' . $payment['pp_url']);
    exit;
}

http_response_code(500);
echo 'Payment Error: ' . htmlspecialchars($payment['error'] ?? 'Unknown error', ENT_QUOTES, 'UTF-8');
