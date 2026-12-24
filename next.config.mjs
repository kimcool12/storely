// The browser only ever talks to this site; these paths are passed to the Go API.
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` },
      { source: "/webhooks/:path*", destination: `${BACKEND_URL}/webhooks/:path*` },
      { source: "/webhook", destination: `${BACKEND_URL}/webhook` },
      { source: "/uploads/:path*", destination: `${BACKEND_URL}/uploads/:path*` },
    ];
  },
};

export default nextConfig;
