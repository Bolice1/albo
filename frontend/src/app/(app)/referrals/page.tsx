"use client";

import { PageHeader, Skeleton, StateBlock } from "@/components/domain";
import { ButtonLink } from "@/components/ui/primitives";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import { CareScheduleIcon } from "@/components/ui/section-icons";
import { useReferrals } from "@/lib/api/hooks";
import type { Referral } from "@/lib/api/types";
import { cn, formatDate, relativeTime } from "@/lib/format";
import { Plus } from "lucide-react";

const STATUS: Record<Referral["status"], { label: string; dot: string }> = {
  requested: { label: "Requested", dot: "bg-sky-500" },
  acknowledged: { label: "Acknowledged", dot: "bg-low" },
  accepted: { label: "Accepted", dot: "bg-low" },
  declined: { label: "Declined", dot: "bg-high" },
  completed: { label: "Completed", dot: "bg-neutral" },
  cancelled: { label: "Cancelled", dot: "bg-neutral" },
};

export default function ReferralsPage() {
  const { data, isLoading, isError } = useReferrals();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Referrals & visits"
        description="Contact and referral requests you’ve sent to facilities."
        action={<ButtonLink href="/care" variant="accent"><Plus /> New request</ButtonLink>}
      />
      <section className="relative pt-5">
        <ScrollLine orientation="horizontal" className="absolute inset-x-0 top-0" />
        {isLoading && <Skeleton className="h-40" />}
        {isError && <StateBlock kind="error" title="We couldn't load your requests" />}
        {data?.length === 0 && <StateBlock kind="empty" title="No requests yet" description="Find a facility to send your first request." />}
        <ul className="space-y-3">
          {data?.map((r, idx) => (
            <li key={r.id}>
              <Reveal
                variant="up"
                delayMs={idx * 45}
                className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-white p-4 transition-[border-color,background-color] duration-150 hover:border-sky-300"
              >
                <CareScheduleIcon className="size-6 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{r.reason_category}</p>
                  <p className="truncate text-xs text-muted">{r.facility_name}</p>
                  <p className="mt-1 text-[11px] text-muted">
                    Sent {relativeTime(r.requested_at)}
                    {r.preferred_date && ` · prefers ${formatDate(r.preferred_date, { day: "numeric", month: "short" })}`}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50/80 px-2.5 py-1 text-xs font-semibold text-sky-800">
                  <span className={cn("size-1.5 rounded-full", STATUS[r.status].dot)} aria-hidden />
                  {STATUS[r.status].label}
                </span>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
