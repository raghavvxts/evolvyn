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
    page.getByRole("heading", { name: "Your next starts here." }),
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
    page
      .locator(".task-list")
      .getByText("Finish the useful thing", { exact: true }),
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
test("mobile Orbit dock and native editor keep keyboard focus and avoid overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await connected(page);
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav).toBeVisible();
  await nav.getByRole("button", { name: "Your modules", exact: true }).click();
  await expect(page.locator(".module-card")).toHaveCount(11);
  await nav.getByRole("button", { name: "Preferences", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign out of this browser", exact: true }),
  ).toBeVisible();
  await nav.getByRole("button", { name: "Today", exact: true }).click();
  await page
    .getByRole("button", { name: "Enable Briefing", exact: true })
    .click();
  const add = page.getByRole("button", { name: "Add an item", exact: true });
  await add.click();
  const dialog = page.getByRole("dialog", { name: "A little intention." });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(add).toBeFocused();
  await nav.getByRole("button", { name: "Focus", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Start with one thing." }),
  ).toBeVisible();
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

test("Orbit opens saved backend results and Focus completes the selected real item", async ({
  page,
}) => {
  await connected(page);
  await page.route("**/api/v1/briefing", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        results: [
          {
            id: "fixture-result",
            module_id: "briefing",
            created_at: "2026-12-21T09:00:00Z",
            data: {
              openItems: 1,
              items: [
                {
                  title: "Stored fixture briefing item",
                  kind: "priority",
                  priority: "high",
                  dueAt: null,
                  done: false,
                },
              ],
              bounded: false,
            },
          },
        ],
      }),
    }),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "Open saved briefing", exact: true })
    .click();
  const saved = page.getByRole("dialog", { name: "Here’s what matters." });
  await expect(saved.getByText("Stored fixture briefing item")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(saved).not.toBeVisible();
  await page
    .getByRole("button", { name: "Enable Briefing", exact: true })
    .click();
  await page.getByRole("button", { name: "Add an item", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "A little intention." });
  await editor
    .getByLabel("What’s on your mind?")
    .fill("Focus on a real saved priority");
  await editor.getByRole("button", { name: "Save item" }).click();
  await page
    .getByRole("button", {
      name: "Focus on Focus on a real saved priority",
      exact: true,
    })
    .click();
  await expect(page.locator(".focus-workspace h2")).toHaveText(
    "Focus on a real saved priority",
  );
  await page
    .getByRole("button", { name: "Mark complete", exact: true })
    .click();
  await expect(page.locator(".focus-workspace h2")).toHaveText(
    "Start with one thing.",
  );
});
test("retired comparison route and illustrative content are absent from the product", async ({
  page,
}) => {
  const response = await page.goto("/prototypes/directions?v=3");
  expect(response?.status()).toBe(404);
  await page.goto("/");
  await expect(
    page.getByRole("navigation", { name: "Prototype variants" }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Outline your next project", { exact: true }),
  ).toHaveCount(0);
});
