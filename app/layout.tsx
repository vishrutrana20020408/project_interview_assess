import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Assessly — Make every interview count",
    template: "%s | Assessly",
  },
  description:
    "A thoughtful interview assessment experience for candidates and hiring teams.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
