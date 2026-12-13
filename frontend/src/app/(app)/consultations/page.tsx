"use client";

import { PageHeader, Skeleton, StateBlock } from "@/components/domain";
import { FeatureGate, PreviewBanner } from "@/components/domain/gated";
import { Dialog } from "@/components/ui/dialog";
import { Button, Card, Field, inputClass, Segmented } from "@/components/ui/primitives";
import { Select } from "@/components/ui/select";
import { useCancelConsultation, useConsultations, useProviders, useRequestConsultation } from "@/lib/api/hooks";
import type { Consultation, ConsultationStatus } from "@/lib/api/types";
import { cn, formatDate, formatDateTime } from "@/lib/format";
import { CalendarClock, Plus, Stethoscope } from "lucide-react";
import { useState } from "react";

const STATUS: Record<ConsultationStatus, { label: string; className: string }> = {
  requested: { label: "Requested", className: "bg-accent-100 text-accent-600" },
  scheduled: { label: "Scheduled", className: "bg-low-bg text-low" },
  completed: { label: "Completed", className: "bg-neutral-bg text-neutral" },
  cancelled: { label: "Cancelled", className: "bg-neutral-bg text-muted" },
};

const PURPOSES = ["Preventive lifestyle review", "Discuss my indicator", "Follow-up on a referral", "General health question"];

export default function ConsultationsPage() {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Consultations"
        description="Request a consultation with a provider and track its status."
        action={<Button size="lg" onClick={() => setOpen(true)}><Plus /> Request consultation</Button>}
      />
      <FeatureGate flag="consultations" name="Consultations">
        <PreviewBanner />
        <ConsultationList />
        <RequestDialog open={open} onClose={() => setOpen(false)} />
      </FeatureGate>
    </div>
  );
}

function ConsultationList() {
  const { data, isLoading, isError } = useConsultations();
  const cancel = useCancelConsultation();
  const [filter, setFilter] = useState<"upcoming" | "past">("upcoming");
  const isUpcoming = (c: Consultation) => c.status === "requested" || c.status === "scheduled";
  const shown = data?.filter((c) => (filter === "upcoming" ? isUpcoming(c) : !isUpcoming(c))) ?? [];

  return (
    <Card>
      <div className="mb-4">
        <Segmented
          label="Filter consultations"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "upcoming", label: "Upcoming", count: data?.filter(isUpcoming).length },
            { value: "past", label: "Past", count: data?.filter((c) => !isUpcoming(c)).length },
          ]}
        />
      </div>
      {isLoading && <Skeleton className="h-40" />}
      {isError && <StateBlock kind="unavailable" title="Consultations are unavailable" />}
      {data && shown.length === 0 && (
        <StateBlock kind="empty" title={filter === "upcoming" ? "No upcoming consultations" : "No past consultations"} />
      )}
      <ul className="space-y-3">
        {shown.map((c) => (
          <li
            key={c.id}
            className="rounded-2xl border border-line bg-surface p-4 transition-[border-color,background-color] duration-150 hover:border-sky-300"
          >
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-sky-200 bg-sky-50 text-sky-600">
                <Stethoscope className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{c.purpose}</p>
                <p className="truncate text-xs text-muted">{c.provider_name} · {c.organization_name}</p>
              </div>
              <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", STATUS[c.status].className)}>
                {STATUS[c.status].label}
              </span>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-line/70 bg-sky-50/35 px-3 py-2.5 text-xs">
              <div>
                <dt className="text-muted">Preferred</dt>
                <dd className="font-medium text-ink">{c.requested_for_at ? formatDate(c.requested_for_at) : "Any time"}</dd>
              </div>
              <div>
                <dt className="text-muted">Scheduled</dt>
                <dd className="font-medium text-ink">{c.scheduled_at ? formatDateTime(c.scheduled_at) : "Waiting for provider"}</dd>
              </div>
            </dl>
            <p className="mt-3 text-[11px] text-muted">{c.workflow_notice}</p>
            {isUpcoming(c) && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2 text-high"
                disabled={cancel.isPending}
                onClick={() => cancel.mutate(c.id)}
              >
                Cancel request
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function RequestDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const request = useRequestConsultation();
  const { data: providers } = useProviders("");
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [providerId, setProviderId] = useState("");
  const [date, setDate] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const chosen = providers?.find((p) => p.id === providerId);
    try {
      await request.mutateAsync({
        purpose,
        requested_for_at: date ? new Date(date).toISOString() : null,
        provider_user_id: chosen ? chosen.user_account_id ?? chosen.id : undefined,
        organization_id: chosen?.organization_id ?? undefined,
      });
      setDate("");
      setProviderId("");
      onClose();
    } catch {
      /* shown below */
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Request a consultation" description="A provider will confirm a time with you.">
      <form onSubmit={submit} className="space-y-4">
        <Field id="purpose" label="Reason">
          <Select
            id="purpose"
            value={purpose}
            onChange={setPurpose}
            options={PURPOSES.map((p) => ({ value: p, label: p }))}
          />
        </Field>
        <Field id="provider" label="Preferred verified provider" optional hint="Leave blank to match with an available assigned provider.">
          <Select
            id="provider"
            value={providerId}
            onChange={setProviderId}
            options={[
              { value: "", label: "Any assigned provider" },
              ...(providers ?? [])
                .filter((p) => p.accepting_referrals)
                .map((p) => ({
                  value: p.id,
                  label: `${p.display_name} — ${p.organization_name}`,
                })),
            ]}
          />
        </Field>
        <Field id="preferred" label="Preferred date" optional>
          <input id="preferred" type="date" className={inputClass} value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <p className="flex items-start gap-2 rounded-xl bg-surface-muted px-3 py-2.5 text-xs text-ink-soft">
          <CalendarClock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Don&apos;t include symptoms or personal details here. For urgent problems, contact emergency services.
        </p>
        {request.isError && <p role="alert" className="text-sm text-high">We couldn&apos;t send the request. Please try again.</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={request.isPending}>{request.isPending ? "Sending…" : "Send request"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
