import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'BarberSync | Talisay City barbershops',
  description: 'Find, book and manage barbershops in Talisay City.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
