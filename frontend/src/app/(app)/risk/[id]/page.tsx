"use client";

import { NotDiagnosisNotice, RiskLevelBadge, Skeleton, StateBlock } from "@/components/domain";
import { ButtonLink, Card, CardHeader } from "@/components/ui/primitives";
import { IndicatorIcon, LedgerIcon, ReadinessIcon, ShieldConsentIcon } from "@/components/ui/section-icons";
import { useRiskAssessment } from "@/lib/api/hooks";
import { formatDateTime, formatUseCaseLabel } from "@/lib/format";
import { fieldLabel } from "@/lib/health-fields";
import { ArrowDown, ArrowLeft, ArrowUp, MapPin, Minus } from "lucide-react";
import Link from "next/link";
import { use } from "react";

export default function RiskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: a, isLoading, isError } = useRiskAssessment(id);

  return (
    <div className="space-y-5">
      <Link href="/risk" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Risk indicators
      </Link>

      {isLoading && <Skeleton className="h-64" />}
      {isError && <StateBlock kind="unauthorized" title="This indicator isn’t available" description="It may not exist or you may not have access to it." />}

      {a && (
        <>
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-[var(--font-display)] text-3xl font-semibold tracking-tight text-ink">{formatUseCaseLabel(a.use_case)}</h1>
              <p className="mt-1 text-sm text-muted">
                Calculated {formatDateTime(a.calculated_at)} · Rule set {a.rule_model_version}
              </p>
            </div>
            <RiskLevelBadge assessment={a} className="px-3.5 py-1.5 text-sm" />
          </header>

          <Card>
            <p className="text-base leading-relaxed text-ink">
              {a.status === "complete" && a.level !== null
                ? `Albo identified a ${a.level === "high" ? "elevated" : a.level} preventive risk indicator based on the available information.`
                : a.status === "limited"
                  ? "Albo could not calculate this indicator because some required information is missing or out of date. This does not mean your risk is low."
                  : "This indicator could not be calculated right now. This does not mean your risk is low."}
            </p>
            <NotDiagnosisNotice className="mt-4" />
          </Card>

          <div className="grid gap-x-8 gap-y-2 lg:grid-cols-2">
            {a.status === "limited" && a.missing_inputs?.length ? (
              <Card className="lg:col-span-2">
                <CardHeader icon={<ShieldConsentIcon />} title="Information needed" />
                <ul className="flex flex-wrap gap-2">
                  {a.missing_inputs.map((m) => (
                    <li key={m} className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800">{fieldLabel(m)}</li>
                  ))}
                </ul>
                <ButtonLink href="/health-inputs" variant="accent" className="mt-4">Update my inputs</ButtonLink>
              </Card>
            ) : null}

            {a.contributing_factors.length > 0 && (
              <Card>
                <CardHeader icon={<LedgerIcon />} title="Main contributing factors" />
                <ul className="divide-y divide-line">
                  {a.contributing_factors.map((f) => {
                    const Icon = f.direction === "raises" ? ArrowUp : f.direction === "lowers" ? ArrowDown : Minus;
                    return (
                      <li key={f.code} className="flex items-start gap-3 py-3 text-sm">
                        <Icon className="mt-0.5 size-4 shrink-0 text-sky-600" aria-hidden />
                        <span className="text-ink">
                          {f.label}
                          <span className="ml-1.5 text-xs text-muted">
                            ({f.direction === "raises" ? "raises the indicator" : f.direction === "lowers" ? "lowers the indicator" : "neutral"})
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-xs text-muted">Based on: your self-reported lifestyle inputs.</p>
              </Card>
            )}

            <Card>
              <CardHeader icon={<ReadinessIcon />} title="Suggested next steps" />
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-soft">
                {a.recommended_next_steps.map((s) => <li key={s}>{s}</li>)}
              </ul>
              <ButtonLink href="/care" variant="secondary" className="mt-4">
                <MapPin /> Find a health facility
              </ButtonLink>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader icon={<IndicatorIcon />} title="Limitations" />
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-soft">
                {a.limitations.map((l) => <li key={l}>{l}</li>)}
              </ul>
              <p className="mt-4 border-l-[3px] border-high bg-high-bg/60 px-4 py-3 text-sm text-ink">
                If you feel unwell or think you need urgent help, contact a health facility or emergency services right away.
              </p>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
