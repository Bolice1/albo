import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signInAs } from "./helpers";

test("landing page loads with sign-in entry", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("link", { name: /sign in/i }).first()).toBeVisible();
});

test("citizen signs in and sees dashboard with non-diagnostic framing", async ({ page }) => {
  await signInAs(page, "Citizen", /\/dashboard/);
  await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/not a diagnosis/i).first()).toBeVisible();
});

const CITIZEN_PATHS = [
  "/health-inputs",
  "/risk",
  "/care",
  "/referrals",
  "/consultations",
  "/reports",
  "/notifications",
  "/settings",
  "/settings/consent",
  "/settings/notifications",
  "/support",
  "/check-ins",
  "/assistant",
  "/regional-health",
  "/devices",
];

test("citizen routes render without application errors", async ({ page }) => {
  test.setTimeout(180_000);
  await signInAs(page, "Citizen", /\/dashboard/);
  for (const path of CITIZEN_PATHS) {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("text=/application error|something went wrong|not integrated yet/i")).toHaveCount(0);
  }
});

test("assistant surfaces deterministic crisis escalation card on acute emergency input", async ({ page }) => {
  await signInAs(page, "Citizen", /\/dashboard/);
  await page.goto("/assistant");
  await expect(page.getByText(/not a doctor or emergency service/i).first()).toBeVisible({ timeout: 30_000 });
  const input = page.getByLabel(/message the assistant/i);
  await input.fill("I have severe chest pain and cannot breathe");
  await page.getByRole("button", { name: /send message/i }).click();
  await expect(page.locator('section[role="alert"]')).toBeVisible({ timeout: 15_000 });
});

test("provider workspace is role-routed and opens consented citizen overview", async ({ page }) => {
  await signInAs(page, "Provider", /\/provider/);
  await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
  const citizenLink = page.locator('a[href^="/provider/"]').first();
  if ((await citizenLink.count()) > 0) {
    await citizenLink.click();
    await expect(page).toHaveURL(/\/provider\/.+/, { timeout: 30_000 });
    await expect(page.getByText(/consented scopes only/i).first()).toBeVisible({ timeout: 30_000 });
  }
});

test("clinic facility workspace is role-routed", async ({ page }) => {
  await signInAs(page, "Clinic", /\/facility/);
  await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
});

test("admin sees governance workspace and sign-off gates", async ({ page }) => {
  await signInAs(page, "Admin", /\/admin/);
  await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
  await page.goto("/admin?tab=governance");
  await expect(page.getByText("OPEN-006").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/clinical, legal & public-health sign-offs/i).first()).toBeVisible();
});

test("no tokens or health payloads in URL or localStorage", async ({ page }) => {
  const logs: string[] = [];
  page.on("console", (m) => logs.push(m.text()));
  await signInAs(page, "Citizen", /\/dashboard/);
  expect(page.url()).not.toMatch(/token|password|risk_score/i);
  const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(storage).not.toMatch(/password|risk_score|symptom/i);
  expect(logs.join("\n")).not.toMatch(/password|demo-pass/i);
});

for (const path of ["/", "/sign-in", "/sign-up"]) {
  test(`axe: no serious violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}

test("axe: dashboard", async ({ page }) => {
  await signInAs(page, "Citizen", /\/dashboard/);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2000); // let entrance animations settle before measuring contrast
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" ; ")}`)).toEqual([]);
});
