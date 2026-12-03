import { expect, test, type Page } from "@playwright/test";
import { attempt, attemptsOnly, conversation, createdAt, customer, isChatMutation, serveChatApi, store } from "./helpers/chatApi";

async function serveList(page: Page) {
  return serveChatApi(page, ({ path, params }) => {
    const pageNumber = Number(params.get("page") ?? 1);
    if (path === "/admin/chat/conversations") {
      const q = params.get("q");
      return {
        json: {
          success: true,
          conversations: q === "أحمد" ? [conversation] : [conversation, attemptsOnly],
          pagination: { page: pageNumber, limit: 20, total: q ? 1 : 22, totalPages: q ? 1 : 2 },
        },
      };
    }
    if (path === "/admin/chat/contact-attempts/stores") {
      return {
        json: {
          success: true,
          stores: [{ store, attempts: 3, lastAttemptAt: createdAt }],
          pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
        },
      };
    }
    if (path === "/admin/chat/contact-attempts") {
      return {
        json: {
          success: true,
          attempts: [attempt],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        },
      };
    }
  });
}

const listPath = "/admin/chat/conversations";

test("sidebar opens conversations from the monitoring group after reviews", async ({ page }) => {
  await serveList(page);
  await page.goto("/categories");
  const nav = page.getByRole("navigation", { name: "لوحة مالك المنصة" });
  await expect(nav.getByText("المراقبة", { exact: true })).toBeVisible();
  const links = await nav.getByRole("link").allTextContents();
  expect(links.indexOf("المحادثات")).toBe(links.indexOf("التقييمات") + 1);
  await nav.getByRole("link", { name: "المحادثات" }).click();
  await expect(page).toHaveURL("/chats");
  await expect(page.getByRole("heading", { name: "المحادثات", exact: true })).toBeVisible();
});

test("conversation rows show parties, sender, preview, time and attempt count", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-19T09:45:00.000Z"));
  const requests = await serveList(page);
  await page.goto("/chats");
  const row = page.getByRole("row").filter({ hasText: customer.name });
  await expect(row.getByText(store.name, { exact: true })).toBeVisible();
  await expect(row.getByText("المتجر", { exact: true })).toBeVisible();
  await expect(row.getByText("الطلب جاهز", { exact: true })).toBeVisible();
  await expect(row.locator("time")).toHaveAttribute("datetime", createdAt);
  await expect(row.locator("time")).toHaveText("قبل شهرين");
  await expect(row.getByText("2 محاولة", { exact: true })).toBeVisible();
  await row.click();
  await expect(page).toHaveURL("/chats/41");
  expect(requests.filter(isChatMutation)).toEqual([]);
});

test("attempts-only conversations appear as cards with their empty preview on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await serveList(page);
  await page.goto("/chats");
  await expect(page.getByRole("link", { name: /لا رسائل — محاولات تواصل فقط/ })).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("debounced search sends the final q and resets pagination", async ({ page }) => {
  const requests = await serveList(page);
  await page.goto("/chats");
  await page.getByRole("button", { name: "التالي" }).click();
  await expect.poll(() => requests.filter(({ path }) => path === listPath).at(-1)?.params.get("page")).toBe("2");

  const search = page.getByRole("searchbox", { name: "بحث" });
  await search.fill("أح");
  await search.fill("أحمد");
  await expect.poll(() => requests.filter(({ path, params }) => path === listPath && params.has("q"))
    .map(({ params }) => [params.get("q"), params.get("page")])).toEqual([["أحمد", "1"]]);
  await expect(page.getByRole("row").filter({ hasText: "سارة" })).toHaveCount(0);
});

test("contact-attempt toggle sends the true filter and omits it when cleared", async ({ page }) => {
  const requests = await serveList(page);
  await page.goto("/chats");
  const toggle = page.getByRole("switch", { name: "فيها محاولات تواصل" });
  const latest = () => requests.filter(({ path }) => path === listPath).at(-1)?.params;
  await toggle.click();
  await expect.poll(() => latest()?.get("hasAttempts")).toBe("true");
  await toggle.click();
  await expect.poll(() => latest()?.has("hasAttempts")).toBe(false);
});

test("a linked store filter can be removed from the URL and query", async ({ page }) => {
  const requests = await serveList(page);
  await page.goto("/chats?storeId=7");
  const latest = () => requests.filter(({ path }) => path === listPath).at(-1)?.params;
  await expect.poll(() => latest()?.get("storeId")).toBe("7");
  await page.getByRole("button", { name: /إزالة فلتر المتجر/ }).click();
  await expect(page).toHaveURL("/chats");
  await expect.poll(() => latest()?.has("storeId")).toBe(false);
});

test("attempts tab shows store rankings and original text, and a store filters the list", async ({ page }) => {
  const requests = await serveList(page);
  await page.goto("/chats");
  await page.getByRole("button", { name: "محاولات التواصل", exact: true }).click();
  await expect(page).toHaveURL("/chats?tab=attempts");
  const topStore = page.getByRole("button", { name: /متجر الياسمين/ });
  await expect(topStore).toContainText("3 محاولة");
  await expect(page.getByText(attempt.text, { exact: true })).toBeVisible();
  await expect(page.getByText("رقم جوال", { exact: true })).toBeVisible();
  await topStore.click();
  await expect.poll(() => requests.filter(({ path }) => path === "/admin/chat/contact-attempts").at(-1)?.params.get("storeId")).toBe("7");
  const attempts = page.getByRole("region", { name: "آخر محاولات التواصل" });
  await attempts.getByRole("link", { name: /متجر الياسمين/ }).click();
  await expect(page).toHaveURL("/chats/41");
  expect(requests.filter(isChatMutation)).toEqual([]);
});


async function serveDetails(page: Page) {
  const owner = {
    id: 12, name: "تاجر الياسمين", email: "merchant@example.test", phone: null,
    emailVerified: true, isActive: true, createdAt,
  };
  const storeSummary = { ...store, status: "APPROVED", isActive: true };
  const storeDetail = {
    ...storeSummary, owner, city: null, logoUrl: null, coverUrl: null, phone: null, address: null,
    hiddenAt: null, reviewedAt: null, reviewedBy: null, rejectionReason: null, createdAt, updatedAt: createdAt,
    productsCount: 0, ordersCount: 0, categories: [], revenue: "0",
  };
  const commonUser = {
    phone: null, avatarUrl: null, emailVerified: true, isActive: true, createdAt,
    updatedAt: createdAt, ordersCount: 0, addressesCount: 0, hasPassword: true, linkedGoogle: false,
  };

  return serveChatApi(page, ({ path }) => {
    if (path === "/admin/stores/7") return { json: { success: true, store: storeDetail } };
    if (path === "/admin/users/8") return {
      json: { success: true, user: { ...commonUser, ...customer, role: "CUSTOMER", store: null, totalSpent: "0" } },
    };
    if (path === "/admin/users/12") return {
      json: { success: true, user: { ...commonUser, ...owner, role: "MERCHANT", store: storeSummary, revenue: "0" } },
    };
  });
}

test("store detail links to its conversations", async ({ page }) => {
  await serveDetails(page);
  await page.goto("/stores/7");
  await expect(page.getByRole("heading", { name: store.name })).toBeVisible();
  const link = page.getByRole("link", { name: "محادثات المتجر", exact: true });
  await expect(link).toHaveAttribute("href", "/chats?storeId=7");
});

test("only the customer detail links to that user's conversations", async ({ page }) => {
  await serveDetails(page);
  await page.goto("/users/8");
  await expect(page.getByRole("heading", { name: customer.name })).toBeVisible();
  const link = page.getByRole("link", { name: "محادثاته", exact: true });
  await expect(link).toHaveAttribute("href", "/chats?customerId=8");

  await page.goto("/users/12");
  await expect(page.getByRole("heading", { name: "تاجر الياسمين" })).toBeVisible();
  await expect(link).toHaveCount(0);
});
