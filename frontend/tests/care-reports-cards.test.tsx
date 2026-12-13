import { RiskLevelBadge, StatCard } from "@/components/domain";
import { Card, CardFooter, CardHeader } from "@/components/ui/primitives";
import { createMockApi } from "@/lib/api/client";
import { createMockDb } from "@/lib/api/mock-data";
import { render, screen } from "@testing-library/react";
import { Activity } from "lucide-react";
import { describe, expect, it } from "vitest";

describe("engineered flat cards, StatCard, RiskLevelBadge, facility detail, reports & exports", () => {
  it("renders all Card variants and CardHeader/CardFooter consistently", () => {
    const { container } = render(
      <div>
        <Card variant="surface">
          <CardHeader eyebrow="Overview" title="Surface Card" subtitle="Flat sky-blue frame" />
          <p>Surface body</p>
          <CardFooter>Surface footer</CardFooter>
        </Card>
        <Card variant="hairline">Hairline body</Card>
        <Card variant="interactive">Interactive body</Card>
        <Card variant="callout">Callout body</Card>
      </div>,
    );

    expect(screen.getByText("Overview")).toBeInTheDocument();
    expect(screen.getByText("Surface Card")).toBeInTheDocument();
    expect(screen.getByText("Flat sky-blue frame")).toBeInTheDocument();
    expect(screen.getByText("Surface footer")).toBeInTheDocument();
    expect(screen.getByText("Hairline body")).toBeInTheDocument();
    expect(screen.getByText("Interactive body")).toBeInTheDocument();
    expect(screen.getByText("Callout body")).toBeInTheDocument();
    expect(container.querySelectorAll("section")).toHaveLength(4);
  });

  it("renders StatCard progress bar bounded cleanly between 0% and 100%", () => {
    const { container } = render(
      <StatCard
        icon={<Activity data-testid="stat-icon" />}
        label="Inputs recorded"
        value={4}
        foot="of 6 approved"
        progress={0.67}
      />,
    );

    expect(screen.getByText("Inputs recorded")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("of 6 approved")).toBeInTheDocument();
    const fill = container.querySelector("[style*='width: 67%']");
    expect(fill).not.toBeNull();
  });

  it("renders neutral non-low badges for queued, processing, superseded, limited, and failed risk statuses", () => {
    render(
      <div>
        <RiskLevelBadge assessment={{ status: "queued", level: null }} />
        <RiskLevelBadge assessment={{ status: "processing", level: "low" }} />
        <RiskLevelBadge assessment={{ status: "superseded", level: "high" }} />
        <RiskLevelBadge assessment={{ status: "limited", level: null }} />
        <RiskLevelBadge assessment={{ status: "failed", level: null }} />
      </div>,
    );

    expect(screen.getAllByText("Calculating…")).toHaveLength(2);
    expect(screen.getByText("Previous indicator")).toBeInTheDocument();
    expect(screen.getByText("Limited information")).toBeInTheDocument();
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.queryByText("Low indicator")).not.toBeInTheDocument();
  });

  it("provides Haversine travel directions when opt-in coordinates are passed and FR-028 fallback otherwise", async () => {
    const db = createMockDb();
    const api = createMockApi(db, 0);
    const facId = db.facilities[0].id;

    const withoutCoords = await api.getFacilityDetail(facId);
    expect(withoutCoords.directions?.directions_available).toBe(false);
    expect(withoutCoords.directions?.unavailable_reason).toBe("location_not_shared");
    expect(withoutCoords.opening_hours_summary).toBeTruthy();

    const withCoords = await api.getFacilityDetail(facId, {
      from_lat: -1.9441,
      from_lng: 30.0619,
      travel_mode: "walking",
    });
    expect(withCoords.directions?.directions_available).toBe(true);
    expect(withCoords.directions?.travel_mode).toBe("walking");
    expect(withCoords.directions?.distance_km).toBeGreaterThan(0);
    expect(withCoords.directions?.estimated_travel_minutes).toBeGreaterThanOrEqual(2);
  });

  it("returns report non-diagnostic disclaimer and ready export details", async () => {
    const db = createMockDb();
    const api = createMockApi(db, 0);
    const readyReport = db.reports.find((r) => r.status === "ready") ?? db.reports[0];
    const nowIso = new Date().toISOString();
    const readyExport =
      db.dataExports.find((e) => e.status === "ready") ??
      (() => {
        const seeded = {
          id: "exp_ready_test",
          status: "ready" as const,
          requested_at: nowIso,
          completed_at: nowIso,
          expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        };
        db.dataExports.unshift(seeded);
        return seeded;
      })();

    const reportDetail = await api.getReport(readyReport.id);
    expect(reportDetail.non_diagnostic_disclaimer).toMatch(/NOT a medical diagnosis/i);
    expect(reportDetail.included_categories.length).toBeGreaterThan(0);
    expect(reportDetail.download?.expires_in_seconds).toBe(300);

    const exportDetail = await api.getDataExport(readyExport.id);
    expect(exportDetail.summary).toBeDefined();
    expect(exportDetail.download_url).toBeTruthy();
  });
});
