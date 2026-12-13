"use client";

import { QuickJumpSearch } from "@/components/shell/quick-jump";
import { IconButton } from "@/components/ui/primitives";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useMe, useNotifications } from "@/lib/api/hooks";
import { auth } from "@/lib/auth/auth";
import { relativeTime } from "@/lib/format";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, ChevronDown, LogOut, Menu, Settings, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const CITIZEN_QUICK_LINKS = [
  { href: "/dashboard", label: "Wellbeing", keywords: "home overview dashboard hub" },
  { href: "/health-inputs?add=1", label: "Add health input", keywords: "log activity sleep tobacco diet" },
  { href: "/health-inputs", label: "My health inputs", keywords: "history lifestyle inputs" },
  { href: "/risk", label: "Risk indicators", keywords: "preventive score assessment" },
  { href: "/care", label: "Find care & providers", keywords: "facilities clinics hospitals doctors" },
  { href: "/regional-health", label: "Regional health & advisories", keywords: "area map advisories environment disease alerts" },
  { href: "/referrals", label: "Referrals & visits", keywords: "appointments visits" },
  { href: "/assistant", label: "Albo assistant", keywords: "ai chat health guidance" },
  { href: "/reports", label: "Reports (PDF / HTML / JSON)", keywords: "export download share summary" },
  { href: "/notifications", label: "Notification inbox", keywords: "alerts reminders" },
  { href: "/settings/consent", label: "Consent & privacy", keywords: "permissions data control" },
  { href: "/settings/notifications", label: "Notification settings", keywords: "quiet hours channels email sms" },
  { href: "/settings", label: "Profile & account", keywords: "export delete account" },
];

const PROVIDER_QUICK_LINKS = [
  { href: "/provider", label: "Care Desk", keywords: "dashboard citizens patients panel assigned" },
  { href: "/regional-health", label: "Regional health & advisories", keywords: "area map advisories environment clinic intake" },
  { href: "/consultations", label: "Consultations", keywords: "visits appointments schedule" },
  { href: "/assistant", label: "Albo clinical assistant", keywords: "ai chat guidance checklist" },
  { href: "/notifications", label: "Notification inbox", keywords: "alerts updates" },
  { href: "/settings", label: "Profile & account", keywords: "settings account" },
  { href: "/support", label: "Support", keywords: "help urgent" },
];

const FACILITY_QUICK_LINKS = [
  { href: "/facility", label: "Clinic Hub", keywords: "clinic hospital dashboard staff doctors nurses csv upload" },
  { href: "/regional-health", label: "Regional health & advisories", keywords: "area map advisories environment disease alerts" },
  { href: "/notifications", label: "Notification inbox", keywords: "alerts updates" },
  { href: "/settings", label: "Profile & account", keywords: "settings account" },
];

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const { data: notifications } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const unread = notifications?.filter((n) => !n.read_at).length ?? 0;

  async function onSignOut() {
    setMenuOpen(false);
    await auth.signOut();
    qc.clear();
    router.push("/sign-in");
  }

  const isFacilityWorkspace = Boolean(me?.roles.includes("facility_user") && !me?.roles.includes("citizen"));
  const isProviderWorkspace = Boolean(me?.roles.includes("provider") && !me?.roles.includes("citizen"));
  const quickLinks = isFacilityWorkspace
    ? FACILITY_QUICK_LINKS
    : isProviderWorkspace
      ? PROVIDER_QUICK_LINKS
      : CITIZEN_QUICK_LINKS;
  const searchPlaceholder = isFacilityWorkspace
    ? "Jump to staff, activity, CSV upload, advisories…"
    : isProviderWorkspace
      ? "Jump to patients, regional health, consultations…"
      : "Jump to inputs, indicators, care, reports…";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setMenuOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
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

  return (
    <header className="flex items-center gap-3 py-3">
      <IconButton label="Open menu" className="lg:hidden" onClick={onOpenMenu}>
        <Menu />
      </IconButton>

      <QuickJumpSearch items={quickLinks} placeholder={searchPlaceholder} />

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
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void onSignOut()}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-ink-soft hover:bg-surface-muted hover:text-ink"
                >
                  <LogOut className="size-4" aria-hidden /> Log out
                </button>
              </li>
            </ul>
          )}
        </div>
      </div>
    </header>
  );
}
