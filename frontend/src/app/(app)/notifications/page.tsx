"use client";

import { PageHeader, Skeleton, StateBlock } from "@/components/domain";
import { Button, ButtonLink, Card, Segmented } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/reveal";
import { BellPulseIcon } from "@/components/ui/section-icons";
import { useToast } from "@/components/ui/toast";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from "@/lib/api/hooks";
import type { NotificationItem } from "@/lib/api/types";
import { cn, relativeTime } from "@/lib/format";
import { Bell, CheckCheck, FileText, Info, Settings, ShieldAlert } from "lucide-react";
import { useState } from "react";

const CATEGORY: Record<NotificationItem["category"], { label: string; icon: React.ReactNode; className: string }> = {
  safety: { label: "Safety", icon: <ShieldAlert />, className: "bg-high-bg text-high" },
  reminder: { label: "Reminder", icon: <Bell />, className: "bg-accent-50 text-accent-600" },
  report: { label: "Report", icon: <FileText />, className: "bg-accent-100 text-accent-600" },
  system: { label: "Update", icon: <Info />, className: "bg-neutral-bg text-neutral" },
};

export default function NotificationsPage() {
  const { data, isLoading, isError } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const { notify } = useToast();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const unread = data?.filter((n) => !n.read_at) ?? [];
  const shown = filter === "unread" ? unread : (data ?? []);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description="Reminders and updates about your inputs, indicators, reports and referrals."
        action={
          <div className="flex gap-2">
            <ButtonLink href="/settings/notifications" variant="secondary"><Settings /> Preferences</ButtonLink>
            <Button
              onClick={() =>
                markAll.mutate(undefined, {
                  onSuccess: () => notify({ tone: "success", title: "All notifications marked as read" }),
                })
              }
              disabled={!unread.length || markAll.isPending}
            >
              <CheckCheck /> Mark all read
            </Button>
          </div>
        }
      />
      <Card>
        <div className="mb-4">
          <Segmented
            label="Filter notifications"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: data?.length },
              { value: "unread", label: "Unread", count: unread.length },
            ]}
          />
        </div>
        {isLoading && <Skeleton className="h-60" />}
        {isError && <StateBlock kind="unavailable" title="Notifications are unavailable" description="Please try again shortly." />}
        {!isLoading && !isError && shown.length === 0 && (
          <StateBlock
            kind="empty"
            title={filter === "unread" ? "You're all caught up" : "No notifications yet"}
            description="We'll show reminders and updates here."
          />
        )}
        <ul className="divide-y divide-line">
          {shown.map((n, idx) => {
            const c = CATEGORY[n.category];
            return (
              <li key={n.id}>
                <Reveal
                  variant="up"
                  delayMs={idx * 45}
                  className={cn(
                    "flex items-start gap-3.5 border-l-2 py-4 pl-3.5 pr-2 transition-colors",
                    n.read_at ? "border-transparent" : "border-sky-500 bg-sky-50/40",
                  )}
                >
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-full [&>svg]:size-4", c.className)} aria-hidden>
                    {n.category === "reminder" ? <BellPulseIcon className="size-4" /> : c.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      {n.title}
                      <span className="text-[11px] font-normal text-muted">{c.label}</span>
                      {!n.read_at && <span className="rounded-full bg-sky-500 px-2 py-0.5 text-[10px] font-semibold text-white">New</span>}
                    </p>
                    <p className="mt-0.5 text-sm text-ink-soft">{n.body}</p>
                    <p className="mt-1 text-xs text-muted">{relativeTime(n.created_at)}</p>
                  </div>
                  {!n.read_at && (
                    <Button variant="ghost" size="sm" onClick={() => markRead.mutate(n.id)}>
                      Mark read
                    </Button>
                  )}
                </Reveal>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
