import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ShareBridge', short_name: 'ShareBridge', description: 'আপনার যা আছে, তা বদলে দিতে পারে কারও জীবন।', lang: 'bn',
    start_url: '/', display: 'standalone', background_color: '#f8faf9', theme_color: '#f8faf9',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512-round.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
