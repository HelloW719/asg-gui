import { expect, test, type Page } from "@playwright/test";

const browserErrors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  browserErrors.set(page, errors);
  page.on("pageerror", (error) => {
    errors.push(`pageerror: ${error.stack ?? error.message}`);
  });
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(`console: ${message.text()}`);
    }
  });
  page.on("requestfailed", (request) => {
    errors.push(
      `requestfailed: ${request.method()} ${request.url()} ${request.failure()?.errorText}`,
    );
  });
});

test.afterEach(async ({ page }) => {
  expect(browserErrors.get(page) ?? []).toEqual([]);
});

async function installMock(
  page: Page,
  scenario: Record<string, unknown> = {},
): Promise<void> {
  await page.addInitScript((value) => {
    (
      window as typeof window & {
        __TAURI_TEST_SCENARIO__?: Record<string, unknown>;
      }
    ).__TAURI_TEST_SCENARIO__ = value;
  }, scenario);
  await page.addInitScript({ path: "tests/e2e/tauri-mock.js" });
}

test("refreshes status and configuration when switching to another valid root", async ({
  page,
}) => {
  const nextRoot = "C:\\ASG-Fixture-B";
  await installMock(page, { selectedRoot: nextRoot });
  await page.goto("/#/settings");
  await expect(
    page.getByRole("heading", { name: "设置", exact: true }),
  ).toBeVisible();

  const marker = page.locator(".config-field").filter({
    hasText: "gateway.root_marker",
  });
  await expect(marker).toContainText("C:\\ASG-Fixture");

  await page.getByRole("button", { name: "切换目录" }).click();
  await expect(marker).toContainText(nextRoot);

  const calls = await page.evaluate(() => {
    const scenario = (
      window as typeof window & {
        __TAURI_TEST_SCENARIO__: {
          statusCallCount: number;
          configCallCount: number;
        };
      }
    ).__TAURI_TEST_SCENARIO__;
    return {
      status: scenario.statusCallCount,
      config: scenario.configCallCount,
    };
  });
  expect(calls.status).toBeGreaterThanOrEqual(2);
  expect(calls.config).toBeGreaterThanOrEqual(2);
});

test("keeps search and fetch results isolated across tabs", async ({ page }) => {
  await installMock(page);
  await page.goto("/#/explore");
  await expect(
    page.getByRole("heading", { name: "检索与抓取" }),
  ).toBeVisible();

  await page
    .getByPlaceholder("输入问题、关键词或站点范围")
    .fill("search isolation");
  await page.getByRole("button", { name: "开始搜索" }).click();

  const activePanel = page.locator('[role="tabpanel"]:visible');
  await expect(
    activePanel.getByText(/SEARCH_RESULT_TOKEN: search isolation/),
  ).toBeVisible();
  await expect(activePanel.getByText("12 ms · 调用成功")).toBeVisible();

  await page.getByRole("tab", { name: "抓取" }).click();
  await expect(
    activePanel.getByText(/SEARCH_RESULT_TOKEN/),
  ).toHaveCount(0);
  await expect(
    activePanel.getByText("等待抓取结果", { exact: true }),
  ).toBeVisible();

  await page
    .getByPlaceholder("https://example.com/article")
    .fill("https://example.org/fixture");
  await page.getByRole("button", { name: "抓取正文" }).click();
  await expect(
    activePanel.getByText(/FETCH_RESULT_TOKEN: https:\/\/example\.org\/fixture/),
  ).toBeVisible();
  await expect(activePanel.getByText("7 ms · 调用成功")).toBeVisible();

  await page.getByRole("tab", { name: "搜索" }).click();
  await expect(activePanel.getByText(/FETCH_RESULT_TOKEN/)).toHaveCount(0);
  await expect(
    activePanel.getByText(/SEARCH_RESULT_TOKEN: search isolation/),
  ).toBeVisible();
});

test("keeps structured search and fetch failures isolated", async ({ page }) => {
  await installMock(page, { explorerError: "上游暂时不可用。" });
  await page.goto("/#/explore");
  await expect(
    page.getByRole("heading", { name: "检索与抓取" }),
  ).toBeVisible();

  await page
    .getByPlaceholder("输入问题、关键词或站点范围")
    .fill("failed search");
  await page.getByRole("button", { name: "开始搜索" }).click();

  const activePanel = page.locator('[role="tabpanel"]:visible');
  await expect(
    activePanel.getByText("上游暂时不可用。", { exact: true }),
  ).toBeVisible();
  await expect(
    activePanel.getByText(/\[SEARCH_UPSTREAM\] 上游暂时不可用。/),
  ).toBeVisible();

  await page.getByRole("tab", { name: "抓取" }).click();
  await expect(
    activePanel.getByText("上游暂时不可用。", { exact: true }),
  ).toHaveCount(0);

  await page
    .getByPlaceholder("https://example.com/article")
    .fill("https://example.org/failure");
  await page.getByRole("button", { name: "抓取正文" }).click();
  await expect(
    activePanel.getByText("上游暂时不可用。", { exact: true }),
  ).toBeVisible();
  await expect(
    activePanel.getByText(/\[FETCH_NETWORK\] 上游暂时不可用。/),
  ).toBeVisible();
  await expect(
    activePanel.getByText(/\[SEARCH_UPSTREAM\]/),
  ).toHaveCount(0);
});

test("keeps secret input visible when the write fails", async ({ page }) => {
  await installMock(page, { secretError: "密钥写入失败。" });
  await page.goto("/#/settings");
  await expect(
    page.getByRole("heading", { name: "设置", exact: true }),
  ).toBeVisible();

  await page
    .locator(".config-field")
    .filter({ hasText: "secrets.test.api_key" })
    .click();
  const input = page.getByPlaceholder("输入后仅通过 stdin 发送");
  await input.fill("super-secret");
  await page.getByRole("button", { name: "保存并重启" }).click();

  await expect(page.getByRole("heading", { name: "更新密钥" })).toBeVisible();
  await expect(page.getByText("密钥写入失败。", { exact: true }).first()).toBeVisible();
  await expect(input).toHaveValue("super-secret");
});

test("keeps engine mutation errors visible after the operation settles", async ({
  page,
}) => {
  await installMock(page, { engineMutationError: "引擎更新失败。" });
  await page.goto("/#/sources");
  await expect(page.getByRole("heading", { name: "引擎与扩展" })).toBeVisible();

  const engine = page.locator(".engine-card").filter({ hasText: "deepseek" });
  await engine.getByRole("checkbox").check({ force: true });

  await expect(page.getByText("引擎更新失败。", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("deepseek 已启用。", { exact: true })).toHaveCount(0);
});

test("allows structured extension fields to be edited and validated", async ({
  page,
}) => {
  await installMock(page, {
    extensions: [
      {
        id: "object-extension",
        name: "Object Extension",
        version: "1.0.0",
        provides: ["fetch"],
        path: "C:\\ASG-Fixture\\data\\extensions\\object-extension",
        backends: [],
        fetch_channels: [{ id: "object:http", name: "HTTP" }],
        search_engines: [],
      },
    ],
    extensionConfig: { limits: { max: 1 } },
    extensionConfigFields: [
      {
        key: "limits",
        type: "object",
        required: false,
        description: "抓取限制",
      },
    ],
  });
  await page.goto("/#/sources");
  await page.getByRole("tab", { name: "扩展 V2" }).click();
  await page.getByRole("button", { name: "配置", exact: true }).click();

  const editor = page.locator(".extension-editor textarea");
  await expect(editor).toHaveValue(/"max": 1/);
  await editor.fill('{"max":');
  await page.getByText("抓取限制", { exact: true }).click();
  await expect(page.locator(".structured-field-error")).toBeVisible();

  await editor.fill('{"max": 5}');
  await page.getByText("抓取限制", { exact: true }).click();
  await expect(page.locator(".structured-field-error")).toHaveCount(0);
});
