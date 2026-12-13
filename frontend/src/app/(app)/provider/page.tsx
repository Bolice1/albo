"use client";

import { RiskLevelBadge, Skeleton, StateBlock } from "@/components/domain";
import { FeatureGate } from "@/components/domain/gated";
import { Albo3DCube } from "@/components/ui/albo-3d-cube";
import { CountUp } from "@/components/ui/count-up";
import { Dialog } from "@/components/ui/dialog";
import { Button, ButtonLink, Card, CardHeader, Field, inputClass } from "@/components/ui/primitives";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import { Select } from "@/components/ui/select";
import { CareMapIcon, HorizonIcon, IndicatorIcon, ProviderIcon, ReadinessIcon } from "@/components/ui/section-icons";
import { useToast } from "@/components/ui/toast";
import {
  useAreaAdvisories,
  useAssignedCitizens,
  useConsultations,
  useFacilityAreaObservations,
  useMe,
  useRegionalIndicators,
  useSubmitFacilityAreaObservation,
} from "@/lib/api/hooks";
import type { NewFacilityAreaObservation, PreventiveConditionDomain } from "@/lib/api/types";
import { formatDate, relativeTime } from "@/lib/format";
import { ArrowUpRight, MessageCircle, Plus, Search, ShieldCheck, Stethoscope } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const SCOPE_LABEL = { health_inputs: "Inputs", risk_assessments: "Indicators", follow_ups: "Follow-ups" } as const;

export default function ProviderHomePage() {
  const { data: me, isLoading: meLoading } = useMe();
  const hasProviderRole = Boolean(
    me?.roles.some((r) => r === "provider" || r === "community_health_worker" || r === "facility_user"),
  );

  if (meLoading) {
    return <Skeleton className="h-72" />;
  }

  if (me && !hasProviderRole) {
    return (
      <StateBlock
        kind="unauthorized"
        title="Provider access required"
        description="This workspace is reserved for healthcare providers and community health workers. Sign in with a provider account to view assigned people."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <ButtonLink href="/dashboard" variant="secondary" size="sm">
              Back to dashboard
            </ButtonLink>
            <ButtonLink href="/sign-in" variant="accent" size="sm">
              Sign in as provider
            </ButtonLink>
          </div>
        }
        className="border-t border-line py-16"
      />
    );
  }

  return (
    <div className="space-y-6">
      <section className="relative -mx-4 -mt-4 px-5 pb-4 pt-6 sm:-mx-6 sm:px-8 lg:-mx-8 lg:px-10">
        {/* Edgeless atmospheric sky-blue aurora wash dissolving seamlessly to white */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 68% 85% at 78% 35%, rgba(56, 189, 248, 0.22) 0%, rgba(186, 230, 253, 0.14) 45%, rgba(255, 255, 255, 0) 78%), radial-gradient(ellipse 55% 75% at 18% 20%, rgba(14, 165, 233, 0.11) 0%, rgba(255, 255, 255, 0) 72%)",
          }}
        />
        <div className="relative z-10 mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-sky-700">
              <span className="size-1.5 rounded-full bg-low" aria-hidden />
              Verified Healthcare Provider · Consented care only
            </p>
            <h1 className="mt-2 font-[var(--font-display)] text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Welcome back, {me?.display_name ?? "Doctor"}!
            </h1>
            <p className="mt-1.5 text-sm text-ink-soft">
              Review your assigned consenting citizens, check regional preventive advisories, and record follow-ups in one workspace.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <ButtonLink href="/consultations" variant="accent">
                <Stethoscope className="size-4" aria-hidden /> Consultations
              </ButtonLink>
              <ButtonLink href="/regional-health" variant="secondary">
                Regional health <ArrowUpRight className="size-4" aria-hidden />
              </ButtonLink>
              <ButtonLink href="/assistant" variant="secondary">
                <MessageCircle className="size-4" aria-hidden /> Clinical assistant
              </ButtonLink>
            </div>
          </div>
          <Albo3DCube variant="clinic" className="hidden shrink-0 md:grid" />
        </div>
      </section>

      <FeatureGate flag="provider_portal" name="The provider portal">
        <ProviderContent />
      </FeatureGate>
    </div>
  );
}

function ProviderContent() {
  const { data, isLoading, isError } = useAssignedCitizens();
  const { data: advisories } = useAreaAdvisories();
  const { data: consultations } = useConsultations();
  const [q, setQ] = useState("");
  const shown = data?.filter((c) => `${c.display_name} ${c.administrative_area}`.toLowerCase().includes(q.toLowerCase())) ?? [];
  const elevated = data?.filter((c) => c.latest_level === "high" || c.latest_level === "moderate").length ?? 0;
  const limited = data?.filter((c) => c.latest_status !== "complete").length ?? 0;
  const activeAdvisories = advisories?.filter((a) => !a.suppressed && a.advisory_level && a.advisory_level !== "routine").length ?? 0;
  const scheduledVisits = consultations?.filter((c) => c.status === "scheduled" || c.status === "requested").length ?? 0;

  return (
    <>
      <div className="relative">
        <ScrollLine orientation="horizontal" />
        <div className="grid divide-y divide-line py-2 sm:grid-cols-2 lg:grid-cols-4 sm:divide-x sm:divide-y-0">
          <Reveal variant="up" className="py-4 sm:pr-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
              <ProviderIcon className="size-4" /> Assigned people
            </p>
            <p className="mt-2 font-[var(--font-display)] text-3xl font-semibold tracking-tight text-ink">
              {data ? <CountUp value={data.length} /> : "–"}
            </p>
            <p className="mt-1 text-xs text-muted">Active consented panel</p>
          </Reveal>
          <Reveal variant="up" delayMs={60} className="py-4 sm:px-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
              <IndicatorIcon className="size-4" /> Moderate or high
            </p>
            <p className="mt-2 font-[var(--font-display)] text-3xl font-semibold tracking-tight text-ink">
              <CountUp value={elevated} />
            </p>
            <p className="mt-1 text-xs text-muted">{limited} with limited inputs</p>
          </Reveal>
          <Reveal variant="up" delayMs={120} className="py-4 sm:px-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
              <ReadinessIcon className="size-4" /> Upcoming visits
            </p>
            <p className="mt-2 font-[var(--font-display)] text-3xl font-semibold tracking-tight text-ink">
              <CountUp value={scheduledVisits} />
            </p>
            <p className="mt-1 text-xs text-muted">Requested or scheduled</p>
          </Reveal>
          <Reveal variant="up" delayMs={180} className="py-4 sm:pl-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
              <CareMapIcon className="size-4" /> Area advisories
            </p>
            <p className="mt-2 font-[var(--font-display)] text-3xl font-semibold tracking-tight text-ink">
              <CountUp value={activeAdvisories} />
            </p>
            <p className="mt-1 text-xs text-muted">Watch or elevated districts</p>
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

      <ClinicAreaIntakeSection />
    </>
  );
}

const CONDITION_LABELS: Record<PreventiveConditionDomain, string> = {
  malaria_vector_borne: "Malaria / vector-borne symptoms",
  respiratory_air_quality: "Respiratory / air-quality irritation",
  water_hygiene: "Water-borne / hygiene symptoms",
  lifestyle_ncd: "Lifestyle & long-term risk factors",
};

function ClinicAreaIntakeSection() {
  const { data: areas } = useRegionalIndicators();
  const { data: submissions } = useFacilityAreaObservations();
  const submit = useSubmitFacilityAreaObservation();
  const { notify } = useToast();

  const [open, setOpen] = useState(false);
  const [areaCode, setAreaCode] = useState("DD-E");
  const [domain, setDomain] = useState<PreventiveConditionDomain>("malaria_vector_borne");
  const [caseCount, setCaseCount] = useState("6");
  const [facilityName, setFacilityName] = useState("Demo Hills Health Centre");
  const [facilityType, setFacilityType] = useState<NewFacilityAreaObservation["facility_type"]>("health_center");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    submit.mutate(
      {
        area_code: areaCode,
        condition_domain: domain,
        case_count: Number(caseCount) || 1,
        facility_name: facilityName,
        facility_type: facilityType,
      },
      {
        onSuccess: (row) => {
          setOpen(false);
          notify({
            tone: "success",
            title: "Area signal recorded",
            description: `${row.case_count} anonymized ${CONDITION_LABELS[row.condition_domain].toLowerCase()} cases added for ${row.area_name}.`,
          });
        },
        onError: (err) => notify({ tone: "error", title: "Could not submit signal", description: err.message }),
      },
    );
  }

  return (
    <Card>
      <CardHeader
        icon={<HorizonIcon />}
        title="Clinic & institution area signal intake"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/regional-health" variant="ghost" size="sm">
              Regional advisories <ArrowUpRight />
            </ButtonLink>
            <Button size="sm" variant="accent" onClick={() => setOpen(true)}>
              <Plus /> Submit area signal
            </Button>
          </div>
        }
      />
      <p className="mb-4 text-sm text-ink-soft">
        Providers, clinics, hospitals, and pharmacies contribute anonymized area counts. Albo fuses these with de-identified citizen trends and environmental conditions to notify citizens entering elevated-risk areas.
      </p>

      <ul className="divide-y divide-line border-t border-line">
        {submissions?.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">
                {s.area_name} · {CONDITION_LABELS[s.condition_domain]}
              </p>
              <p className="text-xs text-muted">
                {s.facility_name} ({s.facility_type.replace("_", " ")}) · {relativeTime(s.submitted_at)}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">
              +{s.case_count} cases
            </span>
          </li>
        ))}
      </ul>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Submit anonymized area signal"
        description="Contribute de-identified area case counts to update regional environmental-fusion advisories."
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="area-code" label="Administrative area">
              <Select
                id="area-code"
                value={areaCode}
                onChange={setAreaCode}
                options={(areas ?? []).map((a) => ({
                  value: a.area_code,
                  label: `${a.area_name} (${a.area_code})`,
                  hint: a.suppressed ? "k-suppressed" : undefined,
                }))}
              />
            </Field>
            <Field id="condition-domain" label="Preventive condition group">
              <Select
                id="condition-domain"
                value={domain}
                onChange={setDomain}
                options={(Object.entries(CONDITION_LABELS) as [PreventiveConditionDomain, string][]).map(([k, label]) => ({
                  value: k,
                  label,
                }))}
              />
            </Field>
          </div>

          <Field id="facility-name" label="Clinic / institution">
            <input
              id="facility-name"
              className={inputClass}
              value={facilityName}
              onChange={(e) => setFacilityName(e.target.value)}
              required
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="facility-type" label="Institution type">
              <Select
                id="facility-type"
                value={facilityType}
                onChange={setFacilityType}
                options={[
                  { value: "health_center", label: "Health center" },
                  { value: "clinic", label: "Clinic" },
                  { value: "hospital", label: "Hospital" },
                  { value: "pharmacy", label: "Pharmacy" },
                ]}
              />
            </Field>
            <Field id="case-count" label="Observed cases">
              <input
                id="case-count"
                type="number"
                min={1}
                max={500}
                className={inputClass}
                value={caseCount}
                onChange={(e) => setCaseCount(e.target.value)}
                required
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={submit.isPending}>
              <Plus /> {submit.isPending ? "Submitting…" : "Submit signal"}
            </Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}
