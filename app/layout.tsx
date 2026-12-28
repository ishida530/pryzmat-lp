import type { Metadata } from "next";
import { Inter } from "next/font/google";
// @ts-ignore: CSS type declarations are not available in this environment
import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MobileContactBar } from "@/components/layout/MobileContactBar";
import { ContactTracker } from "@/components/analytics/ContactTracker";
import { PageTransition } from "@/components/ui/PageTransition";
import { COMPANY } from "@/lib/constants";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(COMPANY.website),
  title: {
    default: `Biuro Nieruchomości Barczewo i Olsztyn | ${COMPANY.shortName}`,
    template: `%s | ${COMPANY.shortName}`,
  },
  description: `Biuro nieruchomości PRYZMAT — sprzedaż, wynajem i zarządzanie w Barczewie, Olsztynie i powiecie olsztyńskim. ${COMPANY.yearsActive} lat doświadczenia.`,
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  other: {
    "geo.region": "PL-WN",
    "geo.placename": `${COMPANY.address.city}, ${COMPANY.address.region}`,
    "geo.position": `${COMPANY.address.geoLat};${COMPANY.address.geoLng}`,
    ICBM: `${COMPANY.address.geoLat}, ${COMPANY.address.geoLng}`,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pl" className={inter.variable}>
      <body className={`${inter.className} min-h-screen flex flex-col pb-16 lg:pb-0`}>
        <Navbar />
        <main className="flex-1">
          <PageTransition>{children}</PageTransition>
        </main>
        <Footer />
        <MobileContactBar />
        <ContactTracker />
      </body>
    </html>
  );
}
