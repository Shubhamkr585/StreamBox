'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Home,
  Upload,
  History,
  Flame,
  Cpu,
  Database,
  Layers,
  Film,
  X,
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  isWatchPage: boolean;
  onCloseMobile: () => void;
}

const MAIN_LINKS = [
  { label: 'Home', href: '/', icon: Home },
  { label: 'Upload Video', href: '/upload', icon: Upload },
  { label: 'Continue Watching', href: '/#continue-watching', icon: History },
];

const TOPIC_LINKS = [
  { label: 'Trending', category: 'all', icon: Flame },
  { label: '1080p HD', category: '1080p', icon: Film },
  { label: 'System Design', category: 'system', icon: Layers },
  { label: 'FFmpeg & HLS', category: 'hls', icon: Cpu },
  { label: 'Redis & DB', category: 'redis', icon: Database },
];

export function Sidebar({ isOpen, isWatchPage, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeCat = searchParams.get('cat') || 'all';

  // On watch pages, YouTube hides the persistent rail and only shows a slide-over drawer when opened
  if (isWatchPage && !isOpen) {
    return null;
  }

  // Mobile / Watch-page overlay drawer
  if (isWatchPage && isOpen) {
    return (
      <div className="fixed inset-0 z-50 flex">
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
          onClick={onCloseMobile}
        />
        <aside className="relative z-10 flex h-full w-60 flex-col bg-[#0f0f0f] px-3 py-3 overflow-y-auto border-r border-white/10">
          <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b border-white/10">
            <span className="text-sm font-bold text-white">Navigation</span>
            <button
              onClick={onCloseMobile}
              className="rounded-full p-1.5 text-zinc-400 hover:bg-[#272727] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <SidebarContent
            pathname={pathname}
            activeCat={activeCat}
            expanded={true}
            onItemClick={onCloseMobile}
          />
        </aside>
      </div>
    );
  }

  return (
    <>
      {/* Mobile Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex h-full w-60 flex-col bg-[#0f0f0f] px-3 py-3 overflow-y-auto">
            <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b border-white/10">
              <span className="text-sm font-bold text-white">StreamBox</span>
              <button
                onClick={onCloseMobile}
                className="rounded-full p-1.5 text-zinc-400 hover:bg-[#272727] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <SidebarContent
              pathname={pathname}
              activeCat={activeCat}
              expanded={true}
              onItemClick={onCloseMobile}
            />
          </aside>
        </div>
      )}

      {/* Desktop Persistent Sidebar (Full or Mini Rail) */}
      <aside
        className={`hidden md:flex shrink-0 flex-col bg-[#0f0f0f] sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto transition-all duration-200 ${
          isOpen ? 'w-60 px-3 py-3' : 'w-[72px] px-1.5 py-2'
        }`}
      >
        <SidebarContent
          pathname={pathname}
          activeCat={activeCat}
          expanded={isOpen}
        />
      </aside>
    </>
  );
}

function SidebarContent({
  pathname,
  activeCat,
  expanded,
  onItemClick,
}: {
  pathname: string;
  activeCat: string;
  expanded: boolean;
  onItemClick?: () => void;
}) {
  if (!expanded) {
    return (
      <div className="flex flex-col gap-1">
        {MAIN_LINKS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.label}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1.5 rounded-xl py-3.5 px-1 text-[10px] font-medium transition-colors ${
                active
                  ? 'bg-[#272727] text-white'
                  : 'text-zinc-300 hover:bg-[#272727]/70 hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-[64px]">{item.label.split(' ')[0]}</span>
            </Link>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {MAIN_LINKS.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href && activeCat === 'all';
        return (
          <Link
            key={item.label}
            href={item.href}
            onClick={onItemClick}
            className={`flex items-center gap-5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? 'bg-[#272727] text-white font-semibold'
                : 'text-zinc-200 hover:bg-[#272727]/80 hover:text-white'
            }`}
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}

      <hr className="my-3 border-white/10" />

      <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
        Explore Topics
      </div>

      {TOPIC_LINKS.map((topic) => {
        const Icon = topic.icon;
        const href = topic.category === 'all' ? '/' : `/?cat=${topic.category}`;
        const active = pathname === '/' && activeCat === topic.category;
        return (
          <Link
            key={topic.category}
            href={href}
            onClick={onItemClick}
            className={`flex items-center gap-5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? 'bg-[#272727] text-white font-semibold'
                : 'text-zinc-300 hover:bg-[#272727]/80 hover:text-white'
            }`}
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span className="truncate">{topic.label}</span>
          </Link>
        );
      })}

      <hr className="my-3 border-white/10" />

      <div className="px-3 py-2 text-[11px] leading-relaxed text-zinc-500">
        <p className="font-semibold text-zinc-400 mb-1">StreamBox Engine</p>
        <p>Direct S3 • BullMQ Worker • FFmpeg ABR • Redis Keyset</p>
      </div>
    </div>
  );
}
