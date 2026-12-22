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

for (const path of ["/risk", "/care", "/reports", "/settings/consent", "/check-ins", "/assistant", "/regional-health"]) {
  test(`citizen page ${path} renders`, async ({ page }) => {
    await signInAs(page, "Citizen", /\/dashboard/);
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("text=/application error|something went wrong/i")).toHaveCount(0);
  });
}

test("provider and admin portals are role-routed", async ({ page }) => {
  await signInAs(page, "Provider", /\/provider/);
  await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
});

test("admin sees governance workspace", async ({ page }) => {
  await signInAs(page, "Admin", /\/admin/);
  await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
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
