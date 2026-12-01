'use client';

import { useState, Suspense } from 'react';
import { usePathname } from 'next/navigation';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

function ShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isWatchPage = pathname?.startsWith('/watch/') ?? false;
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [watchDrawerOpen, setWatchDrawerOpen] = useState(false);

  const handleToggle = () => {
    if (isWatchPage) {
      setWatchDrawerOpen((prev) => !prev);
    } else {
      setSidebarOpen((prev) => !prev);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-[#f1f1f1] flex flex-col">
      <Navbar onToggleSidebar={handleToggle} />

      <div className="flex flex-1">
        <Sidebar
          isOpen={isWatchPage ? watchDrawerOpen : sidebarOpen}
          isWatchPage={isWatchPage}
          onCloseMobile={() =>
            isWatchPage ? setWatchDrawerOpen(false) : setSidebarOpen(false)
          }
        />

        <main
          className={`flex-1 min-w-0 ${
            isWatchPage
              ? 'px-4 py-4 md:px-6 lg:px-10 max-w-[1700px] mx-auto w-full'
              : 'px-4 py-4 md:px-6 w-full'
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0f0f0f]" />}>
      <ShellInner>{children}</ShellInner>
    </Suspense>
  );
}
