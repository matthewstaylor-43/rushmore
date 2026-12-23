import { Press_Start_2P } from "next/font/google";
import "./globals.css";

// Pixel display font for headings/logo/buttons. Body text stays
// monospace for readability. Swap here when Matthew picks his own.
const pixelFont = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pixel",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL("https://rushmore-sandy.vercel.app"),
  title: "Rushmore — Carve Your Four",
  description:
    "Pick your Mount Rushmore for a category — presidents, pirates, cereal mascots, 88 mountains and counting. Four picks, carved in stone.",
  openGraph: {
    title: "Rushmore — Carve Your Four",
    description:
      "What's your Mount Rushmore? Pick four, carve them in stone, see how your picks stack up against everyone else's.",
    type: "website",
    siteName: "Rushmore",
    url: "/",
  },
  twitter: {
    card: "summary",
    title: "Rushmore — Carve Your Four",
    description:
      "What's your Mount Rushmore? Pick four, carve them in stone, see how your picks stack up.",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={pixelFont.variable}>
      <body>{children}</body>
    </html>
  );
}
