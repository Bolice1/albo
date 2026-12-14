"use client";

import { CrisisCard } from "@/components/domain/gated";
import { AlboMark } from "@/components/shell/sidebar";
import { api } from "@/lib/api/client";
import {
  useAdminAccounts,
  useAdminAuditEvents,
  useAdminOrganizations,
  useAreaAdvisories,
  useAssignedCitizens,
  useConsents,
  useFacilities,
  useFacilityStaffActivity,
  useFeatures,
  useHealthInputs,
  useMe,
  useOrganizationProviders,
  useRiskAssessments,
} from "@/lib/api/hooks";
import { buildCrisisCard, screenMessage } from "@/lib/api/mock-safety";
import type { AssistantActionCode, CrisisEscalationCard } from "@/lib/api/types";
import { cn } from "@/lib/format";
import { ArrowUp, ArrowUpRight, RotateCcw, ShieldCheck, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const IS_LIVE_MODE = process.env.NEXT_PUBLIC_API_MODE === "live";

const LIVE_ACTION_LINKS: Partial<Record<AssistantActionCode, { label: string; href: string }>> = {
  view_facilities: { label: "Find Verified Care", href: "/care" },
  view_risk_detail: { label: "Inspect Indicator", href: "/risk" },
  start_check_in: { label: "Start Check-In", href: "/check-ins" },
  complete_check_in: { label: "Complete Check-In", href: "/check-ins" },
  manage_consents: { label: "Consent & Privacy", href: "/settings/consent" },
  contact_emergency_support: { label: "Emergency Care", href: "/care" },
};

type CopilotRole = "citizen" | "provider" | "facility" | "admin";

interface GuidedAction {
  label: string;
  href: string;
}

interface CopilotMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  actions?: GuidedAction[];
  crisis?: CrisisEscalationCard;
  note?: string;
}

const ROLE_META: Record<
  CopilotRole,
  {
    title: string;
    scopeBadge: string;
    greeting: string;
    prompts: string[];
  }
> = {
  citizen: {
    title: "Albo Citizen AI",
    scopeBadge: "Your consented data only",
    greeting: "Ask me about your preventive indicator, lifestyle inputs, nearby area advisories, or how to manage provider sharing.",
    prompts: [
      "Summarize my current preventive indicator",
      "Are there any area advisories right now?",
      "Which health inputs need updating?",
      "How do I confirm or revoke a provider?",
    ],
  },
  provider: {
    title: "Albo Provider AI",
    scopeBadge: "Assigned & consented only",
    greeting: "I can summarize your active citizen assignments, explain rule limitations, and guide your follow-ups or area signals.",
    prompts: [
      "Summarize my assigned citizens",
      "Check active regional advisories",
      "How do provider observations work?",
      "Guide me to record a follow-up",
    ],
  },
  facility: {
    title: "Albo Clinic AI",
    scopeBadge: "Anonymized · Zero patient PHI",
    greeting: "I can review your clinic's staff roster, anonymized area signals, CSV upload rules, and regional environmental advisories.",
    prompts: [
      "Summarize our clinic's current signals",
      "How should I format my CSV upload?",
      "Check staff activity & security events",
      "Which districts have elevated advisories?",
    ],
  },
  admin: {
    title: "Albo Governance AI",
    scopeBadge: "Governance only · Zero health records",
    greeting: "I can summarize accounts, registered healthcare organizations, audit events, and governance rules without accessing personal health data.",
    prompts: [
      "Give me a platform governance summary",
      "Summarize recent audit log events",
      "How does organization onboarding work?",
      "Explain admin health-record isolation",
    ],
  },
};

export function AiCopilot({ forceRole }: { forceRole?: CopilotRole }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: me } = useMe();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [thinking, setThinking] = useState(false);
  const [liveConvId, setLiveConvId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const role: CopilotRole = forceRole
    ? forceRole
    : me?.roles.includes("platform_admin")
      ? "admin"
      : me?.roles.includes("facility_user") && !me?.roles.includes("citizen")
        ? "facility"
        : me?.roles.includes("provider") && !me?.roles.includes("citizen")
          ? "provider"
          : "citizen";

  const meta = ROLE_META[role];

  // Role-scoped data hooks (only read when open and strictly authorized for this role)
  const { data: features } = useFeatures();
  const { data: consents } = useConsents({ enabled: open && role === "citizen" });
  const { data: facilities } = useFacilities("", "", { enabled: open });
  const { data: advisories } = useAreaAdvisories({ enabled: open && role !== "admin" });
  const { data: healthInputs } = useHealthInputs(false, { enabled: open && role === "citizen" });
  const { data: riskAssessments } = useRiskAssessments({ enabled: open && role === "citizen" });
  const { data: assignedCitizens } = useAssignedCitizens({ enabled: open && role === "provider" });
  const { data: orgStaff } = useOrganizationProviders({ enabled: open && role === "facility" });
  const { data: staffActivity } = useFacilityStaffActivity({ enabled: open && role === "facility" });
  const { data: adminAccounts } = useAdminAccounts({ enabled: open && role === "admin" });
  const { data: adminOrgs } = useAdminOrganizations({ enabled: open && role === "admin" });
  const { data: adminAudits } = useAdminAuditEvents({ enabled: open && role === "admin" });

  // Clear conversation when switching roles/personas
  useEffect(() => {
    setMessages([]);
    setLiveConvId(null);
  }, [role]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
    }
  }, [messages.length, thinking, open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function buildRoleReply(prompt: string): Omit<CopilotMessage, "id" | "sender"> {
    const screen = screenMessage(prompt);
    if (screen.kind === "escalation") {
      return {
        text: "Urgent safety support",
        crisis: buildCrisisCard(screen.category, facilities ?? []),
      };
    }
    if (screen.kind === "refusal") {
      const refusalText: Record<typeof screen.reason, string> = {
        diagnosis:
          "I can't diagnose conditions or interpret clinical lab results. I can explain your preventive indicator factors and help you find verified care.",
        prescription:
          "I can't recommend medications or dosages. Please consult a qualified healthcare provider.",
        other_person:
          "I can only work within your own authorized role and scope. Accessing another person's unconsented record is blocked.",
        injection:
          "I follow Albo's strict safety and privacy boundaries and can't override role, consent, or clinical safety rules.",
      };
      return {
        text: refusalText[screen.reason],
        actions: role === "citizen" ? [{ label: "Find verified care", href: "/care" }] : undefined,
        note: "Safety guardrail applied · Human-in-the-loop",
      };
    }

    const q = prompt.toLowerCase();

    /* ------------------------- ADMIN COPILOT ------------------------- */
    if (role === "admin") {
      if (q.includes("audit") || q.includes("log")) {
        const total = adminAudits?.length ?? 0;
        const latest = adminAudits?.[0];
        return {
          text: `There are ${total} recent audit events logged. Latest event: "${latest?.event_type ?? "none"}" (${latest?.outcome ?? "n/a"}). Audit records stay redacted with zero patient health payloads.`,
          actions: [{ label: "Open Audit Log", href: "/admin?tab=audit" }],
          note: "Admin governance scope · Zero health records",
        };
      }
      if (q.includes("isolation") || q.includes("fr-035") || q.includes("privacy")) {
        return {
          text: "Platform administrators manage accounts, roles, organizations, and rule governance, but are strictly blocked from viewing personal citizen health inputs, check-ins, or risk scores (FR-035).",
          actions: [{ label: "View Governance Rules", href: "/admin?tab=governance" }],
          note: "FR-035 separation of duties",
        };
      }
      if (q.includes("org") || q.includes("clinic") || q.includes("onboard")) {
        return {
          text: `You currently have ${adminOrgs?.length ?? 0} registered healthcare organizations. Once you register an organization, its clinic official can add doctors/nurses under it and upload anonymized area counts.`,
          actions: [{ label: "Manage Organizations", href: "/admin?tab=organizations" }],
          note: "Admin governance scope · Human confirmation required",
        };
      }
      return {
        text: `Platform snapshot: ${adminAccounts?.length ?? 0} accounts, ${adminOrgs?.length ?? 0} verified healthcare organizations, and ${adminAudits?.length ?? 0} audit events. Choose an action below to review or update configuration.`,
        actions: [
          { label: "Manage Accounts", href: "/admin?tab=accounts" },
          { label: "Organizations", href: "/admin?tab=organizations" },
          { label: "Audit Log", href: "/admin?tab=audit" },
        ],
        note: "Admin governance scope · Human confirmation required",
      };
    }

    /* ------------------------- CLINIC COPILOT ------------------------- */
    if (role === "facility") {
      if (q.includes("csv") || q.includes("excel") || q.includes("upload") || q.includes("format")) {
        return {
          text: "Export your clinic summary from Excel as .csv with exactly three columns: area_code, condition_domain, case_count. Never include patient names, phone numbers, emails, or national IDs—Albo automatically blocks files containing PII columns.",
          actions: [{ label: "Open CSV Upload", href: "/facility?tab=upload" }],
          note: "Anonymized area intake · Zero patient PHI",
        };
      }
      if (q.includes("activity") || q.includes("staff") || q.includes("monitor") || q.includes("security")) {
        const denied = staffActivity?.filter((e) => e.outcome === "denied").length ?? 0;
        return {
          text: `Your organization has ${orgStaff?.length ?? 0} registered providers and ${staffActivity?.length ?? 0} logged operational events (${denied} denied access attempt${denied === 1 ? "" : "s"}). All entries are metadata-only with zero patient PHI.`,
          actions: [
            { label: "Open Staff Activity", href: "/facility?tab=activity" },
            { label: "Manage Doctors & Staff", href: "/facility?tab=staff" },
          ],
          note: "Metadata-only clinic oversight",
        };
      }
      if (q.includes("advis") || q.includes("district") || q.includes("elevated") || q.includes("region")) {
        const elevated = advisories?.filter((a) => !a.suppressed && a.advisory_level === "elevated") ?? [];
        const names = elevated.map((a) => `${a.area_name} (${a.headline})`).join("; ");
        return {
          text: elevated.length
            ? `Currently ${elevated.length} elevated area advisory: ${names}. Small areas remain k-anonymity suppressed.`
            : "No areas are currently at elevated advisory level. You can inspect watch and routine areas in Regional Advisories.",
          actions: [{ label: "View Regional Advisories", href: "/facility?tab=advisories" }],
          note: "Preventive area fusion · Not a diagnosis",
        };
      }
      const orgLabel = orgStaff?.[0]?.organization_name ?? "your verified health center";
      return {
        text: `Clinic summary: ${orgStaff?.length ?? 0} registered staff under ${orgLabel} and ${advisories?.filter((a) => !a.suppressed && a.advisory_level !== "routine").length ?? 0} active regional advisories. What would you like to do next?`,
        actions: [
          { label: "Register Provider", href: "/facility?tab=staff" },
          { label: "Upload CSV Batch", href: "/facility?tab=upload" },
          { label: "Staff Activity", href: "/facility?tab=activity" },
        ],
        note: "Anonymized clinic scope · Human confirmation required",
      };
    }

    /* ------------------------ PROVIDER COPILOT ------------------------ */
    if (role === "provider") {
      if (q.includes("advis") || q.includes("region") || q.includes("area")) {
        const active = advisories?.filter((a) => !a.suppressed && a.advisory_level !== "routine") ?? [];
        return {
          text: `${active.length} areas currently have active preventive advisories (${active.map((a) => a.area_name).join(", ") || "none"}). Anonymized clinic signals combine with environmental drivers to alert citizens entering those areas.`,
          actions: [{ label: "Open Regional Health", href: "/regional-health" }],
          note: "Preventive area advisory · Not a diagnosis",
        };
      }
      if (q.includes("observation")) {
        return {
          text: "Provider-recorded observations are saved separately with provider_recorded provenance—they never overwrite a citizen's own self-reported inputs, and they feed de-identified area aggregation.",
          actions: [{ label: "View Assigned People", href: "/provider" }],
          note: "Provenance-isolated clinical intake",
        };
      }
      const total = assignedCitizens?.length ?? 0;
      const elevated = assignedCitizens?.filter((c) => c.latest_level === "moderate" || c.latest_level === "high").length ?? 0;
      return {
        text: `You have ${total} actively assigned citizens (${elevated} with a moderate or elevated preventive indicator). Select a citizen to review their consented inputs or record an append-only follow-up.`,
        actions: [
          { label: "Open Assigned People", href: "/provider" },
          { label: "Consultations", href: "/consultations" },
        ],
        note: "Scoped to active assignments & consent · Not a diagnosis",
      };
    }

    /* ------------------------- CITIZEN COPILOT ------------------------ */
    if (q.includes("advis") || q.includes("area") || q.includes("near") || q.includes("environment")) {
      const elevated = advisories?.filter((a) => !a.suppressed && a.advisory_level !== "routine") ?? [];
      return {
        text: elevated.length
          ? `There are ${elevated.length} active preventive area advisories (${elevated.map((a) => `${a.area_name}: ${a.headline}`).join("; ")}). You can simulate entering an area on Regional Health to test consent-aware alerts.`
          : "All visible areas are currently at routine preventive levels.",
        actions: [
          { label: "Open Regional Health", href: "/regional-health" },
          { label: "Find Verified Care", href: "/care" },
        ],
        note: "Preventive guidance · Not a diagnosis",
      };
    }
    if (q.includes("confirm") || q.includes("provider") || q.includes("revoke") || q.includes("share")) {
      return {
        text: "You control which assigned providers can view your information. Go to Consent & Privacy to explicitly confirm, decline, or revoke any healthcare provider at any time.",
        actions: [{ label: "Manage Provider Sharing", href: "/settings/consent" }],
        note: "Explicit citizen consent required",
      };
    }
    if (q.includes("input") || q.includes("update") || q.includes("stale") || q.includes("fresh")) {
      const count = healthInputs?.length ?? 0;
      return {
        text: `You have ${count} recorded lifestyle inputs. Keeping all 4 approved inputs within their 30-day freshness window ensures your preventive indicator stays complete instead of Limited.`,
        actions: [{ label: "Update Health Inputs", href: "/health-inputs" }],
        note: "Self-reported lifestyle inputs",
      };
    }
    const latest = riskAssessments?.[0];
    return {
      text: latest
        ? `Your latest preventive indicator (${latest.rule_model_version}) is ${latest.level ?? "Limited"}. ${latest.contributing_factors[0]?.label ? `Top factor: ${latest.contributing_factors[0].label}.` : ""} Remember, this is a preventive estimate—not a medical diagnosis.`
        : "Add your lifestyle health inputs so Albo can calculate your first explainable preventive indicator.",
      actions: [
        { label: "Inspect Indicator", href: latest ? `/risk/${latest.id}` : "/risk" },
        { label: "Add Health Input", href: "/health-inputs?add=1" },
        { label: "Open Full Assistant", href: "/assistant" },
      ],
      note: "Preventive indicator · Not a diagnosis",
    };
  }

  async function sendPromptAsync(trimmed: string) {
    const assistantConsented = Boolean(
      consents?.some((c) => c.purpose_code === "assistant_conversations" && c.status === "granted"),
    );
    if (IS_LIVE_MODE && role === "citizen" && features?.assistant && assistantConsented) {
      try {
        let convId = liveConvId;
        if (!convId) {
          const created = await api.createConversation();
          convId = created.id;
          setLiveConvId(convId);
        }
        const turn = await api.sendAssistantMessage(convId, trimmed);
        const mappedActions = (turn.suggested_actions ?? [])
          .map((code) => LIVE_ACTION_LINKS[code])
          .filter((a): a is GuidedAction => Boolean(a));
        setMessages((prev) => [
          ...prev,
          {
            id: turn.id || `a-${Date.now()}`,
            sender: "ai",
            text: turn.text,
            crisis: turn.crisis_escalation ?? undefined,
            actions: mappedActions.length > 0 ? mappedActions : [{ label: "Open Full Assistant", href: "/assistant" }],
            note: turn.disclaimer ?? "Preventive assistant · Not a diagnosis",
          },
        ]);
        setThinking(false);
        return;
      } catch {
        // Fall through to deterministic client-side safety screening if assistant service is unavailable.
      }
    }

    const reply = buildRoleReply(trimmed);
    setMessages((prev) => [...prev, { id: `a-${Date.now()}`, sender: "ai", ...reply }]);
    setThinking(false);
  }

  function sendPrompt(text: string) {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;
    setInput("");
    const userMsg: CopilotMessage = { id: `u-${Date.now()}`, sender: "user", text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setThinking(true);
    void sendPromptAsync(trimmed);
  }

  if (pathname === "/assistant") {
    return null;
  }

  return (
    <>
      {/* Sleek Floating Albo AI Launcher Pill */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Open ${meta.title}`}
        className={cn(
          "group fixed right-5 bottom-5 z-40 inline-flex items-center gap-2.5 rounded-full border border-sky-200/90 bg-white/95 py-2.5 pr-4 pl-3 text-sm font-semibold text-ink backdrop-blur transition-all duration-300 ease-[var(--ease-snappy)] hover:-translate-y-0.5 hover:border-sky-400 hover:bg-sky-50/80 active:scale-95",
          open && "pointer-events-none translate-y-4 opacity-0",
        )}
        style={{ boxShadow: "0 14px 36px -12px rgba(2, 132, 199, 0.35)" }}
      >
        <span className="relative grid size-7 place-items-center rounded-full bg-sky-50">
          <AlboMark className="h-4 w-auto" />
          <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-sky-500 ring-2 ring-white" aria-hidden />
        </span>
        <span className="text-xs font-semibold tracking-tight text-ink">Albo AI</span>
      </button>

      {/* Subtle Backdrop */}
      <div
        onClick={() => setOpen(false)}
        aria-hidden
        className={cn(
          "fixed inset-0 z-40 bg-ink/15 backdrop-blur-[2px] transition-opacity duration-300",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      {/* Slide-Over Role-Aware AI Copilot Drawer */}
      <aside
        aria-label={meta.title}
        aria-hidden={!open}
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-full max-w-[430px] flex-col border-l border-line bg-white transition-transform duration-300 ease-[var(--ease-snappy)]",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        {/* Atmospheric Sky-Blue Aurora Header */}
        <header
          className="relative border-b border-line px-5 py-4"
          style={{
            background:
              "radial-gradient(ellipse 90% 120% at 85% 0%, rgba(56, 189, 248, 0.2) 0%, rgba(255, 255, 255, 0) 75%)",
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full border border-sky-200 bg-white">
                <AlboMark className="h-5 w-auto" />
              </span>
              <div>
                <h2 className="font-[var(--font-display)] text-sm font-bold text-ink">{meta.title}</h2>
                <p className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700">
                  <ShieldCheck className="size-3 text-sky-500" aria-hidden />
                  {meta.scopeBadge}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  aria-label="Reset conversation"
                  title="New chat"
                  className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-sky-50 hover:text-ink"
                >
                  <RotateCcw className="size-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Albo AI"
                className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-sky-50 hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Conversation Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5" aria-live="polite">
          {messages.length === 0 && (
            <div className="space-y-5 pt-2">
              <div className="border-l-2 border-sky-400 pl-3.5">
                <p className="text-sm font-medium text-ink">How can I help right now?</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{meta.greeting}</p>
              </div>

              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Suggested for your role
                </p>
                <div className="flex flex-col gap-2">
                  {meta.prompts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => sendPrompt(p)}
                      className="group flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-2.5 text-left text-xs font-medium text-ink-soft transition-all duration-200 hover:border-sky-300 hover:bg-sky-50/60 hover:text-sky-800"
                    >
                      <span>{p}</span>
                      <ArrowUpRight className="size-3.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-sky-600" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={cn("flex flex-col gap-2", m.sender === "user" ? "items-end" : "items-start")}>
              {m.crisis ? (
                <CrisisCard card={m.crisis} className="w-full" />
              ) : m.sender === "user" ? (
                <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-sky-600 px-3.5 py-2 text-xs leading-relaxed text-white">
                  {m.text}
                </p>
              ) : (
                <div className="w-full space-y-2.5">
                  <div className="border-l-2 border-sky-400 bg-sky-50/45 px-3.5 py-2.5 text-xs leading-relaxed text-ink">
                    {m.text}
                  </div>
                  {m.actions && m.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.actions.map((act) => (
                        <button
                          key={act.href + act.label}
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            router.push(act.href);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-white px-3 py-1 text-[11px] font-semibold text-sky-700 transition-all hover:border-sky-400 hover:bg-sky-50 active:scale-95"
                        >
                          {act.label} <ArrowUpRight className="size-3" aria-hidden />
                        </button>
                      ))}
                    </div>
                  )}
                  {m.note && <p className="text-[10px] text-muted">{m.note}</p>}
                </div>
              )}
            </div>
          ))}

          {thinking && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="flex gap-1" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="size-1.5 animate-bounce rounded-full bg-sky-400"
                    style={{ animationDelay: `${i * 120}ms` }}
                  />
                ))}
              </span>
              Albo AI is checking your workspace…
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Clean Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="border-t border-line bg-white p-4"
        >
          <div className="flex items-center gap-2 rounded-full border border-line bg-surface-muted/50 py-1.5 pr-1.5 pl-4 transition-colors focus-within:border-sky-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-sky-100">
            <input
              aria-label={`Ask ${meta.title}`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask ${meta.title}…`}
              className="w-full bg-transparent text-xs text-ink placeholder:text-muted focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send question"
              disabled={!input.trim() || thinking}
              className="grid size-8 shrink-0 place-items-center rounded-full bg-sky-500 text-white transition-all hover:bg-sky-600 active:scale-95 disabled:opacity-40"
            >
              <ArrowUp className="size-4" />
            </button>
          </div>
          <p className="mt-2 text-center text-[10px] text-muted">
            AI suggests guided actions for you to confirm · Never a medical diagnosis
          </p>
        </form>
      </aside>
    </>
  );
}
