import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Unrealm — The world, a little closer.",
  description: "Unrealm is an independent world exploration project in development.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
