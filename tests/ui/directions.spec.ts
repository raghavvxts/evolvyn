import { test, expect } from "@playwright/test";
test("three isolated directions render, operate and keep sample state out of the backend", async ({
  page,
}) => {
  const errors: string[] = [];
  const apiRequests: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/"))
      apiRequests.push(r.url());
  });
  for (const [index, name, read] of [
    [1, "Atelier", "Read briefing"],
    [2, "Signal", "Open briefing"],
    [3, "Orbit", "Open your briefing"],
  ] as const) {
    await page.goto(`/prototypes/directions?v=${index}`);
    const picker = page.getByRole("navigation", { name: "Prototype variants" });
    await expect(
      picker.getByRole("button", { name, exact: true }),
    ).toHaveAttribute("aria-current", "true");
    await expect(
      page.locator(`.exploration.${name.toLowerCase()}`),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: "Complete Outline your next project",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Reopen Outline your next project",
        exact: true,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: new RegExp(read) }).click();
    const dialog = page.getByRole("dialog", {
      name: "A direction for your day.",
    });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await page
      .getByRole("navigation", { name: "Sample workspace" })
      .getByRole("button", { name: "Modules", exact: true })
      .click();
    await expect(page.locator(".study-modules article")).toHaveCount(11);
    await page.keyboard.press("r");
    await expect(
      page.getByRole("button", {
        name: "Complete Outline your next project",
        exact: true,
      }),
    ).toBeVisible();
  }
  expect(apiRequests).toEqual([]);
  expect(errors).toEqual([]);
});
test("picker keyboard, deep links and input exclusions work on mobile with reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/prototypes/directions?v=2");
  const picker = page.getByRole("navigation", { name: "Prototype variants" });
  await expect(
    picker.getByRole("button", { name: "Signal", exact: true }),
  ).toHaveAttribute("aria-current", "true");
  const input = page.getByRole("textbox", { name: "Filter sample queue" });
  await input.fill("Outline");
  await input.press("3");
  await expect(
    picker.getByRole("button", { name: "Signal", exact: true }),
  ).toHaveAttribute("aria-current", "true");
  await expect(
    page.getByText("No sample items match that filter."),
  ).toBeVisible();
  await picker.getByRole("button", { name: "Atelier", exact: true }).click();
  await page.keyboard.press("ArrowRight");
  await expect(
    picker.getByRole("button", { name: "Signal", exact: true }),
  ).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("3");
  await expect(
    picker.getByRole("button", { name: "Orbit", exact: true }),
  ).toHaveAttribute("aria-current", "true");
  await expect(page).toHaveURL(/v=3/);
  await page.reload();
  await expect(
    picker.getByRole("button", { name: "Orbit", exact: true }),
  ).toHaveAttribute("aria-current", "true");
  for (const name of ["Atelier", "Signal", "Orbit"]) {
    await picker.getByRole("button", { name, exact: true }).click();
    await expect(page.locator(".exploration")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
});
