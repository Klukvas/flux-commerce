import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

const isDev = process.env.NODE_ENV === 'development';

const nextConfig: NextConfig = {
  images: {
    dangerouslyAllowLocalIP: isDev,
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '9000',
        pathname: '/efluxcom-media/**',
      },
      {
        protocol: 'https',
        hostname: 'flucom.nbg1.your-objectstorage.com',
        pathname: '/**',
      },
    ],
  },
};

export default withNextIntl(nextConfig);
