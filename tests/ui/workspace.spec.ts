import { test, expect, type Page } from "@playwright/test";
async function connected(page: Page) {
  let enabled = false;
  let items: {
    id: string;
    updated_at: string;
    settings: Record<string, unknown>;
  }[] = [];
  let version = 1;
  let queued = false;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    let body: unknown = {};
    let status = 200;
    if (path === "/api/v1/session")
      body = { user: { email: "fixture@example.invalid" } };
    else if (path === "/api/v1/modules")
      body = {
        modules: [
          {
            id: "briefing",
            configuration: {
              enabled,
              config: {
                enabled,
                notifications: { email: false, telegram: false },
              },
            },
          },
        ],
      };
    else if (path.endsWith("/briefing/config")) {
      enabled = request.postDataJSON().enabled;
      body = { configuration: { enabled } };
    } else if (path === "/api/v1/briefing/items") {
      if (request.method() === "POST") {
        const row = {
          id: "11111111-1111-4111-8111-111111111111",
          updated_at: `2026-12-21T09:00:${String(version++).padStart(2, "0")}Z`,
          settings: request.postDataJSON().item,
        };
        items.push(row);
        body = { item: row };
        status = 201;
      } else body = { items, nextCursor: null };
    } else if (path.startsWith("/api/v1/briefing/items/")) {
      const payload = request.postDataJSON();
      const item = items.find((r) => path.endsWith(r.id));
      if (!item || payload.expectedUpdatedAt !== item.updated_at) {
        status = 409;
        body = { error: "version_conflict" };
      } else if (request.method() === "DELETE") {
        items = [];
        body = { status: "deleted" };
      } else {
        item.settings = payload.item;
        item.updated_at = `2026-12-21T09:00:${String(version++).padStart(2, "0")}Z`;
        body = { item };
      }
    } else if (path.endsWith("/briefing/run")) {
      expect(request.headers()["idempotency-key"]).toMatch(/^[a-f0-9-]{36}$/);
      queued = true;
      status = 202;
      body = { jobId: "22222222-2222-4222-8222-222222222222" };
    } else if (path.endsWith("/briefing/history"))
      body = {
        executions: queued
          ? [
              {
                id: "fixture-execution",
                status: "queued",
                started_at: "2026-12-21T09:00:00Z",
                summary: "Fixture queued execution",
                error_code: null,
              },
            ]
          : [],
        nextCursor: null,
      };
    else if (path === "/api/v1/briefing") body = { results: [] };
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}
test("briefing input, editing, completion, queue request and history use the API boundary", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await connected(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "A little clarity for your day." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Enable Briefing", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Add an item", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Add an item", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "A little intention." });
  await expect(dialog).toBeVisible();
  await dialog
    .getByLabel("What’s on your mind?")
    .fill("Finish the useful thing");
  await dialog.getByRole("button", { name: "Save item" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByText("Finish the useful thing", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Edit Finish the useful thing", exact: true })
    .click();
  await dialog
    .getByLabel("What’s on your mind?")
    .fill("Build a better briefing");
  await dialog.getByRole("button", { name: "Save item" }).click();
  await page
    .getByRole("button", {
      name: "Complete Build a better briefing",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", { name: "Reopen Build a better briefing" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Generate briefing", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Briefing queued");
  await page
    .getByRole("button", { name: "Briefing history", exact: true })
    .click();
  await expect(page.getByText("Fixture queued execution")).toBeVisible();
  await page.getByRole("button", { name: "Your modules", exact: true }).click();
  await expect(page.locator(".module-card")).toHaveCount(11);
  expect(errors).toEqual([]);
});
test("mobile navigation traps focus, closes with Escape and avoids horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await connected(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  const nav = page.getByRole("dialog", { name: "Navigation", exact: true });
  await expect(nav).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(nav).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open navigation" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await nav.getByRole("button", { name: "Your modules", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Make room for more." }),
  ).toBeVisible();
  await expect(nav).not.toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("unconfigured deployment is explicit and never pretends saving or delivery works", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("Your workspace, ready for its cloud connection."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add an item", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Generate briefing", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Preferences", exact: true }).click();
  await expect(
    page.getByText(
      "Live provider delivery is not activated in this milestone.",
      { exact: false },
    ),
  ).toBeVisible();
});
