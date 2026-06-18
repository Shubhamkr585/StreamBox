'use client';

import Link from 'next/link';
import { Upload, PlaySquare, User, LogOut, Search } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <nav className="sticky top-0 z-50 flex items-center justify-between border-b border-white/10 bg-[#0f0f0f]/90 px-6 py-3 backdrop-blur-md">
      {/* Brand Logo */}
      <Link href="/" className="flex items-center gap-2 group">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
          <PlaySquare className="h-6 w-6 fill-current" />
        </div>
        <div className="flex flex-col">
          <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1">
            Stream<span className="text-blue-500">Box</span>
          </span>
          <span className="text-[10px] font-medium uppercase tracking-widest text-zinc-400">
            HLS • BullMQ • ABR
          </span>
        </div>
      </Link>

      {/* Global Search Bar */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-8">
        <div className="relative w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            placeholder="Search high-bitrate video streams..."
            className="w-full rounded-full border border-white/10 bg-white/5 py-2 pl-9 pr-4 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:bg-black/50 focus:outline-none transition-all"
          />
        </div>
      </div>

      {/* User Actions */}
      <div className="flex items-center gap-3">
        <Link
          href="/upload"
          className="flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-blue-600/30 transition-all hover:shadow-blue-600/50"
        >
          <Upload className="h-4 w-4" />
          <span>Upload</span>
        </Link>

        {isAuthenticated && user ? (
          <div className="flex items-center gap-3 pl-2">
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1.5 px-3">
              <User className="h-4 w-4 text-blue-400" />
              <span className="text-xs font-medium text-zinc-200">{user.name}</span>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-white/10 hover:bg-white/20 px-4 py-2 text-sm font-medium text-white transition-colors"
            >
              Register
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}
