"use client";

import { PageHeader, Skeleton, StateBlock } from "@/components/domain";
import { Dialog } from "@/components/ui/dialog";
import { Button, Field, Segmented, inputClass } from "@/components/ui/primitives";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import { ReportsIcon } from "@/components/ui/section-icons";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import {
  useGrantReportAccess,
  useReports,
  useRequestReport,
  useRevokeReportAccess,
} from "@/lib/api/hooks";
import type { Report, ReportFormat } from "@/lib/api/types";
import { cn, formatDate, relativeTime } from "@/lib/format";
import { Download, Info, Plus, Share2, Trash2 } from "lucide-react";
import { useState } from "react";

const STATUS: Record<Report["status"], { label: string; className: string }> = {
  queued: { label: "Queued", className: "bg-accent-50 text-accent-600" },
  generating: { label: "Generating", className: "bg-accent-50 text-accent-600" },
  ready: { label: "Ready", className: "bg-low-bg text-low" },
  failed: { label: "Failed", className: "bg-high-bg text-high" },
  expired: { label: "Link expired", className: "bg-neutral-bg text-neutral" },
};

const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function ReportsPage() {
  const { data, isLoading, isError } = useReports();
  const request = useRequestReport();
  const grantAccess = useGrantReportAccess();
  const revokeAccess = useRevokeReportAccess();
  const { notify } = useToast();

  const [requestOpen, setRequestOpen] = useState(false);
  const [start, setStart] = useState(iso(new Date(Date.now() - 90 * 86_400_000)));
  const [end, setEnd] = useState(iso(new Date()));
  const [format, setFormat] = useState<ReportFormat>("pdf");
  const [sharingReportId, setSharingReportId] = useState<string | null>(null);
  const [granteeName, setGranteeName] = useState("");
  const [granteeRole, setGranteeRole] = useState<"provider" | "community_health_worker">("provider");
  const invalid = start > end;

  const sharingReport = data?.find((r) => r.id === sharingReportId) ?? null;

  function onShareSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sharingReportId || !granteeName.trim()) return;
    grantAccess.mutate(
      { reportId: sharingReportId, grantee_name: granteeName, grantee_role: granteeRole },
      {
        onSuccess: () => {
          notify({
            tone: "success",
            title: "Report access granted",
            description: `Shared temporarily with ${granteeName.trim()}.`,
          });
          setGranteeName("");
        },
        onError: (err) => notify({ tone: "error", title: "Could not share report", description: err.message }),
      },
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Private summaries of your information in PDF, HTML, or JSON for a period you choose."
        action={
          <Button variant="accent" onClick={() => setRequestOpen(true)}>
            <Plus /> Request report
          </Button>
        }
      />

      <section className="relative pt-6">
        <ScrollLine orientation="horizontal" className="absolute inset-x-0 top-0" />
        <h2 className="mb-4 inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
          <ReportsIcon /> Your reports
        </h2>
        {isLoading && <Skeleton className="h-40" />}
        {isError && <StateBlock kind="error" title="We couldn't load your reports" />}
        {data?.length === 0 && <StateBlock kind="empty" title="No reports yet" description="Click Request report to generate one." />}
        <ul className="divide-y divide-line">
          {data?.map((r, idx) => (
            <li key={r.id}>
              <Reveal variant="up" delayMs={idx * 55} className="flex flex-wrap items-center gap-3 py-4">
                <ReportsIcon className="size-6 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink">
                      {formatDate(r.period_start)} – {formatDate(r.period_end)}
                    </p>
                    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-sky-700">
                      {r.format ?? "pdf"}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    Requested {relativeTime(r.requested_at)}
                    {(r.shared_with?.length ?? 0) > 0 && ` · Shared with ${r.shared_with?.length}`}
                  </p>
                </div>
                <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", STATUS[r.status].className)}>
                  {STATUS[r.status].label}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={r.status !== "ready"}
                  onClick={() => setSharingReportId(r.id)}
                >
                  <Share2 /> Share
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={r.status !== "ready"}
                  aria-label={`Download report ${formatDate(r.period_start)} to ${formatDate(r.period_end)}`}
                >
                  <Download /> Download
                </Button>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      <Dialog
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        title="Request a report"
        description="Choose the date range and format for your private summary."
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!invalid) {
              request.mutate(
                { start, end, format },
                {
                  onSuccess: () => {
                    setRequestOpen(false);
                    notify({
                      tone: "success",
                      title: `${format.toUpperCase()} report requested`,
                      description: "Your private summary is ready in the list.",
                    });
                  },
                  onError: (err) => notify({ tone: "error", title: "Could not request report", description: err.message }),
                },
              );
            }
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="start" label="From">
              <input id="start" type="date" className={inputClass} value={start} max={end} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field id="end" label="To" error={invalid ? "End date must be after the start date." : null}>
              <input id="end" type="date" className={inputClass} value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium text-ink">Format</p>
            <Segmented<ReportFormat>
              label="Report format"
              value={format}
              onChange={setFormat}
              options={[
                { value: "pdf", label: "PDF" },
                { value: "html", label: "HTML" },
                { value: "json", label: "JSON" },
              ]}
            />
          </div>
          <p className="flex items-start gap-2 border-l-[3px] border-sky-400 bg-sky-50/50 px-3 py-2.5 text-xs text-muted">
            <Info className="mt-0.5 size-3.5 shrink-0 text-sky-600" aria-hidden />
            Reports show provenance, rule versions, consented environmental context, and limitations. Presigned download links expire in 5 minutes.
          </p>
          {request.isError && <p role="alert" className="text-sm text-high">{request.error.message}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setRequestOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={invalid || request.isPending}>
              {request.isPending ? "Requesting…" : `Request ${format.toUpperCase()} report`}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={sharingReport !== null}
        onClose={() => setSharingReportId(null)}
        title="Manage report access"
        description="Grant or revoke temporary download access for an assigned health worker."
      >
        {sharingReport && (
          <div className="space-y-5">
            <form onSubmit={onShareSubmit} className="space-y-3">
              <Field id="grantee-name" label="Assigned provider or CHW">
                <input
                  id="grantee-name"
                  className={inputClass}
                  placeholder="e.g. Demo Nurse Practitioner A"
                  value={granteeName}
                  onChange={(e) => setGranteeName(e.target.value)}
                  required
                />
              </Field>
              <Field id="grantee-role" label="Role">
                <Select
                  id="grantee-role"
                  value={granteeRole}
                  onChange={setGranteeRole}
                  options={[
                    { value: "provider", label: "Healthcare provider" },
                    { value: "community_health_worker", label: "Community health worker" },
                  ]}
                />
              </Field>
              <Button type="submit" size="sm" disabled={grantAccess.isPending}>
                Grant temporary access
              </Button>
            </form>

            <div className="border-t border-line pt-4">
              <p className="mb-2 text-xs font-medium text-muted">Active access grants</p>
              {(sharingReport.shared_with?.length ?? 0) === 0 ? (
                <p className="text-xs text-ink-soft">Not shared with anyone yet.</p>
              ) : (
                <ul className="space-y-2">
                  {sharingReport.shared_with?.map((g) => (
                    <li
                      key={g.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-surface-muted px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-ink">{g.grantee_name}</p>
                        <p className="text-muted">Expires {formatDate(g.expires_at)}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-high hover:bg-high-bg"
                        onClick={() =>
                          revokeAccess.mutate(
                            { reportId: sharingReport.id, accessId: g.id },
                            { onSuccess: () => notify({ tone: "info", title: "Report access revoked" }) },
                          )
                        }
                      >
                        <Trash2 /> Revoke
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
