import nextPWA from 'next-pwa';
import runtimeCaching from 'next-pwa/cache.js';

const withPWA = nextPWA({
  dest: 'public',
  // swSrc: 'service-worker.js', // Removido para usar o Service Worker otimizado gerado pelo next-pwa
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  fallbacks: { // Fallback robusto offline do next-pwa
    document: '/offline.html',
  },
  runtimeCaching: [
    {
      urlPattern: /\/(?:admin|meu-perfil|carteirinha)(?:\/|\?|$)/,
      handler: 'NetworkOnly',
      options: {},
    },
    {
      urlPattern: /\/api\/.*$/,
      handler: 'NetworkOnly',
      options: {},
    },
    // Imagens estáticas e de conteúdo: stale-while-revalidate
    {
      urlPattern: /\.(?:png|jpg|jpeg|svg|webp|gif|avif)$/,
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'image-cache',
        expiration: {
          maxEntries: 150,
          maxAgeSeconds: 30 * 24 * 60 * 60, // 30 dias
        },
        cacheableResponse: {
          statuses: [0, 200],
        },
      },
    },
    ...runtimeCaching,
  ],
  buildExcludes: [/middleware-manifest\.json$/],
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['pdf-parse', 'exceljs', 'mammoth'],
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }];
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  turbopack: {},
};

export default withPWA(nextConfig);
