/** @type {import('next').NextConfig} */
module.exports = {
  images: {
    // Bez Vercel Image Optimization: na planie Hobby limit się wyczerpał (HTTP 402) i 44 ze 143
    // zdjęć ofert nie ładowało się na telefonach (raport SEO 2026-12-28, T1). ASARI ma gotowe
    // rozmiary (normal/thumbnail), Unsplash dostaje rozmiar w URL (?w=...).
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "img.asariweb.pl",
        pathname: "/**",
      },
    ],
  },
  // Nagłówki bezpieczeństwa (raport SEO T11). Celowo bez CSP script-src/connect-src — Vercel Analytics,
  // mapy OSM/Google w iframe i zdjęcia z ASARI działałyby tylko po dopisaniu każdej domeny.
  // frame-ancestors / X-Frame-Options dotyczą tylko osadzania NASZEJ strony u innych; nasze iframe'y
  // (mapa oferty, mapa na /kontakt) nie są nimi objęte. Geolokalizacji, kamery i mikrofonu strona nie używa.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
        ],
      },
    ];
  },
  // Ikony są w app/ (icon.png, apple-icon.png, favicon.ico) i Next sam dodaje <link> w <head>.
  // iOS i część przeglądarek pytają jednak o stałe adresy bez <link> — podajemy im te same pliki (T14).
  async rewrites() {
    return [
      { source: "/apple-touch-icon.png", destination: "/apple-icon.png" },
      { source: "/apple-touch-icon-precomposed.png", destination: "/apple-icon.png" },
      { source: "/favicon.png", destination: "/icon.png" },
    ];
  },
};
