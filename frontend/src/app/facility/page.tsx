"use client";

import { PageHeader, Skeleton } from "@/components/domain";
import { PortalSettingsPanel } from "@/components/shell/portal-settings-panel";
import { RoleAssistantWorkspace } from "@/components/shell/role-assistant-workspace";
import { Albo3DCube } from "@/components/ui/albo-3d-cube";
import { CountUp } from "@/components/ui/count-up";
import { Dialog } from "@/components/ui/dialog";
import { Button, ButtonLink, Card, CardHeader, Field, inputClass } from "@/components/ui/primitives";
import { Select } from "@/components/ui/select";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import {
  CadenceIcon,
  CareMapIcon,
  HorizonIcon,
  ProviderIcon,
  ReportsIcon,
  ShieldConsentIcon,
} from "@/components/ui/section-icons";
import { useToast } from "@/components/ui/toast";
import {
  useAreaAdvisories,
  useFacilityAreaObservations,
  useFacilityCheckInCode,
  useFacilityStaffActivity,
  useOrganizationProviders,
  useRegionalIndicators,
  useRegisterOrganizationProvider,
  useSubmitFacilityAreaObservation,
  useToggleOrganizationProviderStatus,
  useUploadFacilityAreaCsvBatch,
} from "@/lib/api/hooks";
import type {
  AreaPreventiveAdvisory,
  FacilityAreaObservation,
  NewFacilityAreaObservation,
  PreventiveConditionDomain,
  RegisteredProviderResult,
} from "@/lib/api/types";
import { registerDynamicMockProvider } from "@/lib/auth/auth";
import { cn, formatDate, relativeTime } from "@/lib/format";
import { ArrowUpRight, Check, Copy, Download, EyeOff, FileSpreadsheet, KeyRound, Plus, QrCode, Search, ShieldCheck, Upload } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";

type FacilityTab = "overview" | "staff" | "activity" | "upload" | "report" | "advisories" | "assistant" | "settings";

const IS_LIVE_API = process.env.NEXT_PUBLIC_API_MODE === "live";

const SAMPLE_CSV = IS_LIVE_API
  ? [
      "area_code,condition_domain,case_count",
      "RW-01-GASABO,malaria_vector_borne,8",
      "RW-01-NYARUGENGE,respiratory_air_quality,5",
      "RW-01-KICUKIRO,water_hygiene,4",
    ].join("\n")
  : [
      "area_code,condition_domain,case_count",
      "DD-E,malaria_vector_borne,8",
      "DD-N,respiratory_air_quality,5",
      "DD-S,water_hygiene,4",
    ].join("\n");

const DOMAIN_LABEL: Record<PreventiveConditionDomain, string> = {
  malaria_vector_borne: "Malaria / vector-borne",
  respiratory_air_quality: "Respiratory / air-quality",
  water_hygiene: "Water & hygiene",
  lifestyle_ncd: "Lifestyle & NCD",
};

const ADVISORY_BADGE: Record<NonNullable<AreaPreventiveAdvisory["advisory_level"]>, { label: string; className: string }> = {
  elevated: { label: "Elevated advisory", className: "bg-sky-600 text-white" },
  watch: { label: "Preventive watch", className: "bg-sky-100 text-sky-800" },
  routine: { label: "Routine", className: "bg-low-bg text-low" },
};

const TAB_HEADER: Record<FacilityTab, { title: string; description: string }> = {
  overview: {
    title: "Clinic Hub",
    description: "Demo Hills Health Centre — manage doctors & nurses, upload anonymized area data, and track regional advisories.",
  },
  staff: {
    title: "Doctors, nurses & CHWs",
    description: "Register and manage healthcare providers belonging strictly to your organization.",
  },
  activity: {
    title: "Staff activity monitor",
    description: "Metadata-only operational oversight of your organization's doctors, nurses, and CHWs (zero patient health details exposed).",
  },
  upload: {
    title: "Batch spreadsheet / CSV upload",
    description: "Upload anonymized Excel-exported CSV counts (area_code, condition_domain, case_count) to fuse with environmental conditions.",
  },
  report: {
    title: "Single area signal intake",
    description: "Submit an anonymized syndromic or preventive case count for an administrative area.",
  },
  advisories: {
    title: "Live regional preventive advisories",
    description: "See how your clinic's de-identified reports combine with citizen averages and environmental conditions.",
  },
  assistant: {
    title: "Albo clinic assistant",
    description: "Full-screen operations assistant for anonymized CSV uploads, staff management, and district advisories.",
  },
  settings: {
    title: "Settings & preferences",
    description: "Manage your clinic official profile, password, notification digests, and organization privacy boundary.",
  },
};

export default function FacilityDashboardPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <FacilityDashboardView />
    </Suspense>
  );
}

function FacilityDashboardView() {
  const params = useSearchParams();
  const rawTab = params.get("tab") ?? "overview";
  const tab: FacilityTab =
    rawTab === "staff" ||
    rawTab === "activity" ||
    rawTab === "upload" ||
    rawTab === "report" ||
    rawTab === "advisories" ||
    rawTab === "assistant" ||
    rawTab === "settings"
      ? rawTab
      : "overview";

  const { data: staff, isLoading: staffLoading } = useOrganizationProviders();
  const { data: staffActivity, isLoading: activityLoading } = useFacilityStaffActivity();
  const { data: checkInProfile } = useFacilityCheckInCode();
  const { data: submissions } = useFacilityAreaObservations();
  const { data: advisories } = useAreaAdvisories();
  const { data: areas } = useRegionalIndicators();
  const registerStaff = useRegisterOrganizationProvider();
  const toggleStaff = useToggleOrganizationProviderStatus();
  const uploadCsv = useUploadFacilityAreaCsvBatch();
  const submitSingle = useSubmitFacilityAreaObservation();
  const { notify } = useToast();

  // Popup dialogs
  const [registerOpen, setRegisterOpen] = useState(false);
  const [singleReportOpen, setSingleReportOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Staff registration state
  const [staffSearch, setStaffSearch] = useState("");
  const [activityFilter, setActivityFilter] = useState<"all" | "allowed" | "denied">("all");
  const [displayName, setDisplayName] = useState("");
  const [handle, setHandle] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"provider" | "community_health_worker">("provider");
  const [specialty, setSpecialty] = useState("General Preventive Care");
  const [issuedCreds, setIssuedCreds] = useState<RegisteredProviderResult | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // CSV upload state
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [csvFacilityType, setCsvFacilityType] = useState<NewFacilityAreaObservation["facility_type"]>("health_center");
  const [csvError, setCsvError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Single area report state
  const [areaCode, setAreaCode] = useState(IS_LIVE_API ? "RW-01-GASABO" : "DD-E");
  const [domain, setDomain] = useState<PreventiveConditionDomain>("malaria_vector_borne");
  const [caseCount, setCaseCount] = useState("6");
  const [singleType, setSingleType] = useState<NewFacilityAreaObservation["facility_type"]>("health_center");

  const activeOrgName =
    checkInProfile?.organization_name ??
    staff?.[0]?.organization_name ??
    (IS_LIVE_API ? "Verified Health Centre" : "Demo Hills Health Centre");
  const activeStaff = staff?.filter((s) => s.status === "active").length ?? 0;
  const totalCasesSubmitted = submissions?.reduce((acc, s) => acc + s.case_count, 0) ?? 0;
  const activeAlerts = advisories?.filter((a) => !a.suppressed && a.advisory_level !== "routine").length ?? 0;
  const filteredStaff =
    staff?.filter((p) =>
      `${p.display_name} ${p.handle} ${p.specialty}`.toLowerCase().includes(staffSearch.trim().toLowerCase()),
    ) ?? [];

  function onRegister(e: React.FormEvent) {
    e.preventDefault();
    registerStaff.mutate(
      { display_name: displayName, handle, email: email.trim() || undefined, role, specialty },
      {
        onSuccess: (res) => {
          registerDynamicMockProvider(res.onboarding_email, res.temporary_password, {
            id: res.provider.id,
            display_name: res.provider.display_name,
            handle: res.provider.handle,
            roles: [res.provider.role],
          });
          setDisplayName("");
          setHandle("");
          setEmail("");
          setIssuedCreds(res);
          setCopiedCreds(false);
          notify({
            tone: "success",
            title: "Provider registered & credentials issued",
            description: `${res.provider.display_name} can now sign in with the temporary credentials shown.`,
          });
        },
        onError: (err) => notify({ tone: "error", title: "Registration failed", description: err.message }),
      },
    );
  }

  function onCopyCredentials() {
    if (!issuedCreds) return;
    const text = `Albo Provider Onboarding\nOrganization: ${issuedCreds.provider.organization_name}\nEmail: ${issuedCreds.onboarding_email}\nTemporary Password: ${issuedCreds.temporary_password}\nInvite Code: ${issuedCreds.invite_code}`;
    void navigator.clipboard?.writeText(text);
    setCopiedCreds(true);
  }

  function onFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result ?? ""));
      setCsvError(null);
    };
    reader.readAsText(file);
  }

  function onDownloadTemplate() {
    const blob = new Blob([`${SAMPLE_CSV}\n`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "albo-anonymized-area-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function onUploadCsv(e: React.FormEvent) {
    e.preventDefault();
    setCsvError(null);
    uploadCsv.mutate(
      {
        csvText,
        facility_name: activeOrgName,
        facility_type: csvFacilityType,
      },
      {
        onSuccess: (res) => {
          notify({
            tone: "success",
            title: `Uploaded ${res.accepted_rows} anonymized rows`,
            description: `Updated regional environmental-fusion advisories for: ${res.updated_areas.join(", ")}.`,
          });
        },
        onError: (err) => {
          setCsvError(err.message);
          notify({ tone: "error", title: "Upload rejected", description: err.message });
        },
      },
    );
  }

  function onSubmitSingle(e: React.FormEvent) {
    e.preventDefault();
    submitSingle.mutate(
      {
        area_code: areaCode,
        condition_domain: domain,
        case_count: Number(caseCount) || 1,
        facility_name: activeOrgName,
        facility_type: singleType,
      },
      {
        onSuccess: (row) => {
          setSingleReportOpen(false);
          notify({
            tone: "success",
            title: "Area signal recorded",
            description: `Added +${row.case_count} anonymized ${DOMAIN_LABEL[row.condition_domain].toLowerCase()} cases for ${row.area_name}.`,
          });
        },
        onError: (err) => notify({ tone: "error", title: "Could not submit signal", description: err.message }),
      },
    );
  }

  return (
    <div className="space-y-7">
      {tab === "overview" ? (
        <section className="relative -mx-4 -mt-7 px-5 pb-4 pt-8 sm:-mx-6 sm:px-8 lg:-mx-8 lg:px-10">
          {/* Soft atmospheric sky-blue aurora wash that dissolves seamlessly to pure white (zero hard edges) */}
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
                {activeOrgName} · Admin-verified
              </p>
              <h1 className="mt-2 font-[var(--font-display)] text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Welcome back, Clinic Official!
              </h1>
              <p className="mt-1.5 text-sm text-ink-soft">
                Manage your doctors &amp; nurses, upload anonymized area data, and monitor regional preventive advisories.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <Button variant="accent" onClick={() => setRegisterOpen(true)}>
                  Add doctor / nurse <Plus className="size-4" aria-hidden />
                </Button>
                <Button variant="secondary" onClick={() => setSingleReportOpen(true)}>
                  <Plus className="size-4" aria-hidden /> Area signal
                </Button>
                <ButtonLink href="/facility?tab=upload" variant="secondary">
                  <Upload className="size-4" aria-hidden /> Upload CSV
                </ButtonLink>
                <Button variant="secondary" onClick={() => setQrOpen(true)}>
                  <QrCode className="size-4" aria-hidden /> Clinic check-in QR
                </Button>
              </div>
            </div>

            {/* True 3D Rotating Albo Crystal Cube */}
            <Albo3DCube variant="clinic" className="hidden shrink-0 md:grid" />
          </div>
        </section>
      ) : (
        <PageHeader
          title={TAB_HEADER[tab].title}
          description={TAB_HEADER[tab].description}
          action={
            <div className="flex flex-wrap gap-2">
              {tab === "staff" && (
                <Button variant="accent" onClick={() => setRegisterOpen(true)}>
                  <Plus /> Register new provider
                </Button>
              )}
              {tab === "report" && (
                <Button variant="accent" onClick={() => setSingleReportOpen(true)}>
                  <Plus /> Submit area signal
                </Button>
              )}
            </div>
          }
        />
      )}

      {/* ============================ OVERVIEW TAB ============================ */}
      {tab === "overview" && (
        <div className="space-y-8">
          {/* Row 1 (Above the fold): 3D Isometric Area Signal Columns + 3D Condition-Mix Crystal Ring */}
          <div className="relative">
            <ScrollLine orientation="horizontal" />
            <ScrollLine
              orientation="vertical"
              delayMs={120}
              className="absolute inset-y-0 left-[58.3333%] hidden lg:block"
            />
            <div className="grid lg:grid-cols-12">
              <Reveal variant="left" className="py-6 lg:col-span-7 lg:pr-8">
                <AreaSignal3DChart advisories={advisories ?? []} />
              </Reveal>
              <div className="lg:hidden">
                <ScrollLine orientation="horizontal" />
              </div>
              <Reveal variant="right" delayMs={100} className="py-6 lg:col-span-5 lg:pl-8">
                <ConditionMix3DRing submissions={submissions ?? []} />
              </Reveal>
            </div>
          </div>

          {/* Row 2: Compact 4-column telemetry strip */}
          <div className="relative">
            <ScrollLine orientation="horizontal" />
            <div className="grid divide-y divide-line py-1 sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
              <Reveal variant="up" className="py-4 xl:pr-6">
                <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
                  <ProviderIcon className="size-4" /> Registered staff
                </p>
                <p className="mt-1.5 font-[var(--font-display)] text-3xl font-semibold text-ink">
                  <CountUp value={staff?.length ?? 0} />
                </p>
                <p className="mt-0.5 text-xs text-muted">{activeStaff} active doctors, nurses &amp; CHWs</p>
              </Reveal>
              <Reveal variant="up" delayMs={60} className="py-4 xl:px-6">
                <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
                  <ReportsIcon className="size-4" /> Fused cases
                </p>
                <p className="mt-1.5 font-[var(--font-display)] text-3xl font-semibold text-ink">
                  <CountUp value={totalCasesSubmitted} />
                </p>
                <p className="mt-0.5 text-xs text-muted">Across {submissions?.length ?? 0} anonymized batches</p>
              </Reveal>
              <Reveal variant="up" delayMs={120} className="py-4 xl:px-6">
                <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
                  <HorizonIcon className="size-4" /> Active advisories
                </p>
                <p className="mt-1.5 font-[var(--font-display)] text-3xl font-semibold text-ink">
                  <CountUp value={activeAlerts} />
                </p>
                <p className="mt-0.5 text-xs text-muted">Watch or elevated areas right now</p>
              </Reveal>
              <Reveal variant="up" delayMs={180} className="py-4 xl:pl-6">
                <p className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft">
                  <ShieldConsentIcon className="size-4" /> Trust status
                </p>
                <p className="mt-1.5 font-[var(--font-display)] text-2xl font-semibold text-sky-700">Admin-verified</p>
                <p className="mt-0.5 text-xs text-muted">Demo District North</p>
              </Reveal>
            </div>
          </div>

          {/* Row 3: Visual Submissions Ledger + Staff Roster */}
          <div className="relative">
            <ScrollLine orientation="horizontal" />
            <ScrollLine
              orientation="vertical"
              delayMs={120}
              className="absolute inset-y-0 left-[58.3333%] hidden lg:block"
            />
            <div className="grid lg:grid-cols-12">
              <Reveal variant="left" className="py-6 lg:col-span-7 lg:pr-8">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
                    <ReportsIcon /> Recent anonymized clinic submissions
                  </h2>
                  <ButtonLink href="/facility?tab=upload" variant="ghost" size="sm">
                    Upload CSV <ArrowUpRight />
                  </ButtonLink>
                </div>
                <ul className="divide-y divide-line border-t border-line">
                  {submissions?.slice(0, 5).map((s) => {
                    const maxCase = Math.max(1, ...(submissions?.map((x) => x.case_count) ?? [1]));
                    const barPct = Math.max(12, Math.round((s.case_count / maxCase) * 100));
                    return (
                      <li key={s.id} className="py-3.5 text-sm">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">
                              {s.area_name} · {DOMAIN_LABEL[s.condition_domain]}
                            </p>
                            <p className="text-xs text-muted">
                              {s.facility_name} ({s.facility_type.replace("_", " ")}) · {relativeTime(s.submitted_at)}
                            </p>
                          </div>
                          <span className="shrink-0 font-[var(--font-display)] text-sm font-semibold text-sky-700">
                            +{s.case_count}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sky-100/80" aria-hidden>
                          <div
                            style={{ width: `${barPct}%` }}
                            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-sky-600 transition-all duration-500"
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Reveal>

              <Reveal variant="right" delayMs={100} className="border-t border-line py-6 lg:col-span-5 lg:border-t-0 lg:pl-8">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
                    <ProviderIcon /> Organization staff
                  </h2>
                  <ButtonLink href="/facility?tab=staff" variant="ghost" size="sm">
                    Manage staff <ArrowUpRight />
                  </ButtonLink>
                </div>
                <ul className="divide-y divide-line border-t border-line">
                  {staff?.slice(0, 4).map((p) => {
                    const initials = p.display_name
                      .split(" ")
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase();
                    return (
                      <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-semibold text-sky-700">
                            {initials}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">{p.display_name}</p>
                            <p className="truncate text-xs text-muted">@{p.handle} · {p.specialty}</p>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            p.status === "active" ? "bg-low-bg text-low" : "bg-neutral-bg text-neutral",
                          )}
                        >
                          {p.status}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Reveal>
            </div>
          </div>
        </div>
      )}

      {/* ============================ STAFF TAB ============================ */}
      {tab === "staff" && (
        <Card>
          <CardHeader
            icon={<ProviderIcon />}
            title={`Staff roster (${staff?.length ?? 0})`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-52">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" aria-hidden />
                  <input
                    aria-label="Filter staff"
                    placeholder="Filter staff…"
                    value={staffSearch}
                    onChange={(e) => setStaffSearch(e.target.value)}
                    className={cn(inputClass, "h-8 rounded-full pl-8 text-xs")}
                  />
                </div>
                <Button size="sm" variant="accent" onClick={() => setRegisterOpen(true)}>
                  <Plus /> Register provider
                </Button>
              </div>
            }
          />
          {staffLoading && <Skeleton className="h-40" />}
          <ul className="divide-y divide-line border-t border-line">
            {filteredStaff.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink">{p.display_name}</p>
                    {p.invite_status === "pending_activation" && (
                      <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                        Pending first sign-in
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted">
                    {p.email} · {p.specialty} · Added {formatDate(p.registered_at)}
                    {p.last_active_at ? ` · Last active ${relativeTime(p.last_active_at)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                      p.status === "active" ? "bg-low-bg text-low" : "bg-neutral-bg text-neutral",
                    )}
                  >
                    {p.status}
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => toggleStaff.mutate(p.id)}>
                    {p.status === "active" ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* ============================ ACTIVITY TAB ============================ */}
      {tab === "activity" && (
        <Card>
          <CardHeader
            icon={<ShieldConsentIcon />}
            title="Organization staff activity monitor"
            action={
              <div className="inline-flex rounded-full border border-line bg-surface-muted/60 p-0.5 text-xs">
                {(["all", "allowed", "denied"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setActivityFilter(f)}
                    className={cn(
                      "rounded-full px-3 py-1 font-medium capitalize transition-colors",
                      activityFilter === f ? "bg-white font-semibold text-sky-700 ring-1 ring-sky-200/80" : "text-muted hover:text-ink",
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>
            }
          />
          <p className="mb-4 flex items-center gap-2 border-l-[3px] border-sky-400 bg-sky-50/50 px-3.5 py-2.5 text-xs text-ink-soft">
            <ShieldCheck className="size-4 shrink-0 text-sky-600" aria-hidden />
            Metadata-only audit stream for Demo Hills Health Centre staff. Patient names, health inputs, and clinical note contents are never exposed here.
          </p>
          {activityLoading && <Skeleton className="h-44" />}
          <ul className="divide-y divide-line border-t border-line">
            {(staffActivity ?? [])
              .filter((ev) => activityFilter === "all" || ev.outcome === activityFilter)
              .map((ev, idx) => (
                <li key={ev.id}>
                  <Reveal variant="up" delayMs={idx * 40} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink">{ev.provider_name}</p>
                        <span className="font-mono text-[11px] text-muted">{ev.action_type}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-soft">{ev.summary}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                          ev.outcome === "allowed" ? "bg-low-bg text-low" : "bg-high-bg text-high",
                        )}
                      >
                        {ev.outcome}
                      </span>
                      <span className="text-xs text-muted">{relativeTime(ev.occurred_at)}</span>
                    </div>
                  </Reveal>
                </li>
              ))}
          </ul>
        </Card>
      )}

      {/* ============================ CSV UPLOAD TAB ============================ */}
      {tab === "upload" && (
        <Card>
          <CardHeader
            icon={<HorizonIcon />}
            title="Anonymized CSV / Excel-export batch intake"
            action={
              <Button size="sm" variant="secondary" onClick={onDownloadTemplate}>
                <Download /> Sample CSV template
              </Button>
            }
          />
          <p className="mb-5 text-sm text-ink-soft">
            Export your clinic summary from Excel as <code>.csv</code> with columns <code>area_code, condition_domain, case_count</code>. Any file containing personal identity columns (<code>name</code>, <code>email</code>, <code>phone</code>, <code>national_id</code>) is automatically blocked.
          </p>

          <div className="grid gap-8 lg:grid-cols-2">
            <form onSubmit={onUploadCsv} className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={onFileSelected} className="sr-only" />
                <Button type="button" variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                  <FileSpreadsheet /> Choose .csv file
                </Button>
                <Select
                  aria-label="Facility type"
                  className="w-44"
                  value={csvFacilityType}
                  onChange={setCsvFacilityType}
                  options={[
                    { value: "health_center", label: "Health center" },
                    { value: "clinic", label: "Clinic" },
                    { value: "hospital", label: "Hospital" },
                    { value: "pharmacy", label: "Pharmacy" },
                  ]}
                />
              </div>

              <Field id="csv-batch" label="CSV payload preview (edit or load a .csv file)" error={csvError}>
                <textarea
                  id="csv-batch"
                  rows={6}
                  value={csvText}
                  onChange={(e) => {
                    setCsvText(e.target.value);
                    if (csvError) setCsvError(null);
                  }}
                  className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 font-mono text-xs text-ink focus:border-sky-400 focus:outline-none focus:ring-4 focus:ring-sky-100"
                />
              </Field>

              <Button type="submit" variant="accent" disabled={uploadCsv.isPending}>
                <Upload /> {uploadCsv.isPending ? "Validating & fusing…" : "Upload anonymized batch"}
              </Button>
            </form>

            <div>
              <p className="mb-2 text-xs font-semibold text-ink-soft">Recent anonymized batches fused</p>
              <ul className="divide-y divide-line border-t border-line">
                {submissions?.slice(0, 8).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">
                        {s.area_name} · {DOMAIN_LABEL[s.condition_domain]}
                      </p>
                      <p className="text-xs text-muted">
                        {s.facility_name} · {relativeTime(s.submitted_at)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">
                      +{s.case_count} cases
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      )}

      {/* ============================ SINGLE REPORT TAB ============================ */}
      {tab === "report" && (
        <Card>
          <CardHeader
            icon={<CareMapIcon />}
            title="Submitted area signals"
            action={
              <Button size="sm" variant="accent" onClick={() => setSingleReportOpen(true)}>
                <Plus /> Submit area signal
              </Button>
            }
          />
          <ul className="divide-y divide-line border-t border-line">
            {submissions?.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">
                    {s.area_name} · {DOMAIN_LABEL[s.condition_domain]}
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
        </Card>
      )}

      {/* ============================ ADVISORIES TAB ============================ */}
      {tab === "advisories" && (
        <div className="space-y-4">
          {advisories?.map((a, idx) => (
            <Reveal key={a.area_code} variant="up" delayMs={idx * 60}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-[var(--font-display)] text-lg font-semibold text-ink">
                      {a.area_name} <span className="text-xs font-normal text-muted">({a.area_code})</span>
                    </h2>
                    <p className="mt-0.5 text-sm text-ink-soft">{a.headline}</p>
                  </div>
                  {a.suppressed ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-neutral-bg px-3 py-1 text-xs font-semibold text-neutral">
                      <EyeOff className="size-3.5" aria-hidden /> Suppressed (k-anonymity)
                    </span>
                  ) : (
                    a.advisory_level && (
                      <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", ADVISORY_BADGE[a.advisory_level].className)}>
                        {ADVISORY_BADGE[a.advisory_level].label}
                      </span>
                    )
                  )}
                </div>

                {!a.suppressed && (
                  <div className="mt-4 grid gap-4 border-t border-line pt-4 text-xs sm:grid-cols-3">
                    <div>
                      <p className="font-semibold text-ink-soft">Citizen area average</p>
                      <p className="mt-1 text-ink">{a.citizen_signal_summary}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-ink-soft">Clinic &amp; provider reports</p>
                      <p className="mt-1 font-[var(--font-display)] text-lg font-semibold text-ink">
                        {a.provider_institution_count} reports
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-ink-soft">Environmental driver</p>
                      <p className="mt-1 text-ink">{a.environmental_driver}</p>
                    </div>
                  </div>
                )}
              </Card>
            </Reveal>
          ))}
        </div>
      )}

      {tab === "assistant" && <RoleAssistantWorkspace role="facility" />}

      {tab === "settings" && (
        <PortalSettingsPanel role="facility" organizationName="Demo Hills Health Centre" />
      )}

      {/* Popup: Register new provider + one-time credential issuance */}
      <Dialog
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title="Clinic check-in QR & join code"
        description="Display this QR code at reception. Visiting Albo citizens can scan it to view your active doctors & nurses and connect with the official caring for them."
      >
        <div className="space-y-5 text-center">
          <div className="mx-auto grid size-44 place-items-center rounded-2xl border border-sky-200 bg-sky-50/40 p-4">
            <svg viewBox="0 0 100 100" className="size-36 text-ink" aria-label="Clinic check-in QR code">
              <rect x="4" y="4" width="26" height="26" rx="4" fill="none" stroke="currentColor" strokeWidth="5" />
              <rect x="11" y="11" width="12" height="12" rx="2" fill="#0284c7" />
              <rect x="70" y="4" width="26" height="26" rx="4" fill="none" stroke="currentColor" strokeWidth="5" />
              <rect x="77" y="11" width="12" height="12" rx="2" fill="#0284c7" />
              <rect x="4" y="70" width="26" height="26" rx="4" fill="none" stroke="currentColor" strokeWidth="5" />
              <rect x="11" y="77" width="12" height="12" rx="2" fill="#0284c7" />
              <rect x="38" y="8" width="8" height="8" rx="1.5" fill="currentColor" />
              <rect x="52" y="8" width="8" height="8" rx="1.5" fill="#0ea5e9" />
              <rect x="38" y="22" width="14" height="8" rx="1.5" fill="currentColor" />
              <rect x="8" y="40" width="12" height="8" rx="1.5" fill="currentColor" />
              <rect x="26" y="40" width="10" height="10" rx="2" fill="#0ea5e9" />
              <rect x="42" y="42" width="16" height="16" rx="3" fill="#0284c7" />
              <rect x="64" y="38" width="10" height="10" rx="2" fill="currentColor" />
              <rect x="82" y="40" width="12" height="8" rx="1.5" fill="currentColor" />
              <rect x="8" y="54" width="10" height="10" rx="2" fill="#0ea5e9" />
              <rect x="64" y="54" width="14" height="8" rx="1.5" fill="currentColor" />
              <rect x="84" y="54" width="10" height="10" rx="2" fill="#0ea5e9" />
              <rect x="38" y="66" width="10" height="10" rx="2" fill="currentColor" />
              <rect x="54" y="70" width="12" height="10" rx="2" fill="#0ea5e9" />
              <rect x="72" y="72" width="22" height="8" rx="1.5" fill="currentColor" />
              <rect x="42" y="84" width="18" height="10" rx="2" fill="currentColor" />
              <rect x="68" y="86" width="10" height="8" rx="1.5" fill="#0ea5e9" />
              <rect x="84" y="84" width="10" height="10" rx="2" fill="currentColor" />
            </svg>
          </div>
          <div>
            <p className="text-xs font-medium text-muted">Short clinic join code</p>
            <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-sky-700">
              {checkInProfile?.clinic_code ?? "ALBO-DHHC-4821"}
            </p>
            <p className="mt-1 text-xs text-muted">
              {checkInProfile?.organization_name ?? "Demo Hills Health Centre"} · {checkInProfile?.providers.length ?? 0} active staff selectable by visiting citizens
            </p>
          </div>
          <div className="flex justify-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                const code = checkInProfile?.clinic_code ?? "ALBO-DHHC-4821";
                navigator.clipboard?.writeText(code).catch(() => {});
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 2000);
                notify({ tone: "success", title: "Clinic code copied", description: `${code} copied to clipboard.` });
              }}
            >
              {copiedCode ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copiedCode ? "Copied" : "Copy clinic code"}
            </Button>
            <Button type="button" variant="accent" onClick={() => setQrOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={registerOpen}
        onClose={() => {
          setRegisterOpen(false);
          setIssuedCreds(null);
        }}
        title={issuedCreds ? "Provider onboarding credentials issued" : "Register new provider"}
        description={
          issuedCreds
            ? "Share these one-time credentials with the provider. In production, this temporary password is shown once and must be changed on first sign-in."
            : "Add a doctor, nurse, or CHW strictly under Demo Hills Health Centre."
        }
      >
        {issuedCreds ? (
          <div className="space-y-4">
            <div className="space-y-2.5 border-l-[3px] border-sky-500 bg-sky-50/60 p-4 text-sm">
              <p className="flex items-center gap-2 font-semibold text-ink">
                <KeyRound className="size-4 text-sky-600" aria-hidden />
                {issuedCreds.provider.display_name} ({issuedCreds.provider.organization_name})
              </p>
              <dl className="grid grid-cols-[120px_1fr] gap-y-1.5 text-xs">
                <dt className="text-muted">Sign-in email</dt>
                <dd className="font-mono font-semibold text-ink">{issuedCreds.onboarding_email}</dd>
                <dt className="text-muted">Temp password</dt>
                <dd className="font-mono font-semibold text-sky-700">{issuedCreds.temporary_password}</dd>
                <dt className="text-muted">Invite code</dt>
                <dd className="font-mono text-ink">{issuedCreds.invite_code}</dd>
                <dt className="text-muted">Expires</dt>
                <dd className="text-ink-soft">{formatDate(issuedCreds.expires_at)}</dd>
              </dl>
            </div>
            <p className="text-xs text-muted">
              You can test signing in with these exact credentials on <code>/sign-in</code> right now, and monitor this provider&apos;s activity under <strong>Staff activity</strong>.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={onCopyCredentials}>
                {copiedCreds ? <Check /> : <Copy />} {copiedCreds ? "Copied" : "Copy credentials"}
              </Button>
              <Button
                variant="accent"
                onClick={() => {
                  setRegisterOpen(false);
                  setIssuedCreds(null);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={onRegister} className="space-y-4">
            <Field id="prov-name" label="Full name / title">
              <input
                id="prov-name"
                className={inputClass}
                placeholder="e.g. Dr. Synthetic Clinician E"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="prov-handle" label="Account handle">
                <input
                  id="prov-handle"
                  className={inputClass}
                  placeholder="e.g. dr_clinician_e"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  required
                />
              </Field>
              <Field id="prov-email" label="Work email" optional hint="Auto-generated if blank">
                <input
                  id="prov-email"
                  type="email"
                  className={inputClass}
                  placeholder="doctor@demo-hills.albo.example"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
            </div>
            <Field id="prov-role" label="Role">
              <Select
                id="prov-role"
                value={role}
                onChange={setRole}
                options={[
                  { value: "provider", label: "Doctor / Nurse (provider)" },
                  { value: "community_health_worker", label: "Community Health Worker (CHW)" },
                ]}
              />
            </Field>
            <Field id="prov-spec" label="Specialty / department">
              <input
                id="prov-spec"
                className={inputClass}
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                required
              />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setRegisterOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={registerStaff.isPending}>
                <Plus /> {registerStaff.isPending ? "Registering…" : "Register & issue credentials"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      {/* Popup: Submit single anonymized area signal */}
      <Dialog
        open={singleReportOpen}
        onClose={() => setSingleReportOpen(false)}
        title="Submit anonymized area signal"
        description="Record de-identified area case counts to fuse with environmental conditions."
      >
        <form onSubmit={onSubmitSingle} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="single-area" label="Administrative area">
              <Select
                id="single-area"
                value={areaCode}
                onChange={setAreaCode}
                options={(areas ?? []).map((a) => ({
                  value: a.area_code,
                  label: `${a.area_name} (${a.area_code})`,
                  hint: a.suppressed ? "k-suppressed" : undefined,
                }))}
              />
            </Field>
            <Field id="single-domain" label="Condition domain">
              <Select
                id="single-domain"
                value={domain}
                onChange={setDomain}
                options={(Object.entries(DOMAIN_LABEL) as [PreventiveConditionDomain, string][]).map(([k, label]) => ({
                  value: k,
                  label,
                }))}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="single-type" label="Facility type">
              <Select
                id="single-type"
                value={singleType}
                onChange={setSingleType}
                options={[
                  { value: "health_center", label: "Health center" },
                  { value: "clinic", label: "Clinic" },
                  { value: "hospital", label: "Hospital" },
                  { value: "pharmacy", label: "Pharmacy" },
                ]}
              />
            </Field>
            <Field id="single-count" label="Observed anonymized cases">
              <input
                id="single-count"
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
            <Button variant="secondary" onClick={() => setSingleReportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={submitSingle.isPending}>
              <Plus /> {submitSingle.isPending ? "Submitting…" : "Submit signal"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

/* --------------- 3D Isometric Area Signal Columns (Row 1 Left) --------------- */

function AreaSignal3DChart({ advisories }: { advisories: AreaPreventiveAdvisory[] }) {
  const [selectedCode, setSelectedCode] = useState<string>(advisories[0]?.area_code ?? "DD-E");
  const active = advisories.find((a) => a.area_code === selectedCode) ?? advisories[0] ?? null;
  const maxVal = Math.max(12, ...advisories.map((a) => a.provider_institution_count ?? 0));

  const W = 520;
  const H = 165;
  const baseY = 142;
  const maxColH = 98;
  const colW = 54;
  const depthX = 14;
  const depthY = 10;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
            <CadenceIcon /> Area signal volume by district
          </h2>
          {active && (
            <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
              <p className="font-[var(--font-display)] text-2xl font-bold text-ink">
                {active.suppressed ? (
                  "k-Suppressed"
                ) : (
                  <>
                    <CountUp value={active.provider_institution_count ?? 0} durationMs={320} /> reports
                  </>
                )}
              </p>
              <span className="text-xs text-muted">{active.area_name}</span>
            </div>
          )}
        </div>
        {active && !active.suppressed && active.advisory_level && (
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", ADVISORY_BADGE[active.advisory_level].className)}>
            {ADVISORY_BADGE[active.advisory_level].label}
          </span>
        )}
      </div>

      <div className="animate-chart-rise mt-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full overflow-visible" role="img" aria-label="3D isometric area signal columns">
          <defs>
            <linearGradient id="colFrontLit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.25" />
            </linearGradient>
            <linearGradient id="colFrontMuted" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.18" />
            </linearGradient>
            <linearGradient id="colSideLit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284c7" stopOpacity="0.78" />
              <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.16" />
            </linearGradient>
            <linearGradient id="colWaveSheen" x1="-60%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="50%" stopColor="#e0f2fe" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              <animate attributeName="x1" values="-60%;120%" dur="2.3s" repeatCount="indefinite" />
              <animate attributeName="x2" values="0%;180%" dur="2.3s" repeatCount="indefinite" />
            </linearGradient>
            <linearGradient id="isoFloor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Perspective 3D isometric floor plane */}
          <polygon points={`22,${baseY - 6} ${W - 14},${baseY - 6} ${W - 32},${baseY + 14} 6,${baseY + 14}`} fill="url(#isoFloor)" />

          {advisories.map((a, idx) => {
            const count = a.suppressed ? 0 : (a.provider_institution_count ?? 0);
            const h = a.suppressed ? 18 : Math.max(22, (count / maxVal) * maxColH);
            const step = (W - 90) / Math.max(1, advisories.length);
            const x = 44 + idx * step + (step - colW) / 2;
            const y = baseY - h;
            const isSelected = active?.area_code === a.area_code;

            return (
              <g
                key={a.area_code}
                onMouseEnter={() => setSelectedCode(a.area_code)}
                onClick={() => setSelectedCode(a.area_code)}
                className="cursor-pointer"
              >
                {/* Grounded 3D reflection ellipse */}
                <ellipse cx={x + colW / 2 + 5} cy={baseY + 5} rx={colW * 0.56} ry={4.5} fill="#0ea5e9" fillOpacity={isSelected ? 0.24 : 0.12} />

                <g className="animate-ribbon-breathe" style={{ animationDelay: `${idx * 0.45}s` }}>
                  {/* 3D Right Extruded Depth Face */}
                  <polygon
                    points={`${x + colW},${y} ${x + colW + depthX},${y - depthY} ${x + colW + depthX},${baseY - depthY} ${x + colW},${baseY}`}
                    fill={a.suppressed ? "#dbeafe" : "url(#colSideLit)"}
                    fillOpacity={isSelected ? 1 : 0.65}
                  />
                  {/* 3D Top Crystal Roof */}
                  <polygon
                    points={`${x},${y} ${x + depthX},${y - depthY} ${x + colW + depthX},${y - depthY} ${x + colW},${y}`}
                    fill={a.suppressed ? "#eff6ff" : isSelected ? "#7dd3fc" : "#bae6fd"}
                  />
                  {/* 3D Front Glass Face */}
                  <rect
                    x={x}
                    y={y}
                    width={colW}
                    height={h}
                    rx={2}
                    fill={a.suppressed ? "#e8f2fc" : isSelected ? "url(#colFrontLit)" : "url(#colFrontMuted)"}
                  />
                  {!a.suppressed && (
                    <rect x={x} y={y} width={colW} height={h} rx={2} fill="url(#colWaveSheen)" />
                  )}
                  {/* Crisp luminous top rim highlight */}
                  <line
                    x1={x}
                    y1={y}
                    x2={x + colW}
                    y2={y}
                    stroke={a.suppressed ? "#93c5fd" : "#0284c7"}
                    strokeWidth={isSelected ? 2.5 : 1.75}
                    strokeLinecap="round"
                  />
                </g>
              </g>
            );
          })}
        </svg>

        <div className="mt-1 grid grid-cols-4 text-center">
          {advisories.map((a) => {
            const isSelected = active?.area_code === a.area_code;
            return (
              <button
                key={a.area_code}
                type="button"
                onClick={() => setSelectedCode(a.area_code)}
                onMouseEnter={() => setSelectedCode(a.area_code)}
                className="flex flex-col items-center py-1 transition-colors"
              >
                <span className={cn("text-xs font-semibold", isSelected ? "text-sky-700" : "text-muted")}>
                  {a.area_code}
                </span>
                <span className="max-w-[96px] truncate text-[10px] text-muted">
                  {a.suppressed ? "Hidden" : `${a.provider_institution_count ?? 0} cases`}
                </span>
              </button>
            );
          })}
        </div>

        {active && (
          <p className="mt-3 border-l-2 border-sky-400 pl-3 text-xs text-ink-soft">
            {active.suppressed
              ? active.disclaimer
              : `${active.headline} — ${active.environmental_driver}`}
          </p>
        )}
      </div>
    </div>
  );
}

/* --------------- 3D Condition-Mix Crystal Ring (Row 1 Right) --------------- */

const DOMAIN_COLORS: Record<PreventiveConditionDomain, string> = {
  malaria_vector_borne: "#0284c7",
  respiratory_air_quality: "#0ea5e9",
  water_hygiene: "#38bdf8",
  lifestyle_ncd: "#7dd3fc",
};

function ConditionMix3DRing({ submissions }: { submissions: FacilityAreaObservation[] }) {
  const [hoveredDomain, setHoveredDomain] = useState<PreventiveConditionDomain | null>(null);
  const domains: PreventiveConditionDomain[] = [
    "malaria_vector_borne",
    "respiratory_air_quality",
    "water_hygiene",
    "lifestyle_ncd",
  ];

  const totals = domains.map((d) => ({
    domain: d,
    label: DOMAIN_LABEL[d],
    count: submissions.filter((s) => s.condition_domain === d).reduce((sum, s) => sum + s.case_count, 0),
    color: DOMAIN_COLORS[d],
  }));

  const grandTotal = totals.reduce((sum, t) => sum + t.count, 0);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const nonZero = totals.filter((t) => t.count > 0);
  const gap = nonZero.length > 1 ? 8 : 0;

  let runningOffset = 0;
  const arcs = nonZero.map((item) => {
    const share = grandTotal ? item.count / grandTotal : 0;
    const len = Math.max(8, share * circumference - gap);
    const offset = runningOffset;
    runningOffset += share * circumference;
    return { ...item, share, len, offset };
  });

  const hoveredItem = hoveredDomain ? totals.find((t) => t.domain === hoveredDomain) ?? null : null;

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
            <HorizonIcon /> Condition mix
          </h2>
          <p className="mt-1 text-xs text-muted">
            De-identified clinic case share across preventive groups.
          </p>
        </div>

        {/* Sculpted 3D Crystal Ring */}
        <div className="relative grid size-32 shrink-0 place-items-center">
          <svg viewBox="0 0 112 112" className="size-full overflow-visible" role="img" aria-label={`Total ${grandTotal} fused clinic cases`}>
            <ellipse cx="56" cy="102" rx="26" ry="4" fill="#0ea5e9" fillOpacity="0.14" />
            <g className="animate-ribbon-breathe">
              {/* 3D back depth ring */}
              <g transform="translate(59, 59) rotate(-90)">
                <circle r={radius} fill="none" stroke="#dbeafe" strokeWidth="9" />
              </g>
              {/* Front luminous segments */}
              <g transform="translate(56, 55) rotate(-90)">
                <circle r={radius} fill="none" stroke="#e8f2fc" strokeWidth="9" />
                {arcs.map((a) => {
                  const isHovered = hoveredDomain === a.domain;
                  const dimmed = hoveredDomain !== null && !isHovered;
                  return (
                    <circle
                      key={a.domain}
                      r={radius}
                      fill="none"
                      stroke={a.color}
                      strokeWidth={isHovered ? 11.5 : 9}
                      strokeLinecap="round"
                      strokeOpacity={dimmed ? 0.35 : 1}
                      strokeDasharray={`${a.len} ${circumference - a.len}`}
                      strokeDashoffset={-a.offset}
                      onMouseEnter={() => setHoveredDomain(a.domain)}
                      onMouseLeave={() => setHoveredDomain(null)}
                      className="cursor-pointer transition-all duration-300 ease-[var(--ease-snappy)]"
                    />
                  );
                })}
                {/* Orbiting light glint */}
                <circle
                  r={radius}
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.8"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeDasharray={`24 ${circumference - 24}`}
                  className="animate-torus-orbit pointer-events-none"
                />
              </g>
            </g>
          </svg>
          <div className="pointer-events-none absolute text-center">
            {hoveredItem ? (
              <>
                <span className="font-[var(--font-display)] text-xl font-bold text-ink">{hoveredItem.count}</span>
                <span className="block max-w-[68px] truncate text-[10px] font-medium text-sky-700">
                  {hoveredItem.label.split(" ")[0]}
                </span>
              </>
            ) : (
              <>
                <span className="font-[var(--font-display)] text-2xl font-bold text-ink">
                  <CountUp value={grandTotal} />
                </span>
                <span className="block text-[10px] font-medium text-muted">Cases</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Interactive condition breakdown bars */}
      <div className="mt-5 space-y-2.5 border-t border-line pt-4">
        {totals.map((t) => {
          const pct = grandTotal ? Math.round((t.count / grandTotal) * 100) : 0;
          return (
            <div
              key={t.domain}
              onMouseEnter={() => setHoveredDomain(t.domain)}
              onMouseLeave={() => setHoveredDomain(null)}
              className="cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-ink">
                  <span className="size-2 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />
                  {t.label}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-ink-soft">
                  {t.count} ({pct}%)
                </span>
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-sky-100/80" aria-hidden>
                <div
                  style={{ width: `${pct}%`, backgroundColor: t.color }}
                  className="h-full rounded-full transition-all duration-500 ease-[var(--ease-snappy)]"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
