import { test, expect } from "@playwright/test";
function contrast(first: string, second: string) {
  const luminance = (rgb: string) => {
    const values = rgb
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map(Number)
      .map((n) => {
        const c = n / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
    return values[0]! * 0.2126 + values[1]! * 0.7152 + values[2]! * 0.0722;
  };
  const a = luminance(first),
    b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
test("appearance follows the device, respects explicit choice, persists and synchronizes tabs", async ({
  page,
  context,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toContain("nonce-");
  expect(
    await page
      .locator("head script")
      .evaluateAll((scripts) =>
        scripts.some(
          (script) =>
            script.textContent?.includes("evolvyn-appearance") &&
            (script as HTMLScriptElement).nonce.length > 0,
        ),
      ),
  ).toBe(true);
  const initial = testInfo.project.name.endsWith("dark") ? "dark" : "light";
  await expect(page.locator("html")).toHaveAttribute("data-theme", initial);
  const picker = page.getByRole("group", { name: "Appearance", exact: true });
  await expect(
    picker.getByRole("button", { name: "Use system appearance" }),
  ).toHaveAttribute("aria-pressed", "true");
  await picker.getByRole("button", { name: "Use dark appearance" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    picker.getByRole("button", { name: "Use dark appearance" }),
  ).toHaveAttribute("aria-pressed", "true");
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.locator("html")).toHaveAttribute("data-theme", "dark");
  await picker.getByRole("button", { name: "Use light appearance" }).click();
  await expect(other.locator("html")).toHaveAttribute("data-theme", "light");
  await other.close();
  await picker.getByRole("button", { name: "Use system appearance" }).click();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Preferences", exact: true }).click();
  const settings = page.getByRole("group", {
    name: "Appearance settings",
    exact: true,
  });
  await settings.getByRole("button", { name: "Use dark appearance" }).focus();
  await page.keyboard.press("Space");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    picker.getByRole("button", { name: "Use dark appearance" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});
test("both themes provide legible text and opaque/high-contrast material fallbacks on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const picker = page.getByRole("group", { name: "Appearance", exact: true });
  for (const theme of ["light", "dark"]) {
    await picker
      .getByRole("button", { name: `Use ${theme} appearance` })
      .click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      theme === "dark" ? "rgb(21, 21, 23)" : "rgb(245, 244, 241)",
    );
    const colors = await page.evaluate(() => {
      const style = getComputedStyle(document.body);
      const marker = document.createElement("span");
      marker.style.color = "var(--muted)";
      document.body.append(marker);
      const muted = getComputedStyle(marker).color;
      marker.remove();
      return { ink: style.color, canvas: style.backgroundColor, muted };
    });
    expect(contrast(colors.ink, colors.canvas)).toBeGreaterThanOrEqual(7);
    expect(contrast(colors.muted, colors.canvas)).toBeGreaterThanOrEqual(4.5);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("button", { name: "Your modules", exact: true })
      .click();
    await expect(page.locator(".module-card")).toHaveCount(11);
    await page.getByRole("button", { name: "Today", exact: true }).click();
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await expect(page.locator(".orbit-dock")).toHaveCSS(
    "backdrop-filter",
    "none",
  );
  await cdp.send("Emulation.setEmulatedMedia", { features: [] });
  await cdp.detach();
  await page.emulateMedia({ contrast: "more" });
  await expect(page.locator(".orbit-footer > span")).toHaveCSS(
    "color",
    await page.locator("body").evaluate((el) => getComputedStyle(el).color),
  );
  await expect(page.locator(".orbit-dock")).toHaveCSS(
    "backdrop-filter",
    "none",
  );
});
test("theme stays usable with unavailable storage and invalid persisted values", async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    Storage.prototype.setItem = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    Storage.prototype.removeItem = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
  });
  await page.goto("/");
  const picker = page.getByRole("group", { name: "Appearance", exact: true });
  await picker.getByRole("button", { name: "Use dark appearance" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await picker.getByRole("button", { name: "Use light appearance" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const fresh = await context.newPage();
  await fresh.addInitScript(() =>
    localStorage.setItem("evolvyn-appearance", "invalid-value"),
  );
  await fresh.goto("/");
  await expect(fresh.locator("html")).toHaveAttribute(
    "data-appearance",
    "system",
  );
  await fresh.close();
});
