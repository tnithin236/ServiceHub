import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ServiceHub — Services, simplified",
  description: "A premium multi-service booking marketplace UI",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
