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
};
