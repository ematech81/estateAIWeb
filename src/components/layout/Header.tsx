'use client';

import { ListPropertyLink } from '@/components/agent/ListPropertyLink';
import Link from 'next/link';
import { useState } from 'react';
import { AppBanner } from '@/components/layout/AppBanner';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export function Header() {
  const { isAuthenticated, user } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = [
    { href: '/', label: 'Discover' },
    { href: '/agents', label: 'Agents' },
    { href: '/blog', label: 'Blog' },
    { href: '/help', label: 'Help' },
    ...(isAuthenticated
      ? [
          { href: '/agent/dashboard', label: 'Dashboard' },
          { href: '/agent/upgrade', label: 'Upgrade', highlight: true },
        ]
      : [{ href: '/login', label: 'Sign In' }]),
  ];

  return (
    <>
    <AppBanner />
    <header className="sticky top-0 z-50 w-full border-b border-border-gray-200 bg-surface">
      <div className="container-app flex h-16 items-center justify-between gap-2 md:h-20">
        <Link href="/" className="headline-md flex items-center gap-2 text-primary">
          {/* eslint-disable-next-line @next/next/no-img-element -- small local logo */}
          <img src="/brand/logo.png" alt="EstateAI" className="h-7 w-auto sm:h-9" />
        </Link>

        <nav className="hidden h-full items-center gap-8 md:flex">
          <NavLink href="/" label="Discover" active={pathname === '/'} />
          <NavLink href="/agents" label="Agents" active={pathname?.startsWith('/agents') ?? false} />
          <NavLink href="/blog" label="Blog" active={pathname?.startsWith('/blog') ?? false} />
          <NavLink href="/help" label="Help" active={pathname?.startsWith('/help') ?? false} />
        </nav>

        <div className="flex items-center gap-2 sm:gap-4">
          {isAuthenticated ? (
            <>
              {/* Logout lives on the dashboard now (and in AgentSidebar
                  throughout the agent area) — this marketing header no
                  longer duplicates it. Dashboard/Add-a-listing swap the
                  visibility rule from before too: the filled CTA is always
                  visible (mirrors "List Property" below), the plain link
                  hides on mobile (mirrors "Sign In" below). */}
              <Link
                href="/agent/dashboard"
                className="label-md hidden text-primary transition-opacity hover:opacity-80 md:block"
              >
                Dashboard
              </Link>
              <ListPropertyLink className="btn-primary">Add a listing</ListPropertyLink>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="label-md hidden text-primary transition-opacity hover:opacity-80 md:block"
              >
                Sign In
              </Link>
              <Link href="/register" className="btn-primary">
                List Property
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Menu"
            aria-expanded={menuOpen}
            className="flex items-center p-1 text-primary md:hidden"
          >
            <span className="material-symbols-outlined text-[28px]">{menuOpen ? 'close' : 'menu'}</span>
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav className="flex flex-col border-t border-border-gray-200 bg-surface py-2 md:hidden">
          {menu.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className={
                'highlight' in item
                  ? 'label-md mx-gutter my-2 flex items-center justify-center gap-2 rounded-lg bg-secondary py-3 font-bold text-white'
                  : 'label-md px-gutter py-3 text-primary'
              }
            >
              {'highlight' in item && <span className="material-symbols-outlined text-[18px]">workspace_premium</span>}
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
    </>
  );
}

function NavLink({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      className={
        active
          ? 'label-md flex h-full items-center border-b-2 border-primary pb-1 text-primary'
          : 'label-md flex h-full items-center text-on-surface-variant transition-colors hover:text-primary'
      }
    >
      {label}
    </Link>
  );
}
