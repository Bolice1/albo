"use client";

import { PageHeader, Skeleton, StateBlock, StatCard } from "@/components/domain";
import { PortalSettingsPanel } from "@/components/shell/portal-settings-panel";
import { RoleAssistantWorkspace } from "@/components/shell/role-assistant-workspace";
import { Albo3DCube } from "@/components/ui/albo-3d-cube";
import { CountUp } from "@/components/ui/count-up";
import { Dialog } from "@/components/ui/dialog";
import { Button, Card, CardHeader, Field, inputClass } from "@/components/ui/primitives";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import { AdminPulseIcon, ProviderIcon, ReportsIcon, ShieldConsentIcon } from "@/components/ui/section-icons";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import {
  useAdminAccounts,
  useAdminAssignRole,
  useAdminAssignments,
  useAdminAuditEvents,
  useAdminCreateAssignment,
  useAdminCreateOrganization,
  useAdminEndAssignment,
  useAdminGovernanceSignoffs,
  useAdminOrganizations,
  useAdminRevokeRole,
  useAdminRuleVersions,
  useAdminToggleOrganizationStatus,
  useAdminTriggerEnvironmentIngest,
  useAdminUpdateAccountStatus,
  useAdminUpdateGovernanceSignoff,
  useAdminUpdateRuleVersionStatus,
  useConsentPurposes,
  useFeatures,
  useSetFeature,
} from "@/lib/api/hooks";
import {
  RWANDA_AREA_OPTIONS,
  type AdminOrganization,
  type AdminProviderAssignment,
  type AppRole,
  type CreatedOrganizationResult,
  type FeatureFlags,
  type GovernanceSignoff,
} from "@/lib/api/types";
import { registerDynamicMockFacility } from "@/lib/auth/auth";
import { cn, formatDate, relativeTime } from "@/lib/format";
import {
  ArrowUpRight,
  Building2,
  Check,
  CloudSun,
  Copy,
  FileCheck2,
  KeyRound,
  Plus,
  RefreshCw,
  ScrollText,
  Sliders,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

type AdminTab = "overview" | "accounts" | "organizations" | "assignments" | "governance" | "audit" | "assistant" | "settings";

const ALL_ROLES: AppRole[] = [
  "citizen",
  "provider",
  "facility_user",
  "community_health_worker",
  "platform_admin",
];

const STATUS_BADGE: Record<string, string> = {
  active: "bg-low-bg text-low",
  suspended: "bg-high-bg text-high",
  pending_deletion: "bg-neutral-bg text-neutral",
  ended: "bg-neutral-bg text-neutral",
  draft: "bg-accent-50 text-accent-600",
  retired: "bg-neutral-bg text-neutral",
  allowed: "bg-low-bg text-low",
  denied: "bg-high-bg text-high",
  approved: "bg-low-bg text-low",
  pending: "bg-accent-50 text-accent-600",
  revoked: "bg-high-bg text-high",
};

const GOVERNANCE_CATEGORY_LABEL: Record<string, string> = {
  clinical_safety: "Clinical & Safety",
  legal_privacy: "Law N° 058/2021 & Privacy",
  public_health: "MoH / RBC Public Health",
  operations_vendor: "Operations & Vendors",
};

export default function PlatformAdminPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72" />}>
      <AdminDashboardView />
    </Suspense>
  );
}

function AdminDashboardView() {
  const params = useSearchParams();
  const rawTab = params.get("tab") ?? "overview";
  const tab: AdminTab = (["overview", "accounts", "organizations", "assignments", "governance", "audit", "assistant", "settings"] as const).includes(
    rawTab as AdminTab,
  )
    ? (rawTab as AdminTab)
    : "overview";

  const { data: accounts, isLoading: accLoading } = useAdminAccounts();
  const { data: orgs, isLoading: orgLoading } = useAdminOrganizations();
  const { data: assignments, isLoading: asgLoading } = useAdminAssignments();
  const { data: rules } = useAdminRuleVersions();
  const { data: purposes } = useConsentPurposes();
  const { data: auditEvents, isLoading: audLoading } = useAdminAuditEvents();
  const { data: features } = useFeatures();
  const { data: governance } = useAdminGovernanceSignoffs();

  const updateStatus = useAdminUpdateAccountStatus();
  const assignRole = useAdminAssignRole();
  const revokeRole = useAdminRevokeRole();
  const createOrg = useAdminCreateOrganization();
  const toggleOrgStatus = useAdminToggleOrganizationStatus();
  const updateRuleStatus = useAdminUpdateRuleVersionStatus();
  const setFeature = useSetFeature();
  const updateSignoff = useAdminUpdateGovernanceSignoff();
  const createAssignment = useAdminCreateAssignment();
  const endAssignment = useAdminEndAssignment();
  const triggerIngest = useAdminTriggerEnvironmentIngest();
  const { notify } = useToast();

  const [orgDialog, setOrgDialog] = useState(false);
  const [asgDialog, setAsgDialog] = useState(false);
  const [activeSignoff, setActiveSignoff] = useState<GovernanceSignoff | null>(null);
  const [reviewerName, setReviewerName] = useState("");
  const [reviewerRole, setReviewerRole] = useState("");
  const [reviewerOrg, setReviewerOrg] = useState("");
  const [evidenceRef, setEvidenceRef] = useState("");
  const [signoffNotes, setSignoffNotes] = useState("");
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState<AdminOrganization["type"]>("health_center");
  const [orgArea, setOrgArea] = useState(
    process.env.NEXT_PUBLIC_API_MODE === "live" ? RWANDA_AREA_OPTIONS[0].label : "Demo District North",
  );
  const [orgOfficialEmail, setOrgOfficialEmail] = useState("");
  const [issuedOrgCreds, setIssuedOrgCreds] = useState<CreatedOrganizationResult | null>(null);
  const [copiedOrg, setCopiedOrg] = useState(false);

  const [providerName, setProviderName] = useState("");
  const [citizenHandle, setCitizenHandle] = useState("");
  const [asgOrg, setAsgOrg] = useState(
    process.env.NEXT_PUBLIC_API_MODE === "live" ? "Gasabo Community Health Centre" : "Demo Hills Health Centre",
  );
  const [ingestArea, setIngestArea] = useState<string>(RWANDA_AREA_OPTIONS[0].code);

  function openSignoffDialog(gate: GovernanceSignoff) {
    setActiveSignoff(gate);
    setReviewerName(gate.reviewer_name ?? "");
    setReviewerRole(gate.reviewer_role ?? "");
    setReviewerOrg(gate.reviewer_org ?? "");
    setEvidenceRef(gate.evidence_reference ?? "");
    setSignoffNotes(gate.notes ?? "");
  }

  function onApproveSignoff(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSignoff) return;
    updateSignoff.mutate(
      {
        code: activeSignoff.code,
        input: {
          status: "approved",
          reviewer_name: reviewerName.trim(),
          reviewer_role: reviewerRole.trim(),
          reviewer_org: reviewerOrg.trim() || undefined,
          evidence_reference: evidenceRef.trim(),
          notes: signoffNotes.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          notify({ tone: "success", title: `${activeSignoff.code} approved`, description: "Governance sign-off recorded in audit trail." });
          setActiveSignoff(null);
        },
        onError: (err) => notify({ tone: "error", title: "Sign-off failed", description: err.message }),
      },
    );
  }

  function onToggleStatus(accountId: string, current: string) {
    const next = current === "active" ? "suspended" : "active";
    updateStatus.mutate(
      { accountId, status: next },
      {
        onSuccess: () => notify({ tone: "success", title: `Account ${next}` }),
        onError: (e) => notify({ tone: "error", title: "Update failed", description: e.message }),
      },
    );
  }

  function onToggleRole(accountId: string, role: AppRole, hasRole: boolean) {
    if (hasRole) {
      revokeRole.mutate(
        { accountId, roleCode: role },
        { onSuccess: () => notify({ tone: "info", title: `Removed ${role} role` }) },
      );
    } else {
      assignRole.mutate(
        { accountId, roleCode: role },
        { onSuccess: () => notify({ tone: "success", title: `Assigned ${role} role` }) },
      );
    }
  }

  function onCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!orgName.trim()) return;
    createOrg.mutate(
      {
        name: orgName,
        type: orgType,
        administrative_area: orgArea,
        official_email: orgOfficialEmail.trim() || undefined,
      },
      {
        onSuccess: (res) => {
          if (process.env.NEXT_PUBLIC_API_MODE !== "live") {
            registerDynamicMockFacility(res.official_email, res.temporary_password, {
              id: res.organization.id,
              display_name: `${res.organization.name} Official`,
              handle: res.official_email.split("@")[0] ?? "clinic_official",
              roles: ["facility_user"],
            });
          }
          notify({
            tone: "success",
            title: "Organization registered & credentials issued",
            description: `${res.organization.name} official can now sign in to /facility.`,
          });
          setOrgName("");
          setOrgOfficialEmail("");
          setIssuedOrgCreds(res);
          setCopiedOrg(false);
        },
        onError: (err) => notify({ tone: "error", title: "Could not create organization", description: err.message }),
      },
    );
  }

  function onCopyOrgCreds() {
    if (!issuedOrgCreds) return;
    const text = `Albo Organization Official Onboarding\nOrganization: ${issuedOrgCreds.organization.name}\nEmail: ${issuedOrgCreds.official_email}\nTemporary Password: ${issuedOrgCreds.temporary_password}\nInvite Code: ${issuedOrgCreds.invite_code}`;
    void navigator.clipboard?.writeText(text);
    setCopiedOrg(true);
  }

  function onCreateAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!providerName.trim() || !citizenHandle.trim()) return;
    const allowed_scopes: AdminProviderAssignment["allowed_scopes"] = ["risk_assessments", "follow_ups"];
    createAssignment.mutate(
      {
        provider_name: providerName,
        citizen_handle: citizenHandle,
        organization_name: asgOrg.trim() || orgs?.[0]?.name || "Gasabo Community Health Centre",
        allowed_scopes,
      },
      {
        onSuccess: () => {
          notify({ tone: "success", title: "Provider assignment created" });
          setProviderName("");
          setCitizenHandle("");
          setAsgDialog(false);
        },
      },
    );
  }

  function onRunIngest() {
    triggerIngest.mutate(ingestArea, {
      onSuccess: (res) =>
        notify({
          tone: "success",
          title: "Environment ingest triggered",
          description: `Updated ${res.ingested} observations for ${ingestArea} (${res.area_count} area).`,
        }),
    });
  }

  const TITLES: Record<AdminTab, { title: string; description: string }> = {
    overview: { title: "Command", description: "Platform health, governance catalogs, and recent redacted audit activity." },
    accounts: { title: "Accounts & roles", description: "Manage account lifecycle status and role assignments." },
    organizations: { title: "Organizations", description: "Verified health facilities, clinics, and public-health units." },
    assignments: { title: "Provider assignments", description: "Scoped relationships connecting providers to consenting citizens." },
    governance: { title: "Governance & ingest", description: "Approved risk rule versions, consent purposes, and environmental feeds." },
    audit: { title: "Audit log", description: "Append-only redacted security and governance events." },
    assistant: { title: "Albo governance assistant", description: "Full-screen platform oversight assistant — zero access to personal citizen health records." },
    settings: { title: "Settings & preferences", description: "Manage your platform creator profile, credentials, alerts, and legal compliance boundary." },
  };

  return (
    <div className="space-y-7">
      {tab === "overview" ? (
        <section className="relative -mx-4 -mt-7 px-5 pb-4 pt-8 sm:-mx-6 sm:px-8 lg:-mx-8 lg:px-10">
          {/* Edgeless atmospheric sky-blue aurora wash dissolving to white */}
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
                Rwanda Law N° 058/2021 compliant · Zero personal health record access
              </p>
              <h1 className="mt-2 font-[var(--font-display)] text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Platform Command Center
              </h1>
              <p className="mt-1.5 text-sm text-ink-soft">
                Register verified health centers &amp; clinics, govern AI risk rules and feature gates, manage roles, and audit platform security.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <Button variant="accent" onClick={() => setOrgDialog(true)}>
                  Register health center <Plus className="size-4" aria-hidden />
                </Button>
                <Button variant="secondary" onClick={() => setAsgDialog(true)}>
                  <Plus className="size-4" aria-hidden /> New assignment
                </Button>
                <Button variant="secondary" disabled={triggerIngest.isPending} onClick={onRunIngest}>
                  <RefreshCw className={cn("size-4", triggerIngest.isPending && "animate-spin")} aria-hidden />
                  Run environment ingest
                </Button>
              </div>
            </div>

            {/* True 3D Rotating Albo Governance Cube */}
            <Albo3DCube variant="admin" className="hidden shrink-0 md:grid" />
          </div>
        </section>
      ) : (
        <PageHeader
          title={TITLES[tab].title}
          description={TITLES[tab].description}
          action={
            tab === "organizations" ? (
              <Button size="sm" variant="accent" onClick={() => setOrgDialog(true)}>
                <Plus /> Register health center
              </Button>
            ) : tab === "assignments" ? (
              <Button size="sm" variant="accent" onClick={() => setAsgDialog(true)}>
                <Plus /> New assignment
              </Button>
            ) : tab === "governance" ? (
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-56">
                  <label htmlFor="admin-ingest-area" className="sr-only">Target district for ingest</label>
                  <Select
                    id="admin-ingest-area"
                    value={ingestArea}
                    onChange={setIngestArea}
                    options={RWANDA_AREA_OPTIONS.map((a) => ({ value: a.code, label: a.label }))}
                  />
                </div>
                <Button size="sm" variant="secondary" disabled={triggerIngest.isPending} onClick={onRunIngest}>
                  <RefreshCw className={triggerIngest.isPending ? "animate-spin" : undefined} />
                  Run ingest
                </Button>
              </div>
            ) : undefined
          }
        />
      )}

      {tab === "overview" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Reveal variant="up">
              <StatCard
                icon={<ProviderIcon className="size-4" />}
                label="Accounts"
                value={<CountUp value={accounts?.length ?? 0} />}
                foot="Active user directory"
              />
            </Reveal>
            <Reveal variant="up" delayMs={45}>
              <StatCard
                icon={<ShieldConsentIcon className="size-4" />}
                label="Organizations"
                value={<CountUp value={orgs?.length ?? 0} />}
                foot="Verified facilities & units"
              />
            </Reveal>
            <Reveal variant="up" delayMs={90}>
              <StatCard
                icon={<AdminPulseIcon className="size-4" />}
                label="Active assignments"
                value={<CountUp value={assignments?.filter((a) => a.status === "active").length ?? 0} />}
                foot="Scoped provider access"
                progress={
                  assignments?.length
                    ? assignments.filter((a) => a.status === "active").length / assignments.length
                    : undefined
                }
              />
            </Reveal>
            <Reveal variant="up" delayMs={135}>
              <StatCard
                icon={<ReportsIcon className="size-4" />}
                label="Audit events"
                value={<CountUp value={auditEvents?.length ?? 0} />}
                foot="Redacted security log"
              />
            </Reveal>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <Card>
              <CardHeader
                icon={<ScrollText />}
                title="Recent audit events"
                action={
                  <Link href="/admin?tab=audit" className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:underline">
                    View all <ArrowUpRight className="size-3.5" aria-hidden />
                  </Link>
                }
              />
              {audLoading && <Skeleton className="h-44" />}
              <ul className="space-y-2">
                {auditEvents?.slice(0, 5).map((ev) => (
                  <li key={ev.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted/70 px-3.5 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{ev.event_type}</p>
                      <p className="text-xs text-muted">{ev.actor_role} · {ev.target_type}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", STATUS_BADGE[ev.outcome])}>
                        {ev.outcome}
                      </span>
                      <span className="text-xs text-muted">{relativeTime(ev.occurred_at)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>

            <div className="space-y-5">
              <Card>
                <CardHeader
                  icon={<FileCheck2 />}
                  title="Active rule catalog"
                  action={
                    <Link href="/admin?tab=governance" className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:underline">
                      Manage <ArrowUpRight className="size-3.5" aria-hidden />
                    </Link>
                  }
                />
                <ul className="space-y-2">
                  {rules?.slice(0, 4).map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface-muted/70 px-3 py-2 text-xs">
                      <span className="truncate font-medium text-ink">{r.use_case_code}</span>
                      <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium", STATUS_BADGE[r.status])}>
                        {r.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card>
                <CardHeader icon={<Building2 />} title="Quick actions" />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => setOrgDialog(true)}><Plus /> Add organization</Button>
                  <Button size="sm" variant="secondary" onClick={() => setAsgDialog(true)}><Plus /> New assignment</Button>
                </div>
              </Card>
            </div>
          </div>
        </>
      )}

      {tab === "accounts" && (
        <section className="relative pt-2">
          <ScrollLine orientation="horizontal" className="absolute inset-x-0 top-0" />
          {accLoading && <Skeleton className="h-44" />}
          <div className="divide-y divide-line">
            {accounts?.map((acc, idx) => (
              <Reveal
                key={acc.id}
                variant="up"
                delayMs={idx * 45}
                className="flex flex-wrap items-center justify-between gap-4 py-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-ink">{acc.display_name}</p>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", STATUS_BADGE[acc.status])}>
                      {acc.status}
                    </span>
                  </div>
                  <p className="text-xs text-muted">@{acc.handle} · Created {formatDate(acc.created_at)}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {ALL_ROLES.map((role) => {
                      const has = acc.roles.includes(role);
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => onToggleRole(acc.id, role, has)}
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-all duration-200 active:scale-95",
                            has
                              ? "bg-sky-500 text-white hover:bg-sky-600"
                              : "bg-sky-50/70 text-muted hover:bg-sky-100 hover:text-ink",
                          )}
                        >
                          {has ? `✓ ${role}` : `+ ${role}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => onToggleStatus(acc.id, acc.status)}>
                  {acc.status === "active" ? "Suspend" : "Activate"}
                </Button>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {tab === "organizations" && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {orgLoading && <Skeleton className="h-36" />}
          {orgs?.map((org) => (
            <Card key={org.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">{org.name}</p>
                  <p className="mt-0.5 text-xs text-muted">{org.administrative_area}</p>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                    org.status === "active" ? "bg-low-bg text-low" : "bg-neutral-bg text-neutral",
                  )}
                >
                  {org.status}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <p className="text-xs text-ink-soft">
                  Type: <span className="font-medium">{org.type.replace(/_/g, " ")}</span> · {org.member_count} members
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={toggleOrgStatus.isPending}
                  onClick={() =>
                    toggleOrgStatus.mutate(org.id, {
                      onSuccess: (updated) =>
                        notify({
                          tone: "info",
                          title: `Organization ${updated.status}`,
                          description: updated.name,
                        }),
                    })
                  }
                >
                  {org.status === "active" ? "Suspend" : "Activate"}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "assignments" && (
        <section className="relative pt-2">
          <ScrollLine orientation="horizontal" className="absolute inset-x-0 top-0" />
          {asgLoading && <Skeleton className="h-36" />}
          {assignments?.length === 0 && (
            <StateBlock kind="empty" title="No provider assignments" description="Create a scoped assignment to connect a provider." />
          )}
          <div className="divide-y divide-line">
            {assignments?.map((asg, idx) => (
              <Reveal
                key={asg.id}
                variant="up"
                delayMs={idx * 45}
                className="flex flex-wrap items-center justify-between gap-4 py-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-ink">{asg.provider_name} → @{asg.citizen_handle}</p>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", STATUS_BADGE[asg.status])}>
                      {asg.status}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    {asg.organization_name} · Scopes: {asg.allowed_scopes.join(", ")}
                  </p>
                </div>
                {asg.status === "active" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-high hover:bg-high-bg"
                    onClick={() =>
                      endAssignment.mutate(asg.id, {
                        onSuccess: () => notify({ tone: "info", title: "Assignment ended" }),
                      })
                    }
                  >
                    End assignment
                  </Button>
                )}
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {tab === "governance" && (
        <div className="space-y-6">
          <Card>
            <CardHeader
              icon={<Sliders />}
              title="Platform feature kill switches"
              action={
                <span className="text-xs text-muted">
                  {governance?.governance_enforced ? "Fail-closed sign-off enforcement active" : "Runtime governance gates"}
                </span>
              }
            />
            <ul className="grid gap-x-8 divide-y divide-line border-t border-line md:grid-cols-2">
              {(
                [
                  { flag: "checkins", gateKey: "checkins", label: "Wellbeing check-ins", body: "Preventive check-in workflow & crisis escalation." },
                  { flag: "assistant", gateKey: "assistant", label: "AI Assistant", body: "Conversational preventive support with safety guardrails." },
                  { flag: "consultations", gateKey: "provider_portal", label: "Consultations", body: "Provider visit & consultation requests." },
                  { flag: "provider_portal", gateKey: "provider_portal", label: "Provider portal", body: "Scoped provider views & append-only follow-ups." },
                  { flag: "later_previews", gateKey: "regional_advisories", label: "Regional advisories & devices", body: "k-anonymized regional fusion & Phase 2 modules." },
                ] as { flag: keyof FeatureFlags; gateKey: "checkins" | "assistant" | "provider_portal" | "regional_advisories"; label: string; body: string }[]
              ).map(({ flag, gateKey, label, body }) => {
                const on = !!features?.[flag];
                const readiness = governance?.feature_readiness.find((r) => r.feature_key === gateKey);
                const blocking = readiness?.blocking_signoff_codes ?? [];
                return (
                  <li key={flag} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{label}</p>
                      <p className="text-xs text-muted">{body}</p>
                      {blocking.length > 0 ? (
                        <p className="mt-1 text-[11px] font-medium text-accent-600">
                          Awaiting sign-off: {blocking.join(", ")}
                        </p>
                      ) : readiness ? (
                        <p className="mt-1 text-[11px] font-medium text-low">All required governance gates approved</p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={`Toggle ${label}`}
                      disabled={!features || setFeature.isPending}
                      onClick={() =>
                        setFeature.mutate(
                          { flag, enabled: !on },
                          {
                            onSuccess: () => notify({ tone: "info", title: `${label} ${!on ? "enabled" : "disabled"}` }),
                            onError: (err) => notify({ tone: "error", title: `Cannot update ${label}`, description: err.message }),
                          },
                        )
                      }
                      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", on ? "bg-sky-500" : "bg-line")}
                    >
                      <span className={cn("absolute left-0.5 top-0.5 size-5 rounded-full bg-white transition-transform duration-200", on && "translate-x-5")} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <CardHeader
              icon={<ShieldConsentIcon />}
              title="Clinical, legal & public-health sign-offs"
              action={
                <span className="text-xs text-muted">
                  {governance
                    ? `${governance.signoffs.filter((s) => s.status === "approved").length} / ${governance.signoffs.length} approved`
                    : "Loading gates…"}
                </span>
              }
            />
            <p className="mb-4 text-xs text-muted">
              Gated features remain off in production until every required sign-off is approved. Revoking a gate disables dependent features immediately.
            </p>
            <ul className="divide-y divide-line border-t border-line">
              {governance?.signoffs.map((gate) => (
                <li key={gate.code} className="flex flex-wrap items-start justify-between gap-4 py-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-ink">{gate.code}</span>
                      <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", STATUS_BADGE[gate.status])}>
                        {gate.status}
                      </span>
                      <span className="rounded-full bg-neutral-bg px-2.5 py-0.5 text-[11px] text-muted">
                        {GOVERNANCE_CATEGORY_LABEL[gate.category] ?? gate.category}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-ink">{gate.title}</p>
                    <p className="text-xs text-muted">{gate.description}</p>
                    <p className="text-[11px] text-ink-soft">
                      Gates: <span className="font-medium">{gate.required_for_features.join(", ")}</span>
                      {gate.reviewer_name && (
                        <>
                          {" · "}Reviewer: <span className="font-medium">{gate.reviewer_name}</span>
                          {gate.reviewer_role ? ` (${gate.reviewer_role})` : ""}
                        </>
                      )}
                      {gate.evidence_reference && (
                        <>
                          {" · "}Evidence: <span className="font-mono">{gate.evidence_reference}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {gate.status !== "approved" ? (
                      <Button size="sm" variant="accent" onClick={() => openSignoffDialog(gate)}>
                        Record sign-off
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-high hover:bg-high-bg"
                        disabled={updateSignoff.isPending}
                        onClick={() =>
                          updateSignoff.mutate(
                            { code: gate.code, input: { status: "revoked", notes: "Revoked via Admin Governance console." } },
                            {
                              onSuccess: () =>
                                notify({
                                  tone: "info",
                                  title: `${gate.code} revoked`,
                                  description: "Dependent runtime features were automatically disabled.",
                                }),
                              onError: (err) => notify({ tone: "error", title: "Revocation failed", description: err.message }),
                            },
                          )
                        }
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader icon={<FileCheck2 />} title="Risk rule versions" />
              <ul className="divide-y divide-line border-t border-line">
                {rules?.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-ink">{r.use_case_code}</p>
                      <p className="text-xs text-muted">{r.rule_model_version}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", STATUS_BADGE[r.status])}>
                        {r.status}
                      </span>
                      {r.status !== "active" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            updateRuleStatus.mutate(
                              { ruleId: r.id, status: "active" },
                              { onSuccess: () => notify({ tone: "success", title: `Activated ${r.rule_model_version}` }) },
                            )
                          }
                        >
                          Activate
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            updateRuleStatus.mutate(
                              { ruleId: r.id, status: "retired" },
                              { onSuccess: () => notify({ tone: "info", title: `Retired ${r.rule_model_version}` }) },
                            )
                          }
                        >
                          Retire
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader icon={<CloudSun />} title="Consent purposes (v1)" />
              <ul className="divide-y divide-line border-t border-line">
                {purposes?.map((p) => (
                  <li key={p.code} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-ink">{p.title}</p>
                      <p className="text-xs text-muted">{p.code} · {p.version}</p>
                    </div>
                    <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                      {p.required ? "Required" : "Optional"}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}

      {tab === "audit" && (
        <section className="relative pt-2">
          <ScrollLine orientation="horizontal" className="absolute inset-x-0 top-0" />
          {audLoading && <Skeleton className="h-44" />}
          <div className="divide-y divide-line">
            {auditEvents?.map((ev, idx) => (
              <Reveal
                key={ev.id}
                variant="up"
                delayMs={idx * 35}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-ink">{ev.event_type}</p>
                  <p className="text-xs text-muted">
                    Actor: {ev.actor_role} · Target: {ev.target_type} · {ev.request_id}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", STATUS_BADGE[ev.outcome])}>
                    {ev.outcome}
                  </span>
                  <span className="text-xs text-muted">{relativeTime(ev.occurred_at)}</span>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {tab === "assistant" && <RoleAssistantWorkspace role="admin" />}

      {tab === "settings" && <PortalSettingsPanel role="admin" />}

      <Dialog
        open={orgDialog}
        onClose={() => {
          setOrgDialog(false);
          setIssuedOrgCreds(null);
        }}
        title={issuedOrgCreds ? "Clinic official credentials issued" : "Register health center / organization"}
        description={
          issuedOrgCreds
            ? "Share these one-time credentials with the organization's official. In production, this password is shown once and must be changed on first sign-in."
            : "Approve a new health center, clinic, hospital, or public-health program and issue official login credentials."
        }
      >
        {issuedOrgCreds ? (
          <div className="space-y-4">
            <div className="space-y-2.5 border-l-[3px] border-sky-500 bg-sky-50/60 p-4 text-sm">
              <p className="flex items-center gap-2 font-semibold text-ink">
                <KeyRound className="size-4 text-sky-600" aria-hidden />
                {issuedOrgCreds.organization.name} ({issuedOrgCreds.organization.administrative_area})
              </p>
              <dl className="grid grid-cols-[120px_1fr] gap-y-1.5 text-xs">
                <dt className="text-muted">Official email</dt>
                <dd className="font-mono font-semibold text-ink">{issuedOrgCreds.official_email}</dd>
                <dt className="text-muted">Temp password</dt>
                <dd className="font-mono font-semibold text-sky-700">{issuedOrgCreds.temporary_password}</dd>
                <dt className="text-muted">Invite code</dt>
                <dd className="font-mono text-ink">{issuedOrgCreds.invite_code}</dd>
                <dt className="text-muted">Expires</dt>
                <dd className="text-ink-soft">{formatDate(issuedOrgCreds.expires_at)}</dd>
              </dl>
            </div>
            <p className="text-xs text-muted">
              This organization official can now sign in at <code>/sign-in</code> to manage doctors, nurses, and anonymized area uploads in <code>/facility</code>.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={onCopyOrgCreds}>
                {copiedOrg ? <Check /> : <Copy />} {copiedOrg ? "Copied" : "Copy credentials"}
              </Button>
              <Button
                variant="accent"
                onClick={() => {
                  setOrgDialog(false);
                  setIssuedOrgCreds(null);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={onCreateOrg} className="space-y-4">
            <Field id="org-name" label="Organization name">
              <input id="org-name" className={inputClass} placeholder="e.g. Kigali Central Preventive Clinic" value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
            </Field>
            <Field id="org-type" label="Type">
              <Select
                id="org-type"
                value={orgType}
                onChange={setOrgType}
                options={[
                  { value: "health_center", label: "Health center" },
                  { value: "hospital", label: "Hospital" },
                  { value: "clinic", label: "Clinic" },
                  { value: "public_health_program", label: "Public health program" },
                ]}
              />
            </Field>
            <Field id="org-area" label="Administrative area">
              <input id="org-area" className={inputClass} value={orgArea} onChange={(e) => setOrgArea(e.target.value)} required />
            </Field>
            <Field id="org-email" label="Clinic official email" optional hint="Auto-generated if left blank">
              <input
                id="org-email"
                type="email"
                className={inputClass}
                placeholder="official@clinic.albo.example"
                value={orgOfficialEmail}
                onChange={(e) => setOrgOfficialEmail(e.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setOrgDialog(false)}>Cancel</Button>
              <Button type="submit" variant="accent" disabled={createOrg.isPending}>
                {createOrg.isPending ? "Registering…" : "Register & issue credentials"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog open={asgDialog} onClose={() => setAsgDialog(false)} title="Create provider assignment">
        <form onSubmit={onCreateAssignment} className="space-y-4">
          <Field id="asg-provider" label="Provider name">
            <input id="asg-provider" className={inputClass} value={providerName} onChange={(e) => setProviderName(e.target.value)} required />
          </Field>
          <Field id="asg-citizen" label="Citizen handle">
            <input id="asg-citizen" className={inputClass} value={citizenHandle} onChange={(e) => setCitizenHandle(e.target.value)} required />
          </Field>
          <Field id="asg-org" label="Organization">
            <input id="asg-org" className={inputClass} value={asgOrg} onChange={(e) => setAsgOrg(e.target.value)} required />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAsgDialog(false)}>Cancel</Button>
            <Button type="submit" disabled={createAssignment.isPending}>Create assignment</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={!!activeSignoff}
        onClose={() => setActiveSignoff(null)}
        title={activeSignoff ? `Record sign-off — ${activeSignoff.code}` : "Record governance sign-off"}
      >
        {activeSignoff && (
          <form onSubmit={onApproveSignoff} className="space-y-4">
            <p className="text-xs text-muted">{activeSignoff.title}</p>
            <Field id="gov-reviewer-name" label="Reviewer full name">
              <input
                id="gov-reviewer-name"
                className={inputClass}
                placeholder="e.g. Dr. Clinical Reviewer"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                required
              />
            </Field>
            <Field id="gov-reviewer-role" label="Reviewer role / authority">
              <input
                id="gov-reviewer-role"
                className={inputClass}
                placeholder="e.g. Clinical Safety Lead / Data Protection Officer"
                value={reviewerRole}
                onChange={(e) => setReviewerRole(e.target.value)}
                required
              />
            </Field>
            <Field id="gov-reviewer-org" label="Organization" optional>
              <input
                id="gov-reviewer-org"
                className={inputClass}
                placeholder="e.g. MoH / RBC / NCSA Oversight"
                value={reviewerOrg}
                onChange={(e) => setReviewerOrg(e.target.value)}
              />
            </Field>
            <Field id="gov-evidence" label="Evidence / approval reference" hint="Document ID, NCSA registration number, or MoH memo reference">
              <input
                id="gov-evidence"
                className={inputClass}
                placeholder="e.g. NCSA-REG-2026-001 or MOH-CLINICAL-SIGNOFF-01"
                value={evidenceRef}
                onChange={(e) => setEvidenceRef(e.target.value)}
                required
              />
            </Field>
            <Field id="gov-notes" label="Approval notes" optional>
              <textarea
                id="gov-notes"
                rows={2}
                className={inputClass}
                value={signoffNotes}
                onChange={(e) => setSignoffNotes(e.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setActiveSignoff(null)}>Cancel</Button>
              <Button type="submit" variant="accent" disabled={updateSignoff.isPending}>
                {updateSignoff.isPending ? "Recording…" : "Approve & record"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
