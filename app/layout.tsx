import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/manrope";
import "@fontsource-variable/dm-sans";
import { Footer } from "@/components/chrome";
import { appOrigin, siteDescription, siteName, siteTitle } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(appOrigin()),
  title: siteTitle,
  description: siteDescription,
  openGraph: {
    title: siteTitle, description: siteDescription, siteName, type: "website",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: siteName }],
  },
  twitter: { card: "summary_large_image", title: siteTitle, description: siteDescription, images: ["/opengraph-image"] },
};

const themeScript = 'try{var t=localStorage.getItem("dev-gift-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}';

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
    <body>
      <a className="btn btn-primary skip-link" href="#main">Skip to content</a>
      {children}
      <Footer />
    </body>
  </html>;
}
