import { expect, test, type Page } from "@playwright/test";
import type { AdminChatMessage } from "../../src/lib/admin/chat";
import { attempt, attemptsOnly, conversation, customer, isChatMutation, serveChatApi, store } from "./helpers/chatApi";

const path = "/admin/chat/conversations/41";
const route = "/chats/41";
const photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==";
const firstDay = "2026-11-18T09:45:00.000Z";
const secondDay = "2026-11-19T09:45:00.000Z";

function message(seq: number, fields: Partial<AdminChatMessage> = {}) {
  return {
    id: seq + 100,
    conversationId: 41,
    seq,
    side: "CUSTOMER",
    type: "TEXT",
    text: null,
    reactions: { customer: null, store: null },
    reactionVersion: 0,
    replyTo: null,
    image: null,
    product: null,
    clientMessageId: `fixture-${seq}`,
    createdAt: secondDay,
    ...fields,
  };
}

const initial = [
  message(5, {
    createdAt: firstDay,
    text: "متوفر مقاس متوسط؟",
    replyTo: { seq: 3, side: "STORE", type: "TEXT", text: "الخامة قطن", imageUrl: null, productName: null },
  }),
  message(6, { side: "STORE", type: "IMAGE", text: "هذه صورة القطعة", image: { url: photo, width: 1, height: 1 } }),
  message(7, {
    type: "PRODUCT",
    text: "هذه القطعة؟",
    product: { id: 8, name: "قميص كتان", imageUrl: photo, price: 125.5, isAvailable: false,
      color: { name: "زيتي", hex: ["#", "5F6F43"].join("") }, size: { name: "متوسط" } },
    reactions: { customer: "👍", store: "❤️" },
    replyTo: { seq: 6, side: "STORE", type: "IMAGE", text: null, imageUrl: photo, productName: null },
  }),
];
const older = message(3, { side: "STORE", text: "بداية المحادثة", createdAt: firstDay });
const newer = message(8, { side: "STORE", text: "وصلت دفعة جديدة" });

async function serveTranscript(page: Page, { empty = false, deleted = false, missing = false } = {}) {
  return serveChatApi(page, ({ path: requested, params }) => {
    if (requested === path) {
      if (missing) return { status: 404, json: { success: false, errorCode: "CHAT_CONVERSATION_NOT_FOUND" } };
      const row = empty ? { ...attemptsOnly, id: 41 } : conversation;
      return { json: { success: true, conversation: deleted
        ? { ...row, customer: { ...customer, name: "حساب محذوف", email: "deleted-8@example.test" } }
        : row,
      } };
    }
    if (requested === `${path}/messages`) {
      if (missing) return { status: 404, json: { success: false, errorCode: "CHAT_CONVERSATION_NOT_FOUND" } };
      if (empty) return { json: { success: true, messages: [], hasMore: false } };
      if (params.get("beforeSeq") === "5") return { json: { success: true, messages: [older, initial[0]], hasMore: false } };
      if (params.get("afterSeq") === "7") return { json: { success: true, messages: [initial[2], newer], hasMore: false } };
      return { json: { success: true, messages: [initial[2], initial[0], initial[1]], hasMore: true } };
    }
    if (requested === "/admin/chat/contact-attempts") {
      return { json: { success: true, attempts: [attempt],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      } };
    }
  });
}

async function openTranscript(page: Page) {
  expect((await page.goto(route))?.status()).toBe(200);
}

function timeline(page: Page) {
  return page.getByRole("list", { name: "سجل الرسائل" });
}

test("transcript header links both parties and shows the start date", async ({ page }) => {
  await serveTranscript(page);
  await openTranscript(page);
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading.getByRole("link", { name: store.name })).toHaveAttribute("href", "/stores/7");
  await expect(heading.getByRole("link", { name: customer.name })).toHaveAttribute("href", "/users/8");
  await expect(page.locator(`header time[datetime="${conversation.createdAt}"]`)).toBeVisible();
});

test("transcript orders messages by sequence, with day separators, sides and times", async ({ page }) => {
  const requests = await serveTranscript(page);
  await openTranscript(page);
  const items = timeline(page).getByRole("listitem");
  await expect(items).toHaveText([/متوفر مقاس متوسط/, /هذه صورة القطعة/, /هذه القطعة/]);
  await expect(items.nth(0).getByText("الزبون", { exact: true })).toBeVisible();
  await expect(items.nth(1).getByText("المتجر", { exact: true })).toBeVisible();
  await expect(timeline(page).getByRole("separator")).toHaveCount(2);
  await expect(items.first().locator("time")).toHaveAttribute("datetime", firstDay);
  await expect(items.last().locator("time")).toHaveAttribute("datetime", secondDay);
  expect(requests.find(({ path: requested }) => requested === `${path}/messages`)?.params.get("limit")).toBe("30");
});

test("message image opens in an enlarged dialog and can be dismissed", async ({ page }) => {
  await serveTranscript(page);
  await openTranscript(page);
  await page.getByRole("button", { name: "تكبير الصورة" }).click();
  const dialog = page.getByRole("dialog", { name: "صورة الرسالة" });
  await expect(dialog.getByRole("img", { name: "صورة الرسالة" })).toHaveAttribute("src", photo);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("unavailable product card displays its snapshot, with price, color and size", async ({ page }) => {
  await serveTranscript(page);
  await openTranscript(page);
  const product = timeline(page).getByRole("listitem").filter({ hasText: "قميص كتان" });
  await expect(product.getByText("قميص كتان", { exact: true })).toBeVisible();
  await expect(product.getByText("125.50 ₪", { exact: true })).toBeVisible();
  await expect(product.getByText("زيتي", { exact: true })).toBeVisible();
  await expect(product.getByText("متوسط", { exact: true })).toBeVisible();
  await expect(product.getByText("غير متاح", { exact: true })).toBeVisible();
});

test("quotes render text and image replies and bubbles show the parties’ reactions", async ({ page }) => {
  await serveTranscript(page);
  await openTranscript(page);
  const quotes = timeline(page).locator("blockquote");
  await expect(quotes.nth(0)).toContainText("الخامة قطن");
  await expect(quotes.nth(1).getByText("صورة", { exact: true })).toBeVisible();
  await expect(quotes.nth(1).locator("img")).toHaveAttribute("src", photo);
  const productMessage = timeline(page).getByRole("listitem").filter({ hasText: "هذه القطعة؟" });
  await expect(productMessage.getByText("👍", { exact: true })).toBeVisible();
  await expect(productMessage.getByText("❤️", { exact: true })).toBeVisible();
});

test("older pages and refresh can race, merge overlaps and keep the transcript ordered", async ({ page }) => {
  const requests = await serveTranscript(page);
  let releaseOlder!: () => void;
  const holdOlder = new Promise<void>((resolve) => { releaseOlder = resolve; });
  await page.route((url) => url.pathname.endsWith("/41/messages") && url.searchParams.get("beforeSeq") === "5", async (request) => {
    await holdOlder;
    await request.fallback();
  });
  try {
    await openTranscript(page);
    const loadOlder = page.getByRole("button", { name: "تحميل الأقدم" });
    await loadOlder.click();
    await expect(loadOlder).toBeDisabled();
    await page.getByRole("button", { name: "تحديث", exact: true }).click();
    await expect(timeline(page).getByText("وصلت دفعة جديدة", { exact: true })).toBeVisible();
    releaseOlder();
    await expect(timeline(page).getByRole("listitem")).toHaveText([
      /بداية المحادثة/, /متوفر مقاس متوسط/, /هذه صورة القطعة/, /هذه القطعة/, /وصلت دفعة جديدة/,
    ]);
    await expect(loadOlder).toHaveCount(0);
    expect(requests.filter(({ path: requested }) => requested === `${path}/messages`)
      .map(({ params }) => [params.get("beforeSeq"), params.get("afterSeq")]))
      .toEqual([[null, null], [null, "7"], ["5", null]]);
    expect(requests.filter(isChatMutation)).toEqual([]);
  } finally {
    releaseOlder();
  }
});

test("attempts-only transcript shows a collapsible attempt panel and fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const requests = await serveTranscript(page, { empty: true });
  await openTranscript(page);
  await expect(page.getByText("لا توجد رسائل في هذه المحادثة")).toBeVisible();
  const attempts = page.getByRole("button", { name: /محاولات التواصل/ });
  await expect(attempts).toHaveAttribute("aria-expanded", "false");
  await expect(attempts).toContainText("1");
  await attempts.click();
  await expect(attempts).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText(attempt.text, { exact: true })).toBeVisible();
  await expect(page.getByText("رقم جوال", { exact: true })).toBeVisible();
  expect(requests.find(({ path: requested }) => requested === "/admin/chat/contact-attempts")?.params.get("conversationId")).toBe("41");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("anonymized customer renders the display name and user link", async ({ page }) => {
  await serveTranscript(page, { deleted: true });
  await openTranscript(page);
  await expect(page.getByRole("link", { name: "حساب محذوف" })).toHaveAttribute("href", "/users/8");
});

test("missing conversation shows a not-found state and a return link", async ({ page }) => {
  await serveTranscript(page, { missing: true });
  await openTranscript(page);
  await expect(page.getByText("المحادثة غير موجودة", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "رجوع للمحادثات" })).toHaveAttribute("href", "/chats");
});

test("transcript exposes no composer controls and only reads chat routes", async ({ page }) => {
  const requests = await serveTranscript(page);
  await openTranscript(page);
  await expect(timeline(page).getByText("هذه صورة القطعة", { exact: true })).toBeVisible();
  await expect(page.getByText(attempt.text, { exact: true })).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /إرسال/ })).toHaveCount(0);
  expect(requests.filter(isChatMutation)).toEqual([]);
});
