<?php
/**
 * Profess0rPay Official PHP SDK (v2.0.0)
 * Zero dependencies — works with plain PHP 7.4+, Laravel, CodeIgniter, Slim, etc.
 */

class Profess0rPayClient
{
    private $baseUrl;
    private $apiKey;
    private $verifySsl;
    private $timeout;

    public function __construct(string $baseUrl, string $apiKey, bool $verifySsl = true, int $timeout = 30)
    {
        $url = rtrim(trim($baseUrl), '/');
        if ($url !== '' && !preg_match('#^https?://#i', $url)) {
            $isLocal = (stripos($url, 'localhost') === 0 || preg_match('#^(127\.|10\.|192\.168\.)#', $url));
            $url = ($isLocal ? 'http://' : 'https://') . $url;
        }
        $this->baseUrl   = $url;
        $this->apiKey    = trim($apiKey);
        $this->verifySsl = $verifySsl;
        $this->timeout   = $timeout;
    }

    /**
     * Create a new payment session.
     *
     * Required keys in $params: amount, return_url (optional), webhook_url (optional)
     * Optional keys: full_name, email_address, mobile_number, currency (default BDT), metadata (array)
     *
     * @return array{ok:bool,status_code:int,pp_id?:string,pp_url?:string,data?:array,error?:string}
     */
    public function createPayment(array $params): array
    {
        $payload = [
            'full_name'     => (string) ($params['full_name'] ?? 'Customer'),
            'email_address' => (string) ($params['email_address'] ?? 'customer@example.com'),
            'mobile_number' => (string) ($params['mobile_number'] ?? '00000000000'),
            'amount'        => round((float) ($params['amount'] ?? 0), 2),
            'currency'      => strtoupper((string) ($params['currency'] ?? 'BDT')),
            'return_url'    => (string) ($params['return_url'] ?? ''),
            'webhook_url'   => (string) ($params['webhook_url'] ?? ''),
            'metadata'      => $params['metadata'] ?? [],
        ];

        $res = $this->post('/api/create-payment', $payload);
        if ($res['ok'] && !empty($res['data']['pp_url'])) {
            $res['pp_id']  = $res['data']['pp_id'] ?? '';
            $res['pp_url'] = $res['data']['pp_url'];
        } else {
            $res['ok'] = false;
        }
        return $res;
    }

    /**
     * Verify a payment by pp_id directly against Profess0rPay API.
     */
    public function verifyPayment(string $ppId): array
    {
        $ppId = trim($ppId);
        if (!preg_match('/^[A-Za-z0-9_\-]{1,64}$/', $ppId)) {
            return ['ok' => false, 'status_code' => 400, 'error' => 'Invalid pp_id'];
        }
        return $this->post('/api/verify-payment', ['pp_id' => $ppId]);
    }

    /**
     * Parse an incoming webhook JSON body and double-verify it with Profess0rPay API.
     *
     * @return array{ok:bool,completed:bool,data?:array,error?:string}
     */
    public function verifyWebhook(string $rawBody): array
    {
        $decoded = json_decode($rawBody, true);
        $ppId    = is_array($decoded) ? trim((string) ($decoded['pp_id'] ?? '')) : '';
        if ($ppId === '') {
            return ['ok' => false, 'completed' => false, 'error' => 'Missing pp_id in webhook body'];
        }

        $verify = $this->verifyPayment($ppId);
        if (!$verify['ok']) {
            return ['ok' => false, 'completed' => false, 'error' => $verify['error'] ?? 'Verification failed'];
        }

        $status = strtolower((string) ($verify['data']['status'] ?? ''));
        return [
            'ok'        => true,
            'completed' => ($status === 'completed'),
            'data'      => $verify['data'],
        ];
    }

    private function post(string $path, array $payload): array
    {
        $ch = curl_init($this->baseUrl . $path);
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => $this->timeout,
            CURLOPT_HTTP_VERSION   => CURL_HTTP_VERSION_1_1,
            CURLOPT_SSL_VERIFYPEER => $this->verifySsl,
            CURLOPT_HTTPHEADER     => [
                'Content-Type: application/json',
                'Accept: application/json',
                'Authorization: Bearer ' . $this->apiKey,
            ],
            CURLOPT_POSTFIELDS     => json_encode($payload),
        ]);

        $raw  = curl_exec($ch);
        $err  = curl_error($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($err) {
            return ['ok' => false, 'status_code' => 0, 'error' => 'cURL Error: ' . $err];
        }

        $data = json_decode((string) $raw, true);
        if ($code >= 200 && $code < 300 && is_array($data)) {
            return ['ok' => true, 'status_code' => $code, 'data' => $data];
        }

        $errMsg = is_array($data)
            ? ($data['error']['message'] ?? $data['message'] ?? ('HTTP ' . $code))
            : ('HTTP ' . $code);

        return ['ok' => false, 'status_code' => $code, 'data' => $data, 'error' => $errMsg];
    }
}
