import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  "/",
  "/sites/recall_check",
  "/sites/tidewhistle_guesthouse",
  "/sites/shop_assistant",
  "/sites/skyline_air",
  "/sites/bounty_desk",
  "/sites/rayo",
  "/sites/holovessel",
  "/lab",
  "/arena",
  "/method",
  "/check",
];

for (const path of PAGES) {
  test(`${path} has no WCAG 2.2 AA violations`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    const res = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    const report = res.violations.map(
      (v) =>
        `${v.id} (${v.impact}): ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(" "))
          .join(" | ")}`,
    );
    expect(report, report.join("\n")).toEqual([]);
  });

  test(`${path} does not scroll sideways`, async ({ page }) => {
    await page.goto(path);
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(over).toBeLessThanOrEqual(1);
  });
}

test("model switch changes the dishes", async ({ page }) => {
  await page.goto("/");
  const first = page.getByRole("img", { name: /Recalled\?:/ }).first();
  const small = await first.getAttribute("aria-label");
  await page.locator("label", { hasText: /Large model|Gemma 4 26B/ }).click();
  await expect(first).not.toHaveAttribute("aria-label", small ?? "");
});

test("a check opens to show both answers", async ({ page }) => {
  await page.goto("/sites/recall_check");
  await page
    .getByRole("button", { name: /photo of the label/i })
    .first()
    .click();
  await expect(page.getByText("Published network").first()).toBeVisible();
  await expect(page.getByText("Tuned network").first()).toBeVisible();
});

test("lab replay steps through the run", async ({ page }) => {
  await page.goto("/lab");
  await page.getByRole("button", { name: /Replay the run/ }).click();
  await expect(page.getByLabel("Replay log").locator("li")).not.toHaveCount(1, {
    timeout: 5000,
  });
});

test("keyboard reaches the main action first after skip link", async ({
  page,
  browserName,
}) => {
  test.skip(browserName === "webkit", "WebKit skips links on Tab by default");
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
});

test("agent files are public and valid", async ({ request }) => {
  for (const f of [
    "/agent-manifest.json",
    "/petri.network.json",
    "/.well-known/agent-card.json",
    "/data/bench.json",
  ]) {
    const r = await request.get(f);
    expect(r.ok(), f).toBeTruthy();
    expect(r.headers()["access-control-allow-origin"], f).toBe("*");
    await r.json();
  }
  const llms = await request.get("/llms.txt");
  expect(await llms.text()).toContain("# Petri");
});

test("free model refuses other origins", async ({ request }) => {
  const r = await request.post("/api/llm/chat/completions", {
    headers: {
      Origin: "https://evil.example",
      "Content-Type": "application/json",
    },
    data: { messages: [] },
  });
  expect(r.status()).toBe(403);
});

test("site check refuses private and non-https addresses", async ({
  request,
}) => {
  for (const [url, msg] of [
    ["http://169.254.169.254/", "Only https"],
    ["https://localhost/", "Only public"],
    ["https://10.0.0.1/", "Only public"],
  ]) {
    const r = await request.get(`/api/check?url=${encodeURIComponent(url)}`);
    expect(r.status(), url).toBeGreaterThanOrEqual(400);
    expect((await r.json()).error, url).toContain(msg);
  }
});

test("site check form shows an error for a bad address", async ({ page }) => {
  await page.goto("/check");
  await page.getByLabel("Site address").fill("https://localhost/");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText("Only public sites.")).toBeVisible();
  expect(page.url()).toContain("/check?url=");
});

test("home explains the rings and the audit form goes to /check", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("Share of each site's checks passed.").first(),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "How the audit works" }),
  ).toBeVisible();
  await page.getByLabel("Site address").fill("https://localhost/");
  await page
    .getByRole("button", { name: /Audit a site/ })
    .first()
    .click();
  await page.waitForURL(/\/check\?url=/);
  await expect(page.getByLabel("Site address")).toHaveValue(
    "https://localhost/",
  );
});

test("check page offers a failing example from the bench", async ({ page }) => {
  await page.goto("/check");
  await expect(
    page.getByRole("button", { name: /See a failing example/ }),
  ).toBeVisible();
});

test("ask page counts the five shared reads", async ({ page }) => {
  await page.goto("/ask");
  await expect(page.getByText("shares five reads")).toBeVisible();
});
