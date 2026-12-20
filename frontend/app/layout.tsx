import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AWAAM SAATHI — Clear help, one step at a time",
  description: "A friendly AI companion for understanding utility bills, navigating forms and finding trusted public-service guidance in Pakistan.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
