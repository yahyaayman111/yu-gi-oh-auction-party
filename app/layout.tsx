import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Yu-Gi-Oh! Auction Party',
  description:
    'A two-team party game of secret challenges, strategic bidding, wild card collections and a dramatic reveal.',
};

export const viewport: Viewport = {
  themeColor: '#0b0a12',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        {children}
      </body>
    </html>
  );
}
