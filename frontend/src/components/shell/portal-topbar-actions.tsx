"use client";

import { IconButton } from "@/components/ui/primitives";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useMe, useNotifications } from "@/lib/api/hooks";
import { relativeTime } from "@/lib/format";
import { Bell, ChevronDown, LogOut, Settings, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export function PortalTopbarActions({
  settingsHref,
  roleLabel,
  onSignOut,
}: {
  settingsHref: string;
  roleLabel: string;
  onSignOut: () => void | Promise<void>;
}) {
  const { data: me } = useMe();
  const { data: notifications } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const unread = notifications?.filter((n) => !n.read_at).length ?? 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotifOpen(false);
        setMenuOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, []);

  const initials =
    me?.display_name
      .split(" ")
      .map((s) => s[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() ?? "AL";

  return (
    <div className="flex items-center gap-2.5">
      {/* Notifications bell */}
      <div className="relative" ref={notifRef}>
        <IconButton
          label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          aria-expanded={notifOpen}
          onClick={() => setNotifOpen((o) => !o)}
        >
          <Bell />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-sky-500 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
              {unread}
            </span>
          )}
        </IconButton>

        {notifOpen && (
          <div className="animate-menu-pop absolute right-0 z-40 mt-2 w-80 rounded-2xl border border-line bg-white p-2 shadow-[var(--shadow-pop)]">
            <div className="flex items-center justify-between px-3 py-2">
              <p className="text-xs font-semibold text-ink">Notifications</p>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => markAll.mutate()}
                  className="text-xs font-medium text-sky-600 hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            {!notifications?.length && (
              <p className="px-3 py-4 text-sm text-muted">You have no notifications.</p>
            )}
            <ul>
              {notifications?.slice(0, 4).map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => !n.read_at && markRead.mutate(n.id)}
                    className="w-full rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-sky-50/70"
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-ink">
                      {!n.read_at && <span className="size-2 rounded-full bg-sky-500" aria-label="Unread" />}
                      {n.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">{n.body}</span>
                    <span className="mt-1 block text-[11px] text-muted">{relativeTime(n.created_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-1 flex justify-between border-t border-line px-3 pt-2 text-xs font-medium">
              <Link href={settingsHref} onClick={() => setNotifOpen(false)} className="py-1 text-sky-700 hover:underline">
                Notification preferences
              </Link>
              <span className="py-1 text-muted">{roleLabel}</span>
            </div>
          </div>
        )}
      </div>

      {/* Account dropdown */}
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
          className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 transition-colors hover:bg-sky-50"
        >
          <span className="grid size-8 place-items-center rounded-full bg-sky-100 text-xs font-semibold text-sky-700">
            {initials}
          </span>
          <span className="hidden text-left sm:block">
            <span className="block text-xs font-semibold leading-tight text-ink">{me?.display_name ?? "…"}</span>
            <span className="block text-[11px] leading-tight text-muted">@{me?.handle ?? ""}</span>
          </span>
          <ChevronDown className="size-4 text-muted" aria-hidden />
        </button>

        {menuOpen && (
          <ul
            role="menu"
            className="animate-menu-pop absolute right-0 z-40 mt-2 w-56 rounded-2xl border border-line bg-white p-2 shadow-[var(--shadow-pop)]"
          >
            <li role="none" className="border-b border-line px-3 py-2 mb-1">
              <p className="text-xs font-semibold text-ink">{me?.display_name}</p>
              <p className="text-[11px] text-muted">{roleLabel}</p>
            </li>
            <li role="none">
              <Link
                role="menuitem"
                href={settingsHref}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-sky-50 hover:text-ink"
              >
                <Settings className="size-4 text-sky-600" aria-hidden /> Settings &amp; preferences
              </Link>
            </li>
            <li role="none">
              <Link
                role="menuitem"
                href={settingsHref}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-sky-50 hover:text-ink"
              >
                <ShieldCheck className="size-4 text-sky-600" aria-hidden /> Security &amp; privacy
              </Link>
            </li>
            <li role="none" className="mt-1 border-t border-line pt-1">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  void onSignOut();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-sky-50 hover:text-ink"
              >
                <LogOut className="size-4 text-muted" aria-hidden /> Log out
              </button>
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
