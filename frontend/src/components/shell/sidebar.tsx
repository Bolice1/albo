"use client";

import { qk, useFeatures, useMe } from "@/lib/api/hooks";
import type { FeatureFlags } from "@/lib/api/types";
import { auth } from "@/lib/auth/auth";
import { cn } from "@/lib/format";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  ClipboardList,
  FileText,
  FlaskConical,
  HeartPulse,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Settings,
  ShieldCheck,
  SmilePlus,
  Stethoscope,
  Watch,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";

type Icon = React.ComponentType<{ className?: string }>;

interface NavItem {
  href: string;
  label: string;
  icon: Icon;
  flag?: keyof FeatureFlags;
}

interface NavGroup {
  id: string;
  label: string;
  icon: Icon;
  items: NavItem[];
}

type NavEntry = NavItem | NavGroup;
const isGroup = (e: NavEntry): e is NavGroup => "items" in e;

/** Citizen navigation — strictly citizen preventive-health workspace (no provider tools mixed in). */
const CITIZEN_NAV: NavEntry[] = [
  { href: "/dashboard", label: "Wellbeing", icon: LayoutGrid },
  {
    id: "health",
    label: "My health",
    icon: HeartPulse,
    items: [
      { href: "/health-inputs", label: "Health inputs", icon: HeartPulse },
      { href: "/risk", label: "Risk indicators", icon: BarChart3 },
      { href: "/check-ins", label: "Check-ins", icon: SmilePlus, flag: "checkins" },
    ],
  },
  {
    id: "care",
    label: "Care",
    icon: MapPin,
    items: [
      { href: "/care", label: "Find care", icon: MapPin },
      { href: "/regional-health", label: "Regional health", icon: MapIcon, flag: "later_previews" },
      { href: "/referrals", label: "Referrals & visits", icon: ClipboardList },
      { href: "/consultations", label: "Consultations", icon: Stethoscope, flag: "consultations" },
    ],
  },
  { href: "/assistant", label: "Albo assistant", icon: MessageCircle, flag: "assistant" },
  { href: "/reports", label: "Reports", icon: FileText },
  {
    id: "later",
    label: "Coming later",
    icon: FlaskConical,
    items: [
      { href: "/devices", label: "Devices", icon: Watch, flag: "later_previews" },
    ],
  },
];

/** Healthcare provider navigation — focused clinical & assigned-people workspace. */
const PROVIDER_NAV: NavEntry[] = [
  { href: "/provider", label: "Care Desk", icon: LayoutGrid, flag: "provider_portal" },
  { href: "/regional-health", label: "Regional health", icon: MapIcon, flag: "later_previews" },
  { href: "/consultations", label: "Consultations", icon: Stethoscope, flag: "consultations" },
  { href: "/assistant", label: "Albo assistant", icon: MessageCircle, flag: "assistant" },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

/** Health center / clinic official navigation — staff registration & anonymized batch intake (ADR-022). */
const FACILITY_NAV: NavEntry[] = [
  { href: "/facility", label: "Health center portal", icon: Building2 },
  { href: "/regional-health", label: "Regional health", icon: MapIcon, flag: "later_previews" },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

const CITIZEN_FOOT_NAV: NavEntry[] = [
  {
    id: "settings",
    label: "Settings",
    icon: Settings,
    items: [
      { href: "/settings", label: "Profile & account", icon: Settings },
      { href: "/settings/consent", label: "Consent & privacy", icon: ShieldCheck },
      { href: "/settings/notifications", label: "Notifications", icon: Bell },
    ],
  },
  { href: "/support", label: "Support", icon: LifeBuoy },
];

const PROVIDER_FOOT_NAV: NavEntry[] = [
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/support", label: "Support", icon: LifeBuoy },
];

export function AlboMark({ className }: { className?: string }) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 40 36"
      fill="none"
      aria-hidden
      className={cn("h-7 w-auto", className)}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="32" x2="36" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="55%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      {/* Iconic Albo swoosh "A" with transparent background */}
      <path
        d="M6.5 29.5C4.6 29.5 3.4 27.6 4.2 25.8L14.8 5.2C16.2 2.5 20.1 2.5 21.5 5.2L31.4 24.4C31.9 25.4 30.8 26.4 29.9 25.8C26.2 23.3 21.6 22.8 17.2 24.6C13.8 26.0 10.6 29.5 6.5 29.5ZM18.1 10.6L12.6 21.3C16.1 19.6 20.1 19.2 23.7 20.2L18.1 10.6Z"
        fill={`url(#${gradId})`}
      />
      {/* Signature Albo dot */}
      <circle cx="31.5" cy="29.5" r="4.2" fill={`url(#${gradId})`} />
    </svg>
  );
}

export function Logo({ className, href = "/dashboard" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-ink",
        className,
      )}
    >
      <AlboMark className="transition-transform duration-300 group-hover:scale-105" />
      <span>Albo</span>
    </Link>
  );
}

const itemClass =
  "relative flex items-center gap-3 px-4 py-2 text-sm text-muted transition-colors duration-200 hover:text-ink";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const { data: features } = useFeatures();
  const { data: me } = useMe();
  const isFacilityWorkspace = Boolean(me?.roles.includes("facility_user") && !me?.roles.includes("citizen"));
  const isProviderWorkspace = Boolean(me?.roles.includes("provider") && !me?.roles.includes("citizen"));

  const isActive = (href: string) =>
    href === "/settings" ? pathname === "/settings" : pathname === href || pathname.startsWith(`${href}/`);

  const allowed = (i: NavItem) => !i.flag || !!features?.[i.flag];
  const filter = (entries: NavEntry[]) =>
    entries
      .map((e) => (isGroup(e) ? { ...e, items: e.items.filter(allowed) } : e))
      .filter((e) => (isGroup(e) ? e.items.length > 0 : allowed(e)));

  const main = filter(isFacilityWorkspace ? FACILITY_NAV : isProviderWorkspace ? PROVIDER_NAV : CITIZEN_NAV);
  const foot = filter(isFacilityWorkspace || isProviderWorkspace ? PROVIDER_FOOT_NAV : CITIZEN_FOOT_NAV);
  const activeGroup =
    [...main, ...foot].filter(isGroup).find((g) => g.items.some((i) => isActive(i.href)))?.id ?? null;
  const [open, setOpen] = useState<string | null>(activeGroup);

  // Open the section that contains the current page when navigating.
  useEffect(() => {
    if (activeGroup) setOpen(activeGroup);
  }, [activeGroup]);

  async function onSignOut() {
    onNavigate?.();
    await auth.signOut();
    qc.removeQueries({ queryKey: qk.me });
    router.push("/sign-in");
  }

  const renderLink = (item: NavItem, nested = false) => {
    const active = isActive(item.href);
    const Icon = item.icon;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={cn(
            itemClass,
            nested && "py-1.5 pl-11",
            active && "nav-dock-active font-semibold text-sky-700",
          )}
        >
          {!nested && <Icon className={cn("size-[18px]", active ? "text-sky-600" : "text-muted")} />}
          <span className="flex-1 truncate">{item.label}</span>
        </Link>
      </li>
    );
  };

  const renderEntry = (entry: NavEntry) => {
    if (!isGroup(entry)) return renderLink(entry);
    const expanded = open === entry.id;
    const containsActive = activeGroup === entry.id;
    const Icon = entry.icon;
    const panelId = `nav-group-${entry.id}`;
    return (
      <li key={entry.id}>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setOpen(expanded ? null : entry.id)}
          className={cn(itemClass, "w-full", containsActive && "text-ink")}
        >
          <Icon className={cn("size-[18px]", containsActive ? "text-ink" : "text-muted")} />
          <span className={cn("flex-1 text-left", containsActive && "font-medium")}>{entry.label}</span>
          <ChevronDown className={cn("size-4 transition-transform", expanded && "rotate-180")} aria-hidden />
        </button>
        <div
          id={panelId}
          className={cn("grid transition-[grid-template-rows] duration-200", expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
        >
          <ul className={cn("space-y-0.5 pt-0.5", expanded ? "overflow-visible" : "overflow-hidden")} inert={!expanded}>
            {entry.items.map((i) => renderLink(i, true))}
          </ul>
        </div>
      </li>
    );
  };

  return (
    <nav aria-label="Main" className="flex h-full flex-col px-4 py-6">
      <div className="mb-6 flex items-center justify-between px-3">
        <Logo href={isFacilityWorkspace ? "/facility" : isProviderWorkspace ? "/provider" : "/dashboard"} />
        {(isFacilityWorkspace || isProviderWorkspace) && (
          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-700">
            {isFacilityWorkspace ? "Clinic" : "Provider"}
          </span>
        )}
      </div>
      <ul className="space-y-0.5">{main.map(renderEntry)}</ul>
      <ul className="mt-auto space-y-0.5 pt-4">
        {foot.map(renderEntry)}
        <li>
          <button type="button" onClick={() => void onSignOut()} className={cn(itemClass, "w-full text-left")}>
            <LogOut className="size-[18px]" />
            Log out
          </button>
        </li>
      </ul>
    </nav>
  );
}
