import './globals.css';
import type { Metadata } from 'next';
import { Navbar } from '../components/Navbar';

export const metadata: Metadata = {
  title: 'StreamBox — Adaptive Video Streaming Platform',
  description: 'Asynchronous video processing, multi-bitrate HLS adaptive streaming, BullMQ queue, and Redis caching.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0a0a0a] text-zinc-100 antialiased flex flex-col">
        <Navbar />
        <main className="flex-1 p-6 md:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
        <footer className="border-t border-white/10 py-6 text-center text-xs text-zinc-500">
          StreamBox © 2026 — Built with Next.js, Express, BullMQ, FFmpeg, HLS.js, PostgreSQL & Redis
        </footer>
      </body>
    </html>
  );
}
