import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacidade e LGPD" };

export default function PrivacyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}