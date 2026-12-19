/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // firebase-admin server bundle-এর বাইরে থাকবে (নির্ভরযোগ্য runtime)
  experimental: {
    serverComponentsExternalPackages: ['firebase-admin'],
  },
  // Production deployment-এ standalone output দরকার হলে নিচের লাইনটি আনকমেন্ট করুন
  // (docs/PRODUCTION_CONFIGURATION.md — Hostinger VPS / Docker সেকশন দেখুন)
  // output: 'standalone',
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
