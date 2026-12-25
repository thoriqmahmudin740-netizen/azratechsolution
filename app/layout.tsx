import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Azratech News — Admin', description: 'Panel pengelolaan berita Azratech Solution' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
