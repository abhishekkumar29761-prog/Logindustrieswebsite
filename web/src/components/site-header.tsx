"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, ShoppingCart, UserRound, X } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { CartCount } from "@/components/cart-count";
import { ProductSearch } from "@/components/product-search";
import { primaryLinks } from "@/lib/site-navigation";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

const iconButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-blue-900";

export function SiteHeader() {
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [searchPath, setSearchPath] = useState<string | null>(null);
  const pathname = usePathname();
  // The menu closes automatically when the route changes.
  const menuOpen = openPath === pathname;
  const searchOpen = searchPath === pathname;

  return (
    <header className="sticky top-0 z-50 border-b border-blue-100 bg-white/95 shadow-[0_4px_18px_-16px_rgba(16,43,67,0.5)] backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-8">
        <Link href="/" aria-label="LOG Industries home" className="flex shrink-0 items-center rounded-lg">
          <BrandLogo compact />
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {primaryLinks.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${active ? "bg-blue-50 font-semibold text-blue-900" : "text-slate-600 hover:bg-slate-50 hover:text-blue-800"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            aria-label={searchOpen ? "Close search" : "Search products"}
            aria-expanded={searchOpen}
            onClick={() => { setSearchPath(searchOpen ? null : pathname); setOpenPath(null); }}
            className={`${iconButton} w-11 ${searchOpen ? "bg-blue-50 text-blue-900" : ""}`}
          >
            {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>
          <Link href="/cart" aria-label="Shopping cart" className={`${iconButton} min-w-11 px-3 ${isActive(pathname, "/cart") ? "bg-blue-50 text-blue-900" : ""}`}>
            <span className="relative inline-flex">
              <ShoppingCart className="h-5 w-5" />
              <span className="absolute -right-2.5 -top-2.5"><CartCount /></span>
            </span>
            <span className="hidden sm:inline">Cart</span>
          </Link>
          <Link href="/user" aria-label="Your account" className={`${iconButton} min-w-11 px-3 ${isActive(pathname, "/user") ? "bg-blue-50 text-blue-900" : ""}`}>
            <UserRound className="h-5 w-5" />
            <span className="hidden sm:inline">Account</span>
          </Link>
          <button
            type="button"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => { setOpenPath(menuOpen ? null : pathname); setSearchPath(null); }}
            className={`${iconButton} w-11 lg:hidden`}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {searchOpen && (
        <div className="border-t border-blue-100 bg-white px-4 py-3 shadow-lg sm:px-8">
          <div className="mx-auto max-w-2xl"><ProductSearch autoFocus onNavigate={() => setSearchPath(null)} /></div>
        </div>
      )}
      {menuOpen && (
        <nav id="mobile-navigation" aria-label="Mobile navigation" className="border-t border-blue-100 bg-white px-4 pb-3 pt-1 shadow-lg lg:hidden">
          <ul className="mx-auto flex max-w-7xl flex-col sm:px-4">
            {primaryLinks.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-12 items-center justify-between border-b border-slate-100 text-base font-medium transition last:border-0 ${active ? "font-semibold text-blue-900" : "text-slate-700 hover:text-blue-800"}`}
                  >
                    {item.label}
                    {active && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-cyan-500" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </header>
  );
}
