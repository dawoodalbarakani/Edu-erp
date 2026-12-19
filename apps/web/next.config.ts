import type { NextConfig } from 'next';

const apiOrigin = process.env.API_INTERNAL_URL || 'http://localhost:4000';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: false },
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${apiOrigin}/api/v1/:path*` }];
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'picsum.photos', port: '', pathname: '/**' }],
  },
  output: 'standalone',
  transpilePackages: ['motion'],
  webpack: (config, { dev }) => {
    if (dev && process.env.DISABLE_HMR === 'true') config.watchOptions = { ignored: /.*/ };
    return config;
  },
};

export default nextConfig;
