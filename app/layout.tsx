import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { BrandingProvider } from "@/components/BrandingProvider";
import { getInstallationBranding } from "@/lib/branding";
import "./globals.css";

/// Titles carry the organisation's name, never the product name (white-label).
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const { name } = await getInstallationBranding();
  return {
    title: { default: name, template: `%s · ${name}` },
    description: `Video fra ${name}`,
    applicationName: name,
  };
}

// Zoom must stay enabled (WCAG 1.4.4), so no maximumScale / userScalable here.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Branding comes from the database, so pages are rendered per request (also
  // keeps `next build` from needing a database).
  await connection();
  const branding = await getInstallationBranding();

  return (
    <html lang="da" className="scroll-smooth">
      <body
        className="antialiased bg-gray-50 text-gray-900 min-h-screen selection:bg-blue-100 selection:text-blue-900 overflow-x-hidden"
      >
        {/* overflow-x-hidden på body er en 'life saver' på mobil. 
            Det forhindrer at siden kan "vippe" sidelæns.
        */}
        <BrandingProvider value={branding}>{children}</BrandingProvider>
      </body>
    </html>
  );
}
