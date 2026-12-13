"use client";

import { PageHeader, Skeleton, StateBlock } from "@/components/domain";
import { Dialog } from "@/components/ui/dialog";
import { Button, Field, Segmented, inputClass } from "@/components/ui/primitives";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import { ReportsIcon } from "@/components/ui/section-icons";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api/client";
import {
  useGrantReportAccess,
  useProviders,
  useReports,
  useRequestReport,
  useRevokeReportAccess,
} from "@/lib/api/hooks";
import type { Report, ReportDetail, ReportFormat } from "@/lib/api/types";
import { cn, formatDate, relativeTime } from "@/lib/format";
import { Download, ExternalLink, Info, Plus, Share2, ShieldAlert, Trash2 } from "lucide-react";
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
  const { data: providers } = useProviders("");
  const request = useRequestReport();
  const grantAccess = useGrantReportAccess();
  const revokeAccess = useRevokeReportAccess();
  const { notify } = useToast();

  const [requestOpen, setRequestOpen] = useState(false);
  const [start, setStart] = useState(iso(new Date(Date.now() - 90 * 86_400_000)));
  const [end, setEnd] = useState(iso(new Date()));
  const [format, setFormat] = useState<ReportFormat>("pdf");
  const [sharingReportId, setSharingReportId] = useState<string | null>(null);
  const [selectedProviderId, setSelectedProviderId] = useState("");
  const [granteeName, setGranteeName] = useState("");
  const [granteeRole, setGranteeRole] = useState<"provider" | "community_health_worker">("provider");
  const [shareDays, setShareDays] = useState<"7" | "30">("7");
  const [previewReport, setPreviewReport] = useState<ReportDetail | null>(null);
  const [loadingReportId, setLoadingReportId] = useState<string | null>(null);
  const invalid = start > end;

  const sharingReport = data?.find((r) => r.id === sharingReportId) ?? null;

  async function onOpenPreview(report: Report) {
    setLoadingReportId(report.id);
    try {
      const detail = await api.getReport(report.id);
      setPreviewReport(detail);
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not open report",
        description: err instanceof Error ? err.message : "Please try again shortly.",
      });
    } finally {
      setLoadingReportId(null);
    }
  }

  function onDownloadDetail(detail: ReportDetail) {
    const signedUrl = detail.download?.url;
    if (signedUrl && /^https?:\/\//i.test(signedUrl)) {
      window.open(signedUrl, "_blank", "noopener,noreferrer");
      return;
    }
    const ext = detail.format === "html" ? "html" : detail.format === "json" ? "json" : "txt";
    const mime = detail.format === "html" ? "text/html" : detail.format === "json" ? "application/json" : "text/plain";
    const content = detail.artifact_content ?? JSON.stringify(detail, null, 2);
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `albo-report-${detail.id}.${ext}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    notify({ tone: "success", title: "Report downloaded", description: `Saved private ${(detail.format ?? "pdf").toUpperCase()} summary.` });
  }

  function onSelectVerifiedProvider(providerId: string) {
    setSelectedProviderId(providerId);
    const p = providers?.find((item) => item.id === providerId);
    if (p) {
      setGranteeName(p.display_name);
    }
  }

  function onShareSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sharingReportId || !granteeName.trim()) return;
    const chosenProvider = providers?.find((item) => item.id === selectedProviderId);
    const expiresAt = new Date(Date.now() + Number(shareDays) * 86_400_000).toISOString();
    grantAccess.mutate(
      {
        reportId: sharingReportId,
        grantee_name: granteeName.trim(),
        grantee_role: granteeRole,
        granted_to_user_id: chosenProvider ? (chosenProvider.user_account_id ?? chosenProvider.id) : undefined,
        expires_at: expiresAt,
      },
      {
        onSuccess: () => {
          notify({
            tone: "success",
            title: "Report access granted",
            description: `Shared with ${granteeName.trim()} for ${shareDays} days.`,
          });
          setGranteeName("");
          setSelectedProviderId("");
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
        <ul className="space-y-3">
          {data?.map((r, idx) => (
            <li key={r.id}>
              <Reveal
                variant="up"
                delayMs={idx * 45}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4 transition-[border-color,background-color] duration-150 hover:border-sky-300"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-sky-200 bg-sky-50/70">
                  <ReportsIcon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink">
                      {formatDate(r.period_start)} – {formatDate(r.period_end)}
                    </p>
                    <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-sky-700">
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
                  disabled={r.status !== "ready" || loadingReportId === r.id}
                  aria-label={`Download report ${formatDate(r.period_start)} to ${formatDate(r.period_end)}`}
                  onClick={() => onOpenPreview(r)}
                >
                  <Download /> {loadingReportId === r.id ? "Loading…" : "Preview & download"}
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
        open={previewReport !== null}
        onClose={() => setPreviewReport(null)}
        title="Private preventive report"
        description={
          previewReport
            ? `${formatDate(previewReport.period_start)} – ${formatDate(previewReport.period_end)} · ${(previewReport.format ?? "pdf").toUpperCase()}`
            : undefined
        }
      >
        {previewReport && (
          <div className="space-y-4">
            <p className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50/60 px-3.5 py-2.5 text-xs text-ink-soft">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-sky-600" aria-hidden />
              <span>{previewReport.non_diagnostic_disclaimer}</span>
            </p>
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-surface-muted/40 p-3 text-xs">
              <div>
                <dt className="text-muted">Included sections</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {previewReport.included_categories?.length
                    ? previewReport.included_categories.map((c) => c.replace(/_/g, " ")).join(", ")
                    : "Health inputs, indicators & environmental context"}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Download expiry</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {previewReport.download?.expires_in_seconds
                    ? `Link valid for ${Math.max(1, Math.round(previewReport.download.expires_in_seconds / 60))} min`
                    : "Link valid for 5 minutes"}
                </dd>
              </div>
            </dl>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="secondary" onClick={() => setPreviewReport(null)}>
                Close
              </Button>
              <Button variant="accent" onClick={() => onDownloadDetail(previewReport)}>
                {previewReport.download?.url && /^https?:\/\//i.test(previewReport.download.url) ? (
                  <>
                    <ExternalLink /> Open secure download
                  </>
                ) : (
                  <>
                    <Download /> Download {(previewReport.format ?? "json").toUpperCase()}
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={sharingReport !== null}
        onClose={() => {
          setSharingReportId(null);
          setSelectedProviderId("");
        }}
        title="Manage report access"
        description="Grant or revoke time-limited download access for a verified health worker (max 30 days)."
      >
        {sharingReport && (
          <div className="space-y-5">
            <form onSubmit={onShareSubmit} className="space-y-3">
              {(providers?.length ?? 0) > 0 && (
                <Field id="verified-provider" label="Select verified provider" optional hint="Or enter a name below.">
                  <Select
                    id="verified-provider"
                    value={selectedProviderId}
                    onChange={onSelectVerifiedProvider}
                    options={[
                      { value: "", label: "Choose from directory…" },
                      ...(providers ?? []).map((p) => ({
                        value: p.id,
                        label: `${p.display_name} (${p.organization_name})`,
                      })),
                    ]}
                  />
                </Field>
              )}
              <Field id="grantee-name" label="Assigned provider or CHW">
                <input
                  id="grantee-name"
                  className={inputClass}
                  placeholder="e.g. Demo Nurse Practitioner A"
                  value={granteeName}
                  onChange={(e) => {
                    setGranteeName(e.target.value);
                    if (selectedProviderId) setSelectedProviderId("");
                  }}
                  required
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="grantee-role" label="Role">
                  <Select
                    id="grantee-role"
                    value={granteeRole}
                    onChange={(v: string) => setGranteeRole(v as "provider" | "community_health_worker")}
                    options={[
                      { value: "provider", label: "Healthcare provider" },
                      { value: "community_health_worker", label: "Community health worker" },
                    ]}
                  />
                </Field>
                <Field id="share-duration" label="Access duration">
                  <Select
                    id="share-duration"
                    value={shareDays}
                    onChange={(v: string) => setShareDays(v as "7" | "30")}
                    options={[
                      { value: "7", label: "7 days" },
                      { value: "30", label: "30 days (max)" },
                    ]}
                  />
                </Field>
              </div>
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
                      className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/60 px-3 py-2 text-xs"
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
