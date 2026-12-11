"use client";

import { IconButton } from "@/components/ui/primitives";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useMe, useNotifications } from "@/lib/api/hooks";
import { relativeTime } from "@/lib/format";
import { ArrowUpRight, Bell, ChevronDown, LogOut, Menu, Search, Settings, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const QUICK_LINKS = [
  { href: "/dashboard", label: "Dashboard", keywords: "home overview hub" },
  { href: "/health-inputs?add=1", label: "Add health input", keywords: "log activity sleep tobacco diet" },
  { href: "/health-inputs", label: "My health inputs", keywords: "history lifestyle inputs" },
  { href: "/risk", label: "Risk indicators", keywords: "preventive score assessment" },
  { href: "/care", label: "Find care & providers", keywords: "facilities clinics hospitals doctors" },
  { href: "/referrals", label: "Referrals & visits", keywords: "appointments visits" },
  { href: "/reports", label: "Reports (PDF / HTML / JSON)", keywords: "export download share summary" },
  { href: "/notifications", label: "Notification inbox", keywords: "alerts reminders" },
  { href: "/settings/consent", label: "Consent & privacy", keywords: "permissions data control" },
  { href: "/settings/notifications", label: "Notification settings", keywords: "quiet hours channels email sms" },
  { href: "/settings", label: "Profile & account", keywords: "export delete account" },
];

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const router = useRouter();
  const { data: me } = useMe();
  const { data: notifications } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLFormElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const unread = notifications?.filter((n) => !n.read_at).length ?? 0;

  const trimmed = query.trim().toLowerCase();
  const matches = QUICK_LINKS.filter(
    (item) =>
      !trimmed ||
      item.label.toLowerCase().includes(trimmed) ||
      item.keywords.toLowerCase().includes(trimmed),
  ).slice(0, 6);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      }
      if (e.key === "Escape") {
        setOpen(false);
        setMenuOpen(false);
        setSearchOpen(false);
        searchRef.current?.blur();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) setSearchOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, []);

  const initials = me?.display_name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (matches[0]) {
      router.push(matches[0].href);
      setQuery("");
      setSearchOpen(false);
      searchRef.current?.blur();
    }
  }

  return (
    <header className="flex items-center gap-3 py-3">
      <IconButton label="Open menu" className="lg:hidden" onClick={onOpenMenu}>
        <Menu />
      </IconButton>

      {/* Flat, working quick-jump search */}
      <form ref={searchWrapRef} role="search" className="relative w-full max-w-md" onSubmit={onSearchSubmit}>
        <label htmlFor="global-search" className="sr-only">
          Search Albo
        </label>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          id="global-search"
          ref={searchRef}
          value={query}
          onFocus={() => setSearchOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setSearchOpen(true);
          }}
          placeholder="Jump to inputs, indicators, care, reports…"
          className="h-10 w-full rounded-full border border-line bg-[#f4f8ff] pl-10 pr-14 text-sm text-ink transition-colors placeholder:text-muted focus:border-sky-400 focus:bg-white focus:outline-none"
        />
        <kbd className="pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-white px-1.5 py-0.5 font-mono text-[10px] text-muted sm:block">
          ⌘K
        </kbd>

        {searchOpen && (
          <div className="animate-menu-pop absolute left-0 z-30 mt-2 w-full rounded-2xl border border-line bg-white p-1.5 shadow-[var(--shadow-pop)]">
            {matches.length === 0 ? (
              <p className="px-3 py-3 text-xs text-muted">No matching pages.</p>
            ) : (
              <ul>
                {matches.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => {
                        setQuery("");
                        setSearchOpen(false);
                      }}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-sky-50 hover:text-ink"
                    >
                      <span>{item.label}</span>
                      <ArrowUpRight className="size-3.5 text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </form>

      <div className="ml-auto flex items-center gap-2.5">
        <div className="relative" ref={panelRef}>
          <IconButton
            label={unread ? `Notifications, ${unread} unread` : "Notifications"}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <Bell />
            {unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-sky-500 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
                {unread}
              </span>
            )}
          </IconButton>
          {open && (
            <div className="animate-menu-pop absolute right-0 z-30 mt-2 w-80 rounded-2xl border border-line bg-surface p-2 shadow-[var(--shadow-pop)]">
              <div className="flex items-center justify-between px-3 py-2">
                <p className="text-xs font-medium text-muted">Notifications</p>
                {unread > 0 && (
                  <button type="button" onClick={() => markAll.mutate()} className="text-xs font-medium text-accent-600 hover:underline">
                    Mark all read
                  </button>
                )}
              </div>
              {!notifications?.length && <p className="px-3 py-4 text-sm text-muted">You have no notifications.</p>}
              <ul>
                {notifications?.slice(0, 4).map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => !n.read_at && markRead.mutate(n.id)}
                      className="w-full rounded-xl px-3 py-2.5 text-left hover:bg-surface-muted"
                    >
                      <span className="flex items-center gap-2 text-sm font-medium">
                        {!n.read_at && <span className="size-2 rounded-full bg-accent-500" aria-label="Unread" />}
                        {n.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">{n.body}</span>
                      <span className="mt-1 block text-[11px] text-muted">{relativeTime(n.created_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-1 flex justify-between border-t border-line px-3 pt-2 text-xs font-medium">
                <Link href="/notifications" onClick={() => setOpen(false)} className="py-1 text-ink hover:underline">View all</Link>
                <Link href="/settings/notifications" onClick={() => setOpen(false)} className="py-1 text-muted hover:text-ink">Preferences</Link>
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 transition-colors hover:bg-sky-50"
          >
            <span className="grid size-9 place-items-center rounded-full bg-sky-100 text-xs font-semibold text-sky-700">
              {initials}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block text-sm font-semibold leading-tight text-ink">{me?.display_name ?? "…"}</span>
              <span className="block text-xs text-muted">@{me?.handle ?? ""}</span>
            </span>
            <ChevronDown className="size-4 text-muted" aria-hidden />
          </button>
          {menuOpen && (
            <ul role="menu" className="animate-menu-pop absolute right-0 z-30 mt-2 w-56 rounded-2xl border border-line bg-surface p-2 shadow-[var(--shadow-pop)]">
              {[
                { href: "/settings", label: "Profile & account", icon: UserRound },
                { href: "/settings/consent", label: "Consent & privacy", icon: ShieldCheck },
                { href: "/settings/notifications", label: "Notification settings", icon: Settings },
                { href: "/sign-in", label: "Log out", icon: LogOut },
              ].map(({ href, label, icon: Icon }) => (
                <li key={href} role="none">
                  <Link
                    role="menuitem"
                    href={href}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-soft hover:bg-surface-muted hover:text-ink"
                  >
                    <Icon className="size-4" aria-hidden /> {label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </header>
  );
}
