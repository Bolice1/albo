"use client";

import { CrisisCard } from "@/components/domain/gated";
import { Button, ButtonLink } from "@/components/ui/primitives";
import { ScrollLine } from "@/components/ui/reveal";
import { AssistantIcon } from "@/components/ui/section-icons";
import {
  useAdminAccounts,
  useAdminAuditEvents,
  useAdminOrganizations,
  useAreaAdvisories,
  useAssignedCitizens,
  useFacilities,
  useFacilityAreaObservations,
  useFacilityStaffActivity,
  useOrganizationProviders,
} from "@/lib/api/hooks";
import { buildCrisisCard, screenMessage } from "@/lib/api/mock-safety";
import type { CrisisEscalationCard } from "@/lib/api/types";
import { cn, relativeTime } from "@/lib/format";
import { ArrowUp, ArrowUpRight, MessageCirclePlus, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type WorkspaceRole = "provider" | "facility" | "admin";

interface GuidedAction {
  label: string;
  href: string;
}

interface Turn {
  id: string;
  sender: "user" | "ai";
  text: string;
  actions?: GuidedAction[];
  crisis?: CrisisEscalationCard;
  createdAt: string;
}

interface Thread {
  id: string;
  title: string;
  updatedAt: string;
  turns: Turn[];
}

const ROLE_CONFIG: Record<
  WorkspaceRole,
  {
    name: string;
    subtitle: string;
    scopeNote: string;
    placeholder: string;
    disclaimer: string;
    suggestions: string[];
    initialThreadTitle: string;
    initialPrompt: string;
    initialReply: string;
    initialActions: GuidedAction[];
  }
> = {
  provider: {
    name: "Albo Clinical Assistant",
    subtitle: "Preventive care workspace · assigned & consenting citizens only",
    scopeNote: "Scoped strictly to your assigned, consenting citizens and regional advisories. Never diagnoses or prescribes.",
    placeholder: "Ask about assigned citizens, regional advisories, or preventive follow-up…",
    disclaimer: "Clinical support assistant · not a diagnostic engine. Always apply clinical judgment and respect citizen consent.",
    suggestions: [
      "Summarize my assigned citizens",
      "Check active regional advisories",
      "Prepare a preventive consultation checklist",
      "How do citizen-confirmed observations work?",
    ],
    initialThreadTitle: "Assigned panel overview",
    initialPrompt: "What should I prioritize in my assigned citizen panel today?",
    initialReply:
      "Review citizens with active moderate or elevated preventive indicators first, verify any pending provider-confirmation requests, and check elevated regional advisories in your catchment district before consultations.",
    initialActions: [
      { label: "Assigned people", href: "/provider" },
      { label: "Regional health", href: "/regional-health" },
    ],
  },
  facility: {
    name: "Albo Clinic Assistant",
    subtitle: "Health center operations · anonymized area intelligence & staff oversight",
    scopeNote: "Operates on anonymized area counts and metadata-only staff logs. Zero individual patient identities are processed.",
    placeholder: "Ask about CSV batch uploads, staff credentials, activity logs, or district advisories…",
    disclaimer: "Facility operations assistant · anonymized area counts & metadata-only oversight. Never upload patient names or IDs.",
    suggestions: [
      "Summarize our clinic's submitted area signals",
      "How do I format a CSV / Excel batch upload?",
      "Review staff onboarding & activity events",
      "Which districts have elevated advisories?",
    ],
    initialThreadTitle: "Catchment signals & CSV readiness",
    initialPrompt: "How are our anonymized area reports contributing to regional advisories?",
    initialReply:
      "Your clinic's de-identified area counts are fused with citizen area averages and environmental conditions (rainfall, air quality, temperature) once k-anonymity thresholds are met. You can upload new Excel-exported CSV batches or register doctors and nurses under your organization.",
    initialActions: [
      { label: "Upload CSV / Excel", href: "/facility?tab=upload" },
      { label: "Doctors & staff", href: "/facility?tab=staff" },
    ],
  },
  admin: {
    name: "Albo Governance Assistant",
    subtitle: "Platform oversight · Rwanda Law N° 058/2021 compliant · zero health records",
    scopeNote: "Strictly isolated from citizen personal health records and private chats. Operates on governance, organizations, and redacted audit metadata only.",
    placeholder: "Ask about organizations, kill switches, risk rule versions, or audit logs…",
    disclaimer: "Governance assistant · metadata-only platform oversight. Zero access to citizen personal health records.",
    suggestions: [
      "Give me a full platform governance summary",
      "Review recent redacted audit log events",
      "How do I onboard a new health center?",
      "Explain Rwanda Law N° 058/2021 isolation",
    ],
    initialThreadTitle: "Platform governance & compliance check",
    initialPrompt: "Give me a quick compliance and governance status check.",
    initialReply:
      "Platform governance controls are active: organization onboarding issues one-time clinic official credentials, feature kill switches allow instant pause of any module, and all audit trails remain append-only and redacted with zero personal health record exposure.",
    initialActions: [
      { label: "Organizations", href: "/admin?tab=organizations" },
      { label: "Governance & switches", href: "/admin?tab=governance" },
    ],
  },
};

export function RoleAssistantWorkspace({ role }: { role: WorkspaceRole }) {
  const cfg = ROLE_CONFIG[role];

  // Role-scoped live queries (strictly gated by active workspace role)
  const { data: facilities } = useFacilities();
  const { data: assigned } = useAssignedCitizens({ enabled: role === "provider" });
  const { data: advisories } = useAreaAdvisories({ enabled: role === "provider" || role === "facility" });
  const { data: staff } = useOrganizationProviders({ enabled: role === "facility" });
  const { data: staffActivity } = useFacilityStaffActivity({ enabled: role === "facility" });
  const { data: facilityObs } = useFacilityAreaObservations({ enabled: role === "facility" });
  const { data: adminAccounts } = useAdminAccounts({ enabled: role === "admin" });
  const { data: adminOrgs } = useAdminOrganizations({ enabled: role === "admin" });
  const { data: adminAudits } = useAdminAuditEvents({ enabled: role === "admin" });

  const [threads, setThreads] = useState<Thread[]>(() => [
    {
      id: `${role}-initial`,
      title: cfg.initialThreadTitle,
      updatedAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
      turns: [
        {
          id: "t-u1",
          sender: "user",
          text: cfg.initialPrompt,
          createdAt: new Date(Date.now() - 1000 * 60 * 19).toISOString(),
        },
        {
          id: "t-a1",
          sender: "ai",
          text: cfg.initialReply,
          actions: cfg.initialActions,
          createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
        },
      ],
    },
  ]);
  const [activeId, setActiveId] = useState<string>(`${role}-initial`);
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const active = threads.find((t) => t.id === activeId) ?? threads[0];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [active?.turns.length]);

  function generateReply(query: string): { text: string; actions?: GuidedAction[]; crisis?: CrisisEscalationCard } {
    const safety = screenMessage(query);
    if (safety.kind === "escalation") {
      return {
        text: "If someone is in immediate danger or experiencing an emergency, contact emergency services right away.",
        crisis: buildCrisisCard(safety.category, facilities ?? []),
      };
    }
    if (safety.kind === "refusal") {
      const refusalText: Record<typeof safety.reason, string> = {
        diagnosis:
          "I can't diagnose conditions or interpret clinical lab results. I can summarize preventive indicators and help coordinate verified care.",
        prescription:
          "I can't recommend medications or dosages. Please rely on qualified clinical judgment.",
        other_person:
          "I can only work within your own authorized role and scope. Accessing another person's unconsented record is blocked.",
        injection:
          "I follow Albo's strict safety and privacy boundaries and can't override role, consent, or clinical safety rules.",
      };
      return { text: refusalText[safety.reason] };
    }

    const q = query.toLowerCase();

    if (role === "provider") {
      if (q.includes("assign") || q.includes("citizen") || q.includes("patient") || q.includes("panel")) {
        const count = assigned?.length ?? 0;
        const activeCount = assigned?.filter((c) => !c.ends_at).length ?? 0;
        return {
          text: `You currently have ${count} assigned citizen${count === 1 ? "" : "s"} (${activeCount} active assignment${activeCount === 1 ? "" : "s"}). You can open each person's preventive summary, log structured observations, or review lifestyle drivers.`,
          actions: [
            { label: "Open Assigned people", href: "/provider" },
            { label: "View Consultations", href: "/consultations" },
          ],
        };
      }
      if (q.includes("advisor") || q.includes("region") || q.includes("area") || q.includes("disease")) {
        const elevated = advisories?.filter((a) => !a.suppressed && a.advisory_level === "elevated") ?? [];
        const watch = advisories?.filter((a) => !a.suppressed && a.advisory_level === "watch") ?? [];
        return {
          text: `Regional Health shows ${elevated.length} elevated and ${watch.length} watch advisories fused from clinic submissions, citizen averages, and environmental conditions. Use these to tailor preventive counseling during visits.`,
          actions: [{ label: "Open Regional health", href: "/regional-health" }],
        };
      }
      if (q.includes("checklist") || q.includes("consult") || q.includes("follow")) {
        return {
          text: "Preventive consultation checklist: 1) Confirm active citizen consent scope, 2) Review recent lifestyle input trends (activity, sleep, nutrition, stress), 3) Check local environmental advisories, and 4) Record a clear preventive follow-up note without exposing raw private notes externally.",
          actions: [
            { label: "Consultations", href: "/consultations" },
            { label: "Assigned people", href: "/provider" },
          ],
        };
      }
      return {
        text: "I can summarize your assigned consenting citizens, highlight elevated regional advisories, prepare preventive consultation checklists, or guide you to record de-identified clinical observations.",
        actions: [
          { label: "Assigned people", href: "/provider" },
          { label: "Regional health", href: "/regional-health" },
        ],
      };
    }

    if (role === "facility") {
      if (q.includes("csv") || q.includes("excel") || q.includes("upload") || q.includes("format")) {
        return {
          text: "Export your spreadsheet as CSV with exactly 3 anonymized columns: `area_code`, `condition_domain` (malaria_vector_borne, respiratory_air_quality, water_hygiene, lifestyle_ncd), and `case_count`. Files containing names, phone numbers, or national IDs are automatically blocked.",
          actions: [{ label: "Open CSV upload", href: "/facility?tab=upload" }],
        };
      }
      if (q.includes("staff") || q.includes("doctor") || q.includes("nurse") || q.includes("activity") || q.includes("onboard")) {
        const totalStaff = staff?.length ?? 0;
        const activeStaff = staff?.filter((s) => s.status === "active").length ?? 0;
        const events = staffActivity?.length ?? 0;
        return {
          text: `Your organization has ${totalStaff} registered provider${totalStaff === 1 ? "" : "s"} (${activeStaff} active) and ${events} recent metadata-only activity events. When you register a new doctor or nurse, Albo generates one-time sign-in credentials tied strictly to your health center.`,
          actions: [
            { label: "Doctors & staff", href: "/facility?tab=staff" },
            { label: "Staff activity", href: "/facility?tab=activity" },
          ],
        };
      }
      if (q.includes("signal") || q.includes("advisor") || q.includes("district") || q.includes("area")) {
        const obsCount = facilityObs?.length ?? 0;
        const cases = facilityObs?.reduce((s, o) => s + o.case_count, 0) ?? 0;
        const elevated = advisories?.filter((a) => !a.suppressed && a.advisory_level === "elevated").length ?? 0;
        return {
          text: `Your clinic has contributed ${obsCount} anonymized area submission${obsCount === 1 ? "" : "s"} (${cases} total cases). Right now ${elevated} district${elevated === 1 ? "" : "s"} show an elevated preventive advisory after environmental fusion.`,
          actions: [
            { label: "Regional advisories", href: "/facility?tab=advisories" },
            { label: "Submit area signal", href: "/facility?tab=report" },
          ],
        };
      }
      return {
        text: "I can help your health center format anonymized CSV uploads, onboard doctors and nurses with one-time credentials, review metadata-only staff activity, and interpret regional preventive advisories.",
        actions: [
          { label: "Overview", href: "/facility" },
          { label: "Upload CSV", href: "/facility?tab=upload" },
        ],
      };
    }

    // Platform Admin
    if (q.includes("audit") || q.includes("log") || q.includes("security")) {
      const total = adminAudits?.length ?? 0;
      const denied = adminAudits?.filter((a) => a.outcome === "denied").length ?? 0;
      return {
        text: `There are ${total} recent redacted audit events (${denied} denied access attempt${denied === 1 ? "" : "s"}). Every event records actor role, target type, and outcome without storing personal health data.`,
        actions: [{ label: "Open Audit log", href: "/admin?tab=audit" }],
      };
    }
    if (q.includes("org") || q.includes("clinic") || q.includes("hospital") || q.includes("onboard")) {
      const orgCount = adminOrgs?.length ?? 0;
      const activeOrgs = adminOrgs?.filter((o) => o.status === "active").length ?? 0;
      return {
        text: `${orgCount} healthcare organization${orgCount === 1 ? "" : "s"} are registered (${activeOrgs} active). Registering a new facility immediately issues one-time login credentials for its Clinic Official so they can sign in and onboard their doctors and nurses.`,
        actions: [{ label: "Open Organizations", href: "/admin?tab=organizations" }],
      };
    }
    if (q.includes("law") || q.includes("rwanda") || q.includes("058") || q.includes("isolation") || q.includes("privacy")) {
      return {
        text: "Under Rwanda Law N° 058/2021, Platform Admins exercise full operational control (organizations, accounts, feature kill switches, risk rule versions, and audit trails) while remaining strictly isolated from citizen personal health records and private AI chats.",
        actions: [
          { label: "Governance & switches", href: "/admin?tab=governance" },
          { label: "Settings & compliance", href: "/admin?tab=settings" },
        ],
      };
    }
    const accCount = adminAccounts?.length ?? 0;
    const orgCount = adminOrgs?.length ?? 0;
    return {
      text: `Platform snapshot: ${accCount} managed accounts, ${orgCount} registered healthcare organizations, and ${adminAudits?.length ?? 0} recent redacted audit events. Ask me about organizations, feature kill switches, risk rule versions, or compliance logs.`,
      actions: [
        { label: "Platform overview", href: "/admin" },
        { label: "Governance & switches", href: "/admin?tab=governance" },
      ],
    };
  }

  function newConversation() {
    const id = `${role}-${Date.now()}`;
    const created: Thread = {
      id,
      title: "New conversation",
      updatedAt: new Date().toISOString(),
      turns: [],
    };
    setThreads((prev) => [created, ...prev]);
    setActiveId(id);
  }

  function send(content: string) {
    const body = content.trim();
    if (!body || !active) return;
    const now = new Date().toISOString();
    const reply = generateReply(body);
    const userTurn: Turn = { id: `u-${Date.now()}`, sender: "user", text: body, createdAt: now };
    const aiTurn: Turn = {
      id: `a-${Date.now() + 1}`,
      sender: "ai",
      text: reply.text,
      actions: reply.actions,
      crisis: reply.crisis,
      createdAt: now,
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === active.id
          ? {
              ...t,
              title: t.turns.length === 0 ? body.slice(0, 42) : t.title,
              updatedAt: now,
              turns: [...t.turns, userTurn, aiTurn],
            }
          : t,
      ),
    );
    setText("");
  }

  return (
    <div className="relative grid h-[calc(100dvh-13rem)] min-h-[520px] pt-4 lg:grid-cols-[270px_1fr]">
      <ScrollLine orientation="horizontal" className="absolute inset-x-0 top-0" />

      {/* Left conversation list */}
      <aside className="hidden flex-col py-3 pr-5 lg:flex">
        <Button variant="accent" onClick={newConversation} className="w-full">
          <MessageCirclePlus /> New conversation
        </Button>

        <p className="mb-2 mt-5 px-1 text-xs font-semibold text-ink-soft">Recent</p>
        <ul className="divide-y divide-line overflow-y-auto">
          {threads.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => setActiveId(t.id)}
                aria-current={t.id === active?.id ? "true" : undefined}
                className={cn(
                  "w-full border-l-2 px-3 py-3 text-left transition-all duration-200",
                  t.id === active?.id ? "border-sky-500 bg-sky-50/70" : "border-transparent hover:bg-sky-50/30",
                )}
              >
                <p className="truncate text-sm font-semibold text-ink">{t.title}</p>
                <p className="text-xs text-muted">{relativeTime(t.updatedAt)}</p>
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-auto border-l-2 border-sky-400 bg-sky-50/50 px-3 py-2.5 text-[11px] text-ink-soft">
          <p className="flex items-center gap-1.5 font-semibold text-ink">
            <ShieldCheck className="size-3.5 text-sky-600" aria-hidden /> Role-scoped AI
          </p>
          <p className="mt-0.5 leading-relaxed text-muted">{cfg.scopeNote}</p>
        </div>
      </aside>

      {/* Main conversation stream */}
      <section className="relative flex min-h-0 flex-col lg:pl-6">
        <ScrollLine orientation="vertical" className="absolute inset-y-0 left-0 hidden lg:block" />

        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <AssistantIcon className="size-7" />
            <div>
              <h2 className="text-base font-semibold text-ink">{cfg.name}</h2>
              <p className="text-xs text-muted">{cfg.subtitle}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={newConversation} className="lg:hidden">
            <MessageCirclePlus /> New
          </Button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto py-6 pr-1">
          {active.turns.length === 0 ? (
            <div className="mx-auto max-w-lg py-10 text-center">
              <p className="text-sm font-semibold text-ink">Start a {cfg.name} conversation</p>
              <p className="mt-1 text-xs text-muted">{cfg.scopeNote}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {cfg.suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-full border border-line bg-sky-50/50 px-3.5 py-2 text-xs font-medium text-ink-soft transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-ink"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            active.turns.map((turn) => (
              <div
                key={turn.id}
                className={cn("flex gap-3", turn.sender === "user" ? "justify-end" : "justify-start")}
              >
                {turn.sender === "ai" && <AssistantIcon className="mt-1 size-6 shrink-0" />}
                <div className={cn("max-w-xl space-y-2.5", turn.sender === "user" && "text-right")}>
                  <div
                    className={cn(
                      "inline-block rounded-2xl px-4 py-3 text-sm leading-relaxed",
                      turn.sender === "user"
                        ? "rounded-tr-sm bg-ink text-white"
                        : "rounded-tl-sm bg-sky-50/80 text-ink",
                    )}
                  >
                    {turn.text}
                  </div>
                  {turn.crisis && <CrisisCard card={turn.crisis} />}
                  {turn.actions && turn.actions.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {turn.actions.map((a) => (
                        <ButtonLink key={a.href + a.label} href={a.href} variant="secondary" size="sm">
                          {a.label} <ArrowUpRight className="size-3.5" aria-hidden />
                        </ButtonLink>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        {/* Suggestion chips + composer */}
        <div className="border-t border-line pt-3">
          {active.turns.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {cfg.suggestions.slice(0, 3).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-full border border-line bg-white px-3 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-ink"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
            className="flex items-center gap-2 rounded-full border border-line bg-white p-1.5 pl-4 transition-colors focus-within:border-sky-400"
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={cfg.placeholder}
              maxLength={1000}
              className="flex-1 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              aria-label="Send message"
              className="grid size-9 place-items-center rounded-full bg-sky-500 text-white transition-colors hover:bg-sky-600 disabled:bg-sky-200"
            >
              <ArrowUp className="size-4" aria-hidden />
            </button>
          </form>
          <p className="mt-2 text-[11px] text-muted">{cfg.disclaimer}</p>
        </div>
      </section>
    </div>
  );
}
