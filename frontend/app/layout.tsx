import './globals.css';
import type { Metadata } from 'next';
import { AppShell } from '../components/AppShell';

export const metadata: Metadata = {
  title: 'StreamBox — Adaptive Video Streaming',
  description:
    'Asynchronous video processing, multi-bitrate HLS adaptive streaming, BullMQ queue, and Redis caching.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0f0f0f] text-[#f1f1f1] antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
