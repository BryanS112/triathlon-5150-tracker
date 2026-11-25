import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import "./globals.css";

// Tipografía "Quiet Luxury Athletic Science" (ver _handoff/docs/DESIGN.md):
// Plus Jakarta Sans para titulares, Inter para cuerpo/métricas y Geist Mono para cronómetros/JSON.
const displayFont = Plus_Jakarta_Sans({
  variable: "--font-display-family",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const sansFont = Inter({
  variable: "--font-sans-family",
  subsets: ["latin"],
});

const monoFont = Geist_Mono({
  variable: "--font-mono-family",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "5150 Tracker | Preparación Triatlón Cartagena",
    template: "%s | 5150 Tracker",
  },
  description:
    "Plataforma personal de seguimiento deportivo, control de carga, gimnasio y resistencia rumbo al Triatlón 5150 Cartagena.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "5150 Tracker",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0e13" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${displayFont.variable} ${sansFont.variable} ${monoFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
