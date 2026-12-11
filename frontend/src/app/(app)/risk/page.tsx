"use client";

import { NotDiagnosisNotice, PageHeader, RiskLevelBadge, RiskLevelIcon, Skeleton, StateBlock } from "@/components/domain";
import { InlineAlert } from "@/components/ui/alert";
import { Button } from "@/components/ui/primitives";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import { IndicatorIcon } from "@/components/ui/section-icons";
import { useToast } from "@/components/ui/toast";
import { useRequestRiskAssessment, useRiskAssessments } from "@/lib/api/hooks";
import { formatDateTime, formatUseCaseLabel } from "@/lib/format";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import Link from "next/link";

export default function RiskListPage() {
  const { data, isLoading, isError } = useRiskAssessments();
  const recalc = useRequestRiskAssessment();
  const { notify } = useToast();

  function onRecalculate() {
    recalc.mutate(undefined, {
      onSuccess: () =>
        notify({
          tone: "success",
          title: "Indicator updated",
          description: "Your latest preventive indicator has been calculated.",
        }),
      onError: (err) =>
        notify({
          tone: "error",
          title: "Recalculation failed",
          description: err.message,
        }),
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Risk indicators"
        description="Explainable preventive indicators calculated from your consented inputs."
        action={
          <Button onClick={onRecalculate} disabled={recalc.isPending}>
            <RefreshCw className={recalc.isPending ? "animate-spin" : undefined} />
            {recalc.isPending ? "Calculating…" : "Recalculate"}
          </Button>
        }
      />
      {recalc.isError && (
        <InlineAlert tone="error" title="Couldn't recalculate indicator">
          {recalc.error.message}
        </InlineAlert>
      )}
      <NotDiagnosisNotice />

      <section className="relative pt-6">
        <ScrollLine orientation="horizontal" className="absolute inset-x-0 top-0" />
        <h2 className="mb-4 inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
          <IndicatorIcon /> Calculation history
        </h2>
        {isLoading && <Skeleton className="h-48" />}
        {isError && <StateBlock kind="error" title="We couldn't load your indicators" />}
        {data?.length === 0 && (
          <StateBlock kind="empty" title="No current indicator available for this use case" description="Add your health inputs, then recalculate." />
        )}
        <ul className="divide-y divide-line">
          {data?.map((a, idx) => (
            <li key={a.id}>
              <Reveal variant="up" delayMs={idx * 55}>
                <Link
                  href={`/risk/${a.id}`}
                  className="group flex flex-wrap items-center justify-between gap-4 py-4 transition-colors hover:bg-sky-50/40"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <RiskLevelIcon assessment={a} />
                    <div className="min-w-0">
                      <h3 className="font-semibold text-ink group-hover:text-sky-700">{formatUseCaseLabel(a.use_case)}</h3>
                      <p className="text-xs text-muted">
                        {formatDateTime(a.calculated_at)} · {a.rule_model_version}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <RiskLevelBadge assessment={a} />
                    <ArrowUpRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-sky-600" aria-hidden />
                  </div>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
