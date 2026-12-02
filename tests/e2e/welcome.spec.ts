import { expect, test, type Page } from "@playwright/test";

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

async function readScenario(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(
    () =>
      (
        window as typeof window & {
          __TAURI_TEST_SCENARIO__: Record<string, unknown>;
        }
      ).__TAURI_TEST_SCENARIO__,
  );
}

async function goToSecrets(
  page: Page,
  strength: RegExp = /低.*仅 SearXNG 原生引擎/,
): Promise<void> {
  await page
    .getByRole("button", { name: "开始配置", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "选择搜索能力" })).toBeVisible();
  await page.getByRole("radio", { name: strength }).check();
  await page
    .getByRole("button", { name: "下一步：配置密钥", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "补齐可选密钥" })).toBeVisible();
}

test("does not force the welcome wizard on startup", async ({ page }) => {
  await installMock(page, { onboardingCompleted: false });
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "系统状态" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "欢迎使用" }),
  ).toHaveCount(0);
});

test("auto-detects a fresh install and completes skippable steps", async ({
  page,
}) => {
  await installMock(page, {
    root: null,
    rootValid: false,
    onboardingCompleted: false,
    detectedRoot: "C:\\Users\\fixture\\agent_search_gateway",
  });
  await page.goto("/#/welcome");

  await expect(page.getByRole("heading", { name: "欢迎使用" })).toBeVisible();
  await expect(
    page.getByText("C:\\Users\\fixture\\agent_search_gateway"),
  ).toBeVisible();
  await expectIntegratedWelcome(page);

  await page
    .getByRole("button", { name: "开始配置", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "选择搜索能力" })).toBeVisible();
  await expect(
    page.getByRole("radio", { name: /低.*仅 SearXNG 原生引擎/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: /中.*原生引擎 \+ DeepSeek/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: /高.*再加入 SearXNG 扩展/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: /tracemoe/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: /saucenao/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "下一步：配置密钥", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "补齐可选密钥" })).toBeVisible();
  await expect(page.getByText("DeepSeek API Key").first()).toBeVisible();
  await page.getByRole("button", { name: "暂时跳过密钥" }).click();

  await expect(
    page.getByRole("heading", { name: "按需添加站点扩展" }),
  ).toBeVisible();
  await expect(page.getByText("Bilibili", { exact: true })).toBeVisible();
  await expect(page.getByText("微博", { exact: true })).toBeVisible();
  await expect(page.getByText("知网", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "完成前检查" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "完成并进入控制台", exact: true })
    .click();

  await expect(page.getByRole("heading", { name: "系统状态" })).toBeVisible();
  expect((await readScenario(page)).onboardingCompleted).toBe(true);
  const commands = await page.evaluate(
    () =>
      (
        window as typeof window & {
          __TAURI_TEST_CLI_COMMANDS__: string[];
        }
      ).__TAURI_TEST_CLI_COMMANDS__,
  );
  expect(commands.filter((command) => command === "restart")).toHaveLength(0);
  expect((await readScenario(page)).engineMutations).toContainEqual([
    "disable",
    "searxng:bilibili",
    "searxng:tavily",
  ]);
});

test("makes progress, optional steps, and the key queue explicit", async ({
  page,
}) => {
  await installMock(page, { onboardingCompleted: false });
  await page.goto("/#/welcome");

  const steps = page.locator(".welcome-step-trigger");
  await expect(steps).toHaveCount(4);
  await expect(page.locator(".welcome-progress-count")).toHaveText("1 / 4");
  await expect(page.locator(".welcome-step-optional")).toHaveCount(2);
  await expectIntegratedWelcome(page);

  await page
    .getByRole("button", { name: "开始配置", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "选择搜索能力" })).toBeVisible();
  await expect(page.locator(".welcome-step-trigger[data-complete='true']")).toHaveCount(1);
  await expect(page.locator(".welcome-progress-count")).toHaveText("2 / 4");

  await page
    .getByRole("button", { name: "下一步：配置密钥", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "补齐可选密钥" })).toBeVisible();
  await expect(page.locator(".welcome-secret-queue__item").first()).toBeVisible();
  await expect(page.locator(".welcome-progress-count")).toHaveText("3 / 4");
});

test("removes welcome content surfaces in light mode", async ({ page }) => {
  await installMock(page, { onboardingCompleted: false });
  await page.goto("/#/welcome");
  await expect(page.getByRole("heading", { name: "欢迎使用" })).toBeVisible();
  await page.getByRole("button", { name: "切换到浅色主题" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  const lightSurface = page.locator(".welcome-surface");
  await expect(lightSurface).toBeVisible();
  expect(
    await lightSurface.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        backgroundColor: style.backgroundColor,
        backgroundImage: style.backgroundImage,
        boxShadow: style.boxShadow,
      };
    }),
  ).toEqual({
    backgroundColor: "rgba(0, 0, 0, 0)",
    backgroundImage: "none",
    boxShadow: "none",
  });

  await page
    .getByRole("button", { name: "开始配置", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "选择搜索能力" }),
  ).toBeVisible();
  const sourceList = page.locator(".welcome-reverse-source-list");
  await expect(sourceList).toBeVisible();
  await expect(sourceList).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );

  await page
    .getByRole("button", { name: "下一步：配置密钥", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "补齐可选密钥" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "暂时跳过密钥" }).click();
  await expect(
    page.getByRole("heading", { name: "按需添加站点扩展" }),
  ).toBeVisible();
  const extensionList = page.locator(".welcome-extension-list");
  await expect(extensionList).toBeVisible();
  await expect(extensionList).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
  await page.screenshot({
    path: `test-results/welcome-${test.info().project.name}-light-flat.png`,
    fullPage: true,
  });
});

test("applies high search strength and selected reverse-image sources", async ({
  page,
}) => {
  await installMock(page, {
    onboardingCompleted: false,
  });
  await page.goto("/#/welcome");

  await goToSecrets(page, /高.*再加入 SearXNG 扩展/);
  await page.getByRole("button", { name: "上一步" }).click();
  await page.getByRole("checkbox", { name: /saucenao/ }).check();
  await page
    .getByRole("button", { name: "下一步：配置密钥", exact: true })
    .click();

  const secretInput = page.getByPlaceholder("输入后仅通过 stdin 发送");
  await secretInput.fill("deepseek-key");
  await page.getByRole("button", { name: "保存密钥" }).click();
  await expect(page.getByText("SauceNAO API Key")).toBeVisible();
  await secretInput.fill("saucenao-key");
  await page.getByRole("button", { name: "保存密钥" }).click();

  await page.getByRole("button", { name: "应用设置并继续" }).click();
  await expect(
    page.getByRole("heading", { name: "按需添加站点扩展" }),
  ).toBeVisible();

  expect((await readScenario(page)).engineMutations).toContainEqual([
    "enable",
    "gateway.upstream:deepseek",
    "gateway.reverse_image:saucenao",
  ]);
});

test("keeps a failed secret input available", async ({ page }) => {
  await installMock(page, {
    onboardingCompleted: false,
    secretError: "密钥写入失败。",
  });
  await page.goto("/#/welcome");
  await goToSecrets(page);

  const input = page.getByPlaceholder("输入后仅通过 stdin 发送");
  await input.fill("super-secret");
  await page.getByRole("button", { name: "保存密钥" }).click();

  await expect(page.getByText("密钥写入失败。", { exact: true }).first()).toBeVisible();
  await expect(input).toHaveValue("super-secret");
});

test("sets a missing SearXNG API key through the engine secret command", async ({
  page,
}) => {
  await installMock(page, {
    onboardingCompleted: false,
    engines: [
      {
        id: "searxng:exaapi",
        group: "searxng",
        name: "exaapi",
        kind: "searxng",
        enabled: true,
        available: false,
        routing: ["rotating"],
        requires: ["searxng.engines.exaapi.api_key"],
      },
    ],
  });
  await page.goto("/#/welcome");
  await goToSecrets(page);

  await expect(page.getByText("exaapi API Key").first()).toBeVisible();
  const input = page.getByPlaceholder("输入后仅通过 stdin 发送");
  await input.fill("exaapi-key");
  await page.getByRole("button", { name: "保存密钥" }).click();

  await expect(
    page.getByText("没有待配置的密钥", { exact: true }),
  ).toBeVisible();
  expect((await readScenario(page)).secretMutations).toContainEqual([
    "secret",
    "searxng:exaapi",
    "--name",
    "api_key",
    "--stdin",
  ]);
});

test("restarts once after installing an extension during onboarding", async ({
  page,
}) => {
  await installMock(page, {
    onboardingCompleted: false,
    extensions: [],
  });
  await page.goto("/#/welcome");
  await goToSecrets(page);
  await page.getByRole("button", { name: "暂时跳过密钥" }).click();

  const bilibili = page
    .locator(".welcome-extension-row")
    .filter({ hasText: "Bilibili" });
  await bilibili.getByRole("button", { name: "安装" }).click();
  await expect(
    page.getByText(/agent-search-gateway-plugin-bilibili(?:@\S+)? 已安装/),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "完成、重启并进入控制台" })
    .click();
  await expect(page.getByRole("heading", { name: "系统状态" })).toBeVisible();

  const commands = await page.evaluate(
    () =>
      (
        window as typeof window & {
          __TAURI_TEST_CLI_COMMANDS__: string[];
        }
      ).__TAURI_TEST_CLI_COMMANDS__,
  );
  expect(commands.filter((command) => command === "restart")).toHaveLength(1);
  expect((await readScenario(page)).onboardingCompleted).toBe(true);
});

test("keeps onboarding open when the final restart fails and allows retry", async ({
  page,
}) => {
  await installMock(page, {
    onboardingCompleted: false,
    extensions: [],
    restartError: "整栈重启失败。",
  });
  await page.goto("/#/welcome");
  await goToSecrets(page);
  await page.getByRole("button", { name: "暂时跳过密钥" }).click();

  const bilibili = page
    .locator(".welcome-extension-row")
    .filter({ hasText: "Bilibili" });
  await bilibili.getByRole("button", { name: "安装" }).click();
  await expect(bilibili.getByRole("button", { name: "已安装" })).toBeVisible();
  await page
    .getByRole("button", { name: "完成、重启并进入控制台" })
    .click();

  await expect(
    page.getByText("整栈重启失败。", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "按需添加站点扩展" }),
  ).toBeVisible();
  expect((await readScenario(page)).onboardingCompleted).toBe(false);

  await page.evaluate(() => {
    delete (
      window as typeof window & {
        __TAURI_TEST_SCENARIO__: { restartError?: string };
      }
    ).__TAURI_TEST_SCENARIO__.restartError;
  });
  await page
    .getByRole("button", { name: "完成、重启并进入控制台" })
    .click();
  await expect(page.getByRole("heading", { name: "系统状态" })).toBeVisible();
  expect((await readScenario(page)).onboardingCompleted).toBe(true);
});

test("falls back to manual installation selection when auto-detection misses", async ({
  page,
}) => {
  await installMock(page, {
    root: null,
    rootValid: false,
    onboardingCompleted: false,
    detectedRoot: null,
    selectedRoot: "C:\\Custom\\agent_search_gateway",
  });
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "连接你的 ASG 安装" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "选择 ASG 安装目录" }).click();
  await expect(page.getByRole("heading", { name: "系统状态" })).toBeVisible();
  expect((await readScenario(page)).root).toBe(
    "C:\\Custom\\agent_search_gateway",
  );
});

test("can reopen the welcome wizard from settings", async ({ page }) => {
  await installMock(page);
  await page.goto("/#/settings");
  await expect(
    page.getByRole("heading", { name: "设置", exact: true }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "重新打开欢迎向导" })
    .click();
  await expect(page.getByRole("heading", { name: "欢迎使用" })).toBeVisible();
  expect((await readScenario(page)).onboardingCompleted).toBe(false);
});

async function expectIntegratedWelcome(page: Page): Promise<void> {
  const workspace = page.locator(".welcome-workspace");
  await expect(workspace).toHaveCount(1);
  await expect(workspace.locator(".glass-surface")).toHaveCount(0);
  expect(
    await workspace.evaluate((element) => {
      const style = getComputedStyle(element);
      return (
        style.getPropertyValue("backdrop-filter") ||
        style.getPropertyValue("-webkit-backdrop-filter")
      );
    }),
  ).toBe("none");
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
}
