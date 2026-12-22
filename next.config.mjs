// Sent with every page. No Content-Security-Policy yet: it would need testing
// against the fonts, icons and the Meta Pixel, and could break them.
const securityHeaders = [
  // Nothing may put these sites inside a frame (clickjacking).
  { key: 'X-Frame-Options', value: 'DENY' },
  // Browsers must trust the declared file type, not guess it.
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Other sites see only the domain, not the full address, when a link is followed.
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=()' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
