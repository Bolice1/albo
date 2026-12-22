import { expect, type Page } from "@playwright/test";

export async function signInAs(page: Page, role: "Citizen" | "Provider" | "Facility" | "Admin", landing: RegExp) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: role, exact: false }).first().click();
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(landing, { timeout: 45_000 });
}
