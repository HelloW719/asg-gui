import { expect, test, type Page } from "@playwright/test";

async function installMock(page: Page): Promise<void> {
  await page.addInitScript({ path: "tests/e2e/tauri-mock.js" });
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

test("rapid route and theme churn settles without runtime errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await installMock(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "系统状态" })).toBeVisible();

  for (let cycle = 0; cycle < 4; cycle += 1) {
    for (const name of ["检索", "来源", "设置", "维护", "状态"]) {
      await page.getByRole("link", { name, exact: true }).click();
    }
  }
  for (let index = 0; index < 40; index += 1) {
    await page.getByRole("button", { name: /切换到.+主题/ }).click();
  }

  await expect(page.getByRole("heading", { name: "系统状态" })).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.dataset.theme ===
        (
          document.querySelector("m3e-theme") as
            | (HTMLElement & { scheme?: string })
            | null
        )?.scheme,
    ),
  ).toBe(true);
  await expectNoHorizontalOverflow(page);
  expect(errors).toEqual([]);
});

test("coalesces rapid duplicate search and fetch submissions", async ({
  page,
}) => {
  await installMock(page);
  await page.goto("/#/explore");
  await expect(
    page.getByRole("heading", { name: "检索与抓取" }),
  ).toBeVisible();

  await page
    .getByPlaceholder("输入问题、关键词或站点范围")
    .fill("double submit");
  await page.getByRole("button", { name: "开始搜索" }).dblclick({ delay: 0 });
  await expect(
    page.getByText(/SEARCH_RESULT_TOKEN: double submit/),
  ).toBeVisible();

  await page.getByRole("tab", { name: "抓取" }).click();
  await page
    .getByPlaceholder("https://example.com/article")
    .fill("https://example.org/double-submit");
  await page.getByRole("button", { name: "抓取正文" }).dblclick({ delay: 0 });
  await expect(
    page.getByText(/FETCH_RESULT_TOKEN: https:\/\/example\.org\/double-submit/),
  ).toBeVisible();
  await page.waitForTimeout(150);

  const commandCounts = await page.evaluate(() => {
    const commands = (
      window as typeof window & {
        __TAURI_TEST_CLI_COMMANDS__: string[];
      }
    ).__TAURI_TEST_CLI_COMMANDS__;
    return {
      search: commands.filter((command) => command === "search").length,
      fetch: commands.filter((command) => command === "fetch").length,
    };
  });
  expect(commandCounts).toEqual({ search: 1, fetch: 1 });
});
