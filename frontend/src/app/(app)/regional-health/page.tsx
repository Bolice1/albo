"use client";

import { PageHeader, Skeleton } from "@/components/domain";
import { FeatureGate } from "@/components/domain/gated";
import { Button, ButtonLink, Card, CardHeader } from "@/components/ui/primitives";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import { BellPulseIcon, CareMapIcon, HorizonIcon, IndicatorIcon, ShieldConsentIcon } from "@/components/ui/section-icons";
import { useToast } from "@/components/ui/toast";
import { useAreaAdvisories, useCheckAreaEntryAdvisory, useRegionalIndicators } from "@/lib/api/hooks";
import type { AreaPreventiveAdvisory, RegionalIndicator } from "@/lib/api/types";
import { cn, relativeTime } from "@/lib/format";
import { ArrowUpRight, EyeOff, Map as MapIcon, Navigation } from "lucide-react";
import { useMemo, useState } from "react";

export default function RegionalHealthPage() {
  return (
    <div className="space-y-6 overflow-x-clip">
      <PageHeader
        title="Regional health & area advisories"
        description="De-identified area trends fused with clinic signals and environmental conditions."
      />
      <FeatureGate flag="later_previews" name="The regional health map">
        <RegionalContent />
      </FeatureGate>
    </div>
  );
}

const band = (share: number) =>
  share >= 0.25
    ? { label: "Elevated", dot: "bg-sky-600", ring: "ring-sky-200" }
    : share >= 0.15
      ? { label: "Watch", dot: "bg-sky-400", ring: "ring-sky-100" }
      : { label: "Routine", dot: "bg-sky-200", ring: "ring-sky-50" };

const ADVISORY_BADGE: Record<NonNullable<AreaPreventiveAdvisory["advisory_level"]>, { label: string; className: string }> = {
  elevated: { label: "Elevated advisory", className: "bg-sky-600 text-white" },
  watch: { label: "Preventive watch", className: "bg-sky-100 text-sky-800" },
  routine: { label: "Routine", className: "bg-low-bg text-low" },
};

function RegionalContent() {
  const { data, isLoading } = useRegionalIndicators();
  const { data: advisories } = useAreaAdvisories();
  const checkEntry = useCheckAreaEntryAdvisory();
  const { notify } = useToast();
  const [selected, setSelected] = useState<string>(
    process.env.NEXT_PUBLIC_API_MODE === "live" ? "RW-01-GASABO" : "DD-E",
  );

  const points = useMemo(() => {
    if (!data?.length) return [];
    const lats = data.map((d) => d.location.lat);
    const lngs = data.map((d) => d.location.lng);
    const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
    return data.map((d) => ({
      ...d,
      x: 15 + ((d.location.lng - minLng) / (maxLng - minLng || 1)) * 70,
      y: 15 + ((maxLat - d.location.lat) / (maxLat - minLat || 1)) * 70,
    }));
  }, [data]);

  const activeAdvisory = advisories?.find((a) => a.area_code === selected) ?? advisories?.[0] ?? null;

  function onSimulateAreaEntry(areaCode: string) {
    checkEntry.mutate(areaCode, {
      onSuccess: (res) => {
        if (res.consent_required) {
          notify({
            tone: "info",
            title: "Environmental consent required",
            description: "Enable environmental_context consent in Settings → Consent to receive area-entry advisories.",
          });
          return;
        }
        if (res.notified && res.advisory) {
          notify({
            tone: "info",
            title: `Area advisory: ${res.advisory.area_name}`,
            description: `${res.advisory.headline}. Notification added to your inbox with preventive precautions.`,
          });
        } else {
          notify({
            tone: "success",
            title: "No active advisory for this area",
            description: res.advisory?.suppressed
              ? "This area is suppressed for k-anonymity privacy."
              : "Conditions are currently routine.",
          });
        }
      },
    });
  }

  return (
    <div className="space-y-8">
      <div className="relative grid gap-8 pt-6 lg:grid-cols-[1fr_1.35fr]">
        <ScrollLine orientation="horizontal" className="absolute inset-x-0 top-0" />
        <Reveal variant="left">
          <h2 className="mb-3 inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
            <CareMapIcon /> Administrative areas (k-anonymized)
          </h2>
          {isLoading && <Skeleton className="h-48" />}
          <ul className="divide-y divide-line border-t border-line">
            {data?.map((d) => (
              <AreaRow key={d.area_code} area={d} active={selected === d.area_code} onSelect={() => setSelected(d.area_code)} />
            ))}
          </ul>
          <p className="mt-4 text-[11px] text-muted">
            Indicators describe de-identified area groups, never individuals, and are not diagnoses. Areas below the privacy threshold are hidden.
          </p>
        </Reveal>

        <Reveal
          variant="right"
          delayMs={80}
          className="relative min-h-[380px] overflow-hidden border border-line bg-[#f8fbff]"
        >
          <div
            aria-label="Regional map (visual only; the list is the accessible alternative)"
            className="absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                "linear-gradient(var(--color-line) 1px, transparent 1px), linear-gradient(90deg, var(--color-line) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />
          <p className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-ink-soft">
            <MapIcon className="size-3.5 text-sky-500" aria-hidden /> Coarse administrative grid
          </p>
          {points.map((p) => {
            const b = p.elevated_share !== null ? band(p.elevated_share) : null;
            const size = p.elevated_share !== null ? 46 + p.elevated_share * 155 : 46;
            return (
              <button
                key={p.area_code}
                type="button"
                aria-hidden
                tabIndex={-1}
                onClick={() => setSelected(p.area_code)}
                className={cn(
                  "absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-xs font-semibold ring-8 transition-all duration-300",
                  b ? cn(b.dot, b.ring, "text-white") : "bg-sky-50 text-muted ring-white",
                  selected === p.area_code && "scale-110 ring-sky-300/70",
                )}
                style={{ left: `${p.x}%`, top: `${p.y}%`, width: size, height: size }}
              >
                {p.suppressed ? <EyeOff className="size-4" /> : `${Math.round((p.elevated_share ?? 0) * 100)}%`}
              </button>
            );
          })}
          <div className="absolute bottom-4 right-4 flex gap-3 rounded-full border border-line bg-white px-3 py-1 text-[11px] text-muted" aria-hidden>
            {["Routine", "Watch", "Elevated"].map((l, i) => (
              <span key={l} className="flex items-center gap-1.5">
                <span className={cn("size-2.5 rounded-full", ["bg-sky-200", "bg-sky-400", "bg-sky-600"][i])} /> {l}
              </span>
            ))}
          </div>
        </Reveal>
      </div>

      {/* Environmental + Aggregated Patient & Clinic Signal Fusion Advisory (FR-041, FR-042) */}
      {activeAdvisory && (
        <Card>
          <CardHeader
            icon={<HorizonIcon />}
            title={`Area preventive fusion: ${activeAdvisory.area_name}`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                {activeAdvisory.advisory_level && (
                  <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", ADVISORY_BADGE[activeAdvisory.advisory_level].className)}>
                    {ADVISORY_BADGE[activeAdvisory.advisory_level].label}
                  </span>
                )}
                <Button
                  size="sm"
                  variant="accent"
                  disabled={checkEntry.isPending}
                  onClick={() => onSimulateAreaEntry(activeAdvisory.area_code)}
                >
                  <Navigation className="size-3.5" />
                  {checkEntry.isPending ? "Checking area…" : "Simulate entering this area"}
                </Button>
              </div>
            }
          />

          {activeAdvisory.suppressed ? (
            <div className="border-l-[3px] border-sky-300 bg-sky-50/40 px-4 py-3 text-sm text-ink-soft">
              <p className="font-semibold text-ink">{activeAdvisory.headline}</p>
              <p className="mt-1">{activeAdvisory.disclaimer}</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <h3 className="font-[var(--font-display)] text-xl font-semibold text-ink">{activeAdvisory.headline}</h3>
                <p className="mt-1 text-xs text-muted">
                  Updated {relativeTime(activeAdvisory.updated_at)} · {activeAdvisory.rule_model_version}
                </p>
              </div>

              <div className="grid gap-6 border-y border-line py-5 md:grid-cols-3 md:divide-x md:divide-line">
                <div className="md:pr-5">
                  <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
                    <IndicatorIcon className="size-4" /> Citizen area average (de-identified)
                  </p>
                  <p className="mt-2 text-sm text-ink">{activeAdvisory.citizen_signal_summary}</p>
                </div>
                <div className="md:px-5">
                  <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
                    <ShieldConsentIcon className="size-4" /> Provider &amp; clinic signals
                  </p>
                  <p className="mt-2 font-[var(--font-display)] text-2xl font-semibold text-ink">
                    {activeAdvisory.provider_institution_count}
                    <span className="ml-1.5 text-xs font-normal text-muted">anonymized reports</span>
                  </p>
                </div>
                <div className="md:pl-5">
                  <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
                    <HorizonIcon className="size-4" /> Environmental condition driver
                  </p>
                  <p className="mt-2 text-sm text-ink">{activeAdvisory.environmental_driver}</p>
                </div>
              </div>

              {activeAdvisory.precautions.length > 0 && (
                <div>
                  <p className="mb-2.5 inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
                    <BellPulseIcon className="size-4" /> Preventive precautions for citizens in this area
                  </p>
                  <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-soft">
                    {activeAdvisory.precautions.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-sky-400 bg-sky-50/50 px-4 py-3 text-xs text-ink-soft">
                <span>{activeAdvisory.disclaimer}</span>
                <ButtonLink href="/care" variant="ghost" size="sm">
                  Find verified clinics nearby <ArrowUpRight />
                </ButtonLink>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function AreaRow({ area, active, onSelect }: { area: RegionalIndicator; active: boolean; onSelect: () => void }) {
  const b = area.elevated_share !== null ? band(area.elevated_share) : null;
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        className={cn(
          "flex w-full items-center gap-3 border-l-2 py-3.5 pl-3 pr-2 text-left transition-all duration-200",
          active ? "border-sky-500 bg-sky-50/70" : "border-transparent hover:border-sky-200 hover:bg-sky-50/30",
        )}
      >
        <span className={cn("size-3 shrink-0 rounded-full", b ? b.dot : "bg-sky-200")} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{area.area_name}</span>
          <span className="block text-xs text-muted">
            {area.area_code} · pop. {area.population_band}
          </span>
        </span>
        <span className="shrink-0 text-right text-xs font-semibold text-ink-soft">
          {area.suppressed ? (
            <span className="inline-flex items-center gap-1 text-muted">
              <EyeOff className="size-3.5" aria-hidden /> Hidden
            </span>
          ) : (
            `${Math.round((area.elevated_share ?? 0) * 100)}%`
          )}
        </span>
      </button>
    </li>
  );
}
