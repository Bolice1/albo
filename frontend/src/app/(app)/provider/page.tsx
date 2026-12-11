"use client";

import { PageHeader, RiskLevelBadge, Skeleton, StateBlock } from "@/components/domain";
import { FeatureGate, PreviewBanner } from "@/components/domain/gated";
import { CountUp } from "@/components/ui/count-up";
import { Card, inputClass } from "@/components/ui/primitives";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import { IndicatorIcon, ProviderIcon, ReadinessIcon } from "@/components/ui/section-icons";
import { useAssignedCitizens } from "@/lib/api/hooks";
import { formatDate } from "@/lib/format";
import { ArrowUpRight, Search, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const SCOPE_LABEL = { health_inputs: "Inputs", risk_assessments: "Indicators", follow_ups: "Follow-ups" } as const;

export default function ProviderHomePage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Assigned people" description="People you are assigned to support, within the scope they have agreed to share." />
      <FeatureGate flag="provider_portal" name="The provider portal">
        <PreviewBanner>
          You are viewing the provider portal with synthetic people. Access is limited to active assignments and the scopes each person has consented to share.
        </PreviewBanner>
        <ProviderContent />
      </FeatureGate>
    </div>
  );
}

function ProviderContent() {
  const { data, isLoading, isError } = useAssignedCitizens();
  const [q, setQ] = useState("");
  const shown = data?.filter((c) => `${c.display_name} ${c.administrative_area}`.toLowerCase().includes(q.toLowerCase())) ?? [];
  const elevated = data?.filter((c) => c.latest_level === "high" || c.latest_level === "moderate").length ?? 0;
  const limited = data?.filter((c) => c.latest_status !== "complete").length ?? 0;

  return (
    <>
      <div className="relative">
        <ScrollLine orientation="horizontal" />
        <div className="grid divide-y divide-line py-2 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <Reveal variant="up" className="py-4 sm:pr-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
              <ProviderIcon className="size-4" /> Active assignments
            </p>
            <p className="mt-2 font-[var(--font-display)] text-3xl font-semibold tracking-tight text-ink">
              {data ? <CountUp value={data.length} /> : "–"}
            </p>
            <p className="mt-1 text-xs text-muted">Synthetic</p>
          </Reveal>
          <Reveal variant="up" delayMs={70} className="py-4 sm:px-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
              <IndicatorIcon className="size-4" /> Moderate or high
            </p>
            <p className="mt-2 font-[var(--font-display)] text-3xl font-semibold tracking-tight text-ink">
              <CountUp value={elevated} />
            </p>
            <p className="mt-1 text-xs text-muted">Latest indicator</p>
          </Reveal>
          <Reveal variant="up" delayMs={140} className="py-4 sm:pl-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
              <ReadinessIcon className="size-4" /> Limited information
            </p>
            <p className="mt-2 font-[var(--font-display)] text-3xl font-semibold tracking-tight text-ink">
              <CountUp value={limited} />
            </p>
            <p className="mt-1 text-xs text-muted">Inputs missing or old</p>
          </Reveal>
        </div>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <label htmlFor="provider-search" className="sr-only">Search assigned people</label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input id="provider-search" className={`${inputClass} rounded-full pl-10`} placeholder="Search by name or area" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <ShieldCheck className="size-3.5 text-sky-500" aria-hidden /> Every view is recorded in the audit log.
          </p>
        </div>

        {isLoading && <Skeleton className="h-48" />}
        {isError && <StateBlock kind="unavailable" title="Assignments are unavailable" />}
        {data && shown.length === 0 && (
          <StateBlock kind="empty" title="No assigned people" description="People appear here once an administrator assigns them to you and they consent to sharing." />
        )}

        <ul className="divide-y divide-line">
          {shown.map((c, idx) => (
            <li key={c.assignment_id}>
              <Reveal variant="up" delayMs={idx * 55}>
                <Link
                  href={`/provider/${c.citizen_user_id}`}
                  className="group flex flex-wrap items-center justify-between gap-4 py-4 transition-colors hover:bg-sky-50/40"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-semibold text-sky-700">
                      {c.display_name.split(" ").pop()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink group-hover:text-sky-700">{c.display_name}</p>
                      <p className="truncate text-xs text-muted">
                        {c.administrative_area} · Assigned {formatDate(c.starts_at)}{c.ends_at ? ` · until ${formatDate(c.ends_at)}` : ""}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {c.allowed_scopes.map((s) => (
                          <span key={s} className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800">{SCOPE_LABEL[s]}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    {c.latest_status ? (
                      <RiskLevelBadge assessment={{ status: c.latest_status, level: c.latest_level }} />
                    ) : (
                      <span className="text-xs text-muted">No indicator shared</span>
                    )}
                    <ArrowUpRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-sky-600" aria-hidden />
                  </div>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
