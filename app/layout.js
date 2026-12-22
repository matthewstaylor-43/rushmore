import "./globals.css";

export const metadata = {
  title: "Rushmore — Carve Your Four",
  description: "Pick your Mount Rushmore for a category. Four picks, carved in stone.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
