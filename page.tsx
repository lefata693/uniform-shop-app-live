import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Uniform Shop App',
  description: 'Inventory app for the uniform shop',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
