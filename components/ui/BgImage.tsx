/**
 * Zdjęcie tła (hero/nagłówek) z ręcznym `srcset`.
 *
 * Serwis działa z `images.unoptimized: true` (limit Vercel Image Optimization na planie
 * Hobby → HTTP 402), więc `next/image` nie generuje `srcset` i każdy telefon pobierał
 * Unsplash w szerokości 1920 px (ok. 450–640 KB). Unsplash skaluje obraz po stronie swojego
 * CDN (`w`, `q`, `auto=format`), więc wystarczy podać przeglądarce kilka szerokości.
 */

const UNSPLASH_WIDTHS = [640, 960, 1280, 1920] as const;

/** Ten sam obraz Unsplash w innej szerokości i jakości (parametry `w` i `q`). */
export function unsplashUrl(src: string, width: number, quality: number): string {
  const url = new URL(src);
  url.searchParams.set("auto", "format");
  url.searchParams.set("fit", "crop");
  url.searchParams.set("w", String(width));
  url.searchParams.set("q", String(quality));
  return url.toString();
}

export function unsplashSrcSet(src: string, quality: number): string {
  return UNSPLASH_WIDTHS.map((w) => `${unsplashUrl(src, w, quality)} ${w}w`).join(", ");
}

interface BgImageProps {
  /** Adres Unsplash (parametry w/q zostaną nadpisane). */
  src: string;
  alt: string;
  /** Element LCP: ładuj od razu z wysokim priorytetem. */
  priority?: boolean;
  /** Jakość JPEG/AVIF. Pod ciemną nakładką 90% wystarczy ok. 50. */
  quality?: number;
  className?: string;
  style?: React.CSSProperties;
  sizes?: string;
}

export function BgImage({
  src,
  alt,
  priority = false,
  quality = 60,
  className = "object-cover object-center",
  style,
  sizes = "100vw",
}: BgImageProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- next/image przy unoptimized nie daje srcset
    <img
      src={unsplashUrl(src, 1280, quality)}
      srcSet={unsplashSrcSet(src, quality)}
      sizes={sizes}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding={priority ? "sync" : "async"}
      className={`absolute inset-0 h-full w-full ${className}`}
      style={style}
    />
  );
}
