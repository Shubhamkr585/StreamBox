'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Menu,
  Search,
  X,
  Video as VideoPlus,
  User,
  LogOut,
  Play,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

interface NavbarProps {
  onToggleSidebar: () => void;
}

export function Navbar({ onToggleSidebar }: NavbarProps) {
  const { user, isAuthenticated, logout } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');

  useEffect(() => {
    setSearchQuery(searchParams.get('q') || '');
  }, [searchParams]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      router.push(`/?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/');
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-50 flex h-14 items-center justify-between bg-[#0f0f0f]/95 px-4 backdrop-blur-md">
      {/* Left: Hamburger + YouTube-style Brand Logo */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          aria-label="Toggle navigation"
          className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 hover:bg-[#272727] transition-colors"
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link href="/" className="flex items-center gap-1.5 group">
          <div className="flex h-7 w-9 items-center justify-center rounded-lg bg-[#ff0000] text-white shadow-sm group-hover:bg-[#e60000] transition-colors">
            <Play className="h-4 w-4 fill-white ml-0.5" />
          </div>
          <span className="text-[19px] font-bold tracking-tight text-white">
            StreamBox
          </span>
          <span className="hidden sm:inline-block -mt-2.5 text-[10px] font-semibold text-zinc-400">
            HLS
          </span>
        </Link>
      </div>

      {/* Center: YouTube Pill Search Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="hidden sm:flex items-center flex-1 max-w-[600px] mx-6"
      >
        <div className="flex w-full items-center">
          <div className="relative flex flex-1 items-center">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search streams, topics, creators..."
              className="h-10 w-full rounded-l-full border border-[#303030] bg-[#121212] pl-4 pr-9 text-sm text-white placeholder-zinc-500 focus:border-[#1c62b9] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-2.5 rounded-full p-1 text-zinc-400 hover:bg-[#272727] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            aria-label="Search"
            className="flex h-10 w-16 items-center justify-center rounded-r-full border border-l-0 border-[#303030] bg-[#222222] text-zinc-200 hover:bg-[#2c2c2c] transition-colors"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>
      </form>

      {/* Right: Create + Account Actions */}
      <div className="flex items-center gap-2">
        <Link
          href="/upload"
          className="flex items-center gap-2 rounded-full bg-[#272727] hover:bg-[#3f3f3f] px-3.5 py-2 text-sm font-medium text-white transition-colors"
        >
          <VideoPlus className="h-4 w-4 text-white" />
          <span className="hidden md:inline">Create</span>
        </Link>

        {isAuthenticated && user ? (
          <div className="flex items-center gap-2 pl-1">
            <div className="flex items-center gap-2 rounded-full bg-[#272727] py-1 pl-1.5 pr-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#3ea6ff] text-xs font-bold text-black">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <span className="hidden md:inline text-xs font-medium text-zinc-100">
                {user.name}
              </span>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 hover:bg-[#272727] hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            className="flex items-center gap-2 rounded-full border border-[#303030] px-3.5 py-1.5 text-sm font-medium text-[#3ea6ff] hover:bg-[#263850] hover:border-transparent transition-colors"
          >
            <User className="h-4 w-4" />
            <span>Sign in</span>
          </Link>
        )}
      </div>
    </header>
  );
}
