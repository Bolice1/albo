"use client";

import { PageHeader, Skeleton, StateBlock, StatCard } from "@/components/domain";
import { Dialog } from "@/components/ui/dialog";
import { Button, Card, CardHeader, Field, inputClass } from "@/components/ui/primitives";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import { useToast } from "@/components/ui/toast";
import {
  useAdminAccounts,
  useAdminAssignRole,
  useAdminAssignments,
  useAdminAuditEvents,
  useAdminCreateAssignment,
  useAdminCreateOrganization,
  useAdminEndAssignment,
  useAdminOrganizations,
  useAdminRevokeRole,
  useAdminRuleVersions,
  useAdminTriggerEnvironmentIngest,
  useAdminUpdateAccountStatus,
  useConsentPurposes,
} from "@/lib/api/hooks";
import type { AdminOrganization, AdminProviderAssignment, AppRole } from "@/lib/api/types";
import { cn, formatDate, relativeTime } from "@/lib/format";
import {
  ArrowUpRight,
  Building2,
  CloudSun,
  FileCheck2,
  Link2,
  Plus,
  RefreshCw,
  ScrollText,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

type AdminTab = "overview" | "accounts" | "organizations" | "assignments" | "governance" | "audit";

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
  const tab: AdminTab = (["overview", "accounts", "organizations", "assignments", "governance", "audit"] as const).includes(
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

  const updateStatus = useAdminUpdateAccountStatus();
  const assignRole = useAdminAssignRole();
  const revokeRole = useAdminRevokeRole();
  const createOrg = useAdminCreateOrganization();
  const createAssignment = useAdminCreateAssignment();
  const endAssignment = useAdminEndAssignment();
  const triggerIngest = useAdminTriggerEnvironmentIngest();
  const { notify } = useToast();

  const [orgDialog, setOrgDialog] = useState(false);
  const [asgDialog, setAsgDialog] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState<AdminOrganization["type"]>("health_center");
  const [orgArea, setOrgArea] = useState("Demo District North");

  const [providerName, setProviderName] = useState("");
  const [citizenHandle, setCitizenHandle] = useState("");
  const [asgOrg, setAsgOrg] = useState("Demo Hills Health Centre");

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
      { name: orgName, type: orgType, administrative_area: orgArea },
      {
        onSuccess: () => {
          notify({ tone: "success", title: "Organization created", description: orgName.trim() });
          setOrgName("");
          setOrgDialog(false);
        },
      },
    );
  }

  function onCreateAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!providerName.trim() || !citizenHandle.trim()) return;
    const allowed_scopes: AdminProviderAssignment["allowed_scopes"] = ["risk_assessments", "follow_ups"];
    createAssignment.mutate(
      {
        provider_name: providerName,
        citizen_handle: citizenHandle,
        organization_name: asgOrg,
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
    triggerIngest.mutate(undefined, {
      onSuccess: (res) =>
        notify({
          tone: "success",
          title: "Environment ingest triggered",
          description: `Updated ${res.ingested} observations across ${res.area_count} areas.`,
        }),
    });
  }

  const TITLES: Record<AdminTab, { title: string; description: string }> = {
    overview: { title: "Admin overview", description: "Platform health, governance catalogs, and recent redacted audit activity." },
    accounts: { title: "Accounts & roles", description: "Manage account lifecycle status and role assignments." },
    organizations: { title: "Organizations", description: "Verified health facilities, clinics, and public-health units." },
    assignments: { title: "Provider assignments", description: "Scoped relationships connecting providers to consenting citizens." },
    governance: { title: "Governance & ingest", description: "Approved risk rule versions, consent purposes, and environmental feeds." },
    audit: { title: "Audit log", description: "Append-only redacted security and governance events." },
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={TITLES[tab].title}
        description={TITLES[tab].description}
        action={
          tab === "organizations" ? (
            <Button size="sm" onClick={() => setOrgDialog(true)}>
              <Plus /> Add organization
            </Button>
          ) : tab === "assignments" ? (
            <Button size="sm" onClick={() => setAsgDialog(true)}>
              <Plus /> New assignment
            </Button>
          ) : tab === "governance" || tab === "overview" ? (
            <Button size="sm" variant="secondary" disabled={triggerIngest.isPending} onClick={onRunIngest}>
              <RefreshCw className={triggerIngest.isPending ? "animate-spin" : undefined} />
              Run environment ingest
            </Button>
          ) : undefined
        }
      />

      {tab === "overview" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={<Users />} label="Accounts" value={accounts?.length ?? "–"} foot="Synthetic directory" />
            <StatCard icon={<Building2 />} label="Organizations" value={orgs?.length ?? "–"} foot="Verified entities" />
            <StatCard icon={<Link2 />} label="Active assignments" value={assignments?.filter((a) => a.status === "active").length ?? "–"} foot="Scoped access" />
            <StatCard icon={<ScrollText />} label="Audit events" value={auditEvents?.length ?? "–"} foot="Redacted metadata" />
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {orgLoading && <Skeleton className="h-36" />}
          {orgs?.map((org) => (
            <Card key={org.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">{org.name}</p>
                  <p className="mt-0.5 text-xs text-muted">{org.administrative_area}</p>
                </div>
                <span className="rounded-full bg-low-bg px-2.5 py-0.5 text-[11px] font-medium text-low">
                  {org.status}
                </span>
              </div>
              <p className="mt-4 text-xs text-ink-soft">
                Type: <span className="font-medium">{org.type.replace(/_/g, " ")}</span> · {org.member_count} members
              </p>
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
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader icon={<FileCheck2 />} title="Risk rule versions" />
            <ul className="space-y-2.5">
              {rules?.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted/70 px-3.5 py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-ink">{r.use_case_code}</p>
                    <p className="text-xs text-muted">{r.rule_model_version}</p>
                  </div>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", STATUS_BADGE[r.status])}>
                    {r.status}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader icon={<CloudSun />} title="Consent purposes (v1)" />
            <ul className="space-y-2.5">
              {purposes?.map((p) => (
                <li key={p.code} className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted/70 px-3.5 py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-ink">{p.title}</p>
                    <p className="text-xs text-muted">{p.code} · {p.version}</p>
                  </div>
                  <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">
                    {p.required ? "Required" : "Optional"}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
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

      <Dialog open={orgDialog} onClose={() => setOrgDialog(false)} title="Create organization">
        <form onSubmit={onCreateOrg} className="space-y-4">
          <Field id="org-name" label="Organization name">
            <input id="org-name" className={inputClass} value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
          </Field>
          <Field id="org-type" label="Type">
            <select
              id="org-type"
              className={inputClass}
              value={orgType}
              onChange={(e) => setOrgType(e.target.value as AdminOrganization["type"])}
            >
              <option value="health_center">Health center</option>
              <option value="hospital">Hospital</option>
              <option value="clinic">Clinic</option>
              <option value="public_health_program">Public health program</option>
            </select>
          </Field>
          <Field id="org-area" label="Administrative area">
            <input id="org-area" className={inputClass} value={orgArea} onChange={(e) => setOrgArea(e.target.value)} required />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOrgDialog(false)}>Cancel</Button>
            <Button type="submit" disabled={createOrg.isPending}>Create</Button>
          </div>
        </form>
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
    </div>
  );
}
