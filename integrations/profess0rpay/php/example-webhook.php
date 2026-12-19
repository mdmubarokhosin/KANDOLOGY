<?php
require_once __DIR__ . '/Profess0rPay.php';

$pp = new Profess0rPayClient(
    'https://pay.yourdomain.com',
    'YOUR_BRAND_API_KEY'
);

$result = $pp->verifyWebhook(file_get_contents('php://input'));

if (!$result['ok']) {
    http_response_code(400);
    exit($result['error'] ?? 'Invalid webhook');
}

if ($result['completed']) {
    $tx      = $result['data'];
    $orderId = $tx['metadata']['order_id'] ?? null;
    $amount  = (float) ($tx['amount'] ?? 0);
    $trxId   = $tx['transaction_id'] ?? $tx['pp_id'];

    // TODO: Look up $orderId in your database, verify $amount matches,
    // check it has not already been marked paid, then mark paid with $trxId.
}

http_response_code(200);
echo 'OK';
