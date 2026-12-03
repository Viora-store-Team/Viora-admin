import type { Page } from "@playwright/test";

const api = "https://api.vioragaza.com/api";
const admin = { id: 1, name: "QA Admin", email: "qa@example.test", role: "ADMIN", isActive: true };
const emptyPage = { page: 1, limit: 20, total: 0, totalPages: 0 };

export const store = { id: 7, name: "متجر الياسمين" };
export const customer = { id: 8, name: "أحمد سالم", email: "ahmad@example.test" };
export const createdAt = "2026-11-19T09:45:00.000Z";
export const conversation = {
  id: 41,
  store,
  customer,
  lastMessage: { preview: "الطلب جاهز", side: "STORE", at: createdAt },
  lastSeq: 7,
  reactionsVersion: 0,
  contactAttemptCount: 2,
  lastContactAttemptAt: createdAt,
  createdAt,
};
export const attemptsOnly = {
  ...conversation,
  id: 42,
  customer: { id: 9, name: "سارة", email: "sara@example.test" },
  lastMessage: null,
  lastSeq: 0,
  contactAttemptCount: 1,
};
export const attempt = {
  id: 91,
  conversationId: 41,
  senderSide: "CUSTOMER",
  text: "راسلني على 0591234567",
  kinds: ["PHONE"],
  createdAt,
  store,
  customer: { id: customer.id, name: customer.name },
};

type MockRequest = { path: string; params: URLSearchParams; method: string };
type MockReply = { status?: number; json: Record<string, unknown> };

export async function serveChatApi(page: Page, reply: (request: MockRequest) => MockReply | undefined) {
  const requests: MockRequest[] = [];
  await page.addInitScript(() => localStorage.setItem("token", "qa-fixture"));
  await page.route(`${api}/**`, async (route) => {
    const url = new URL(route.request().url());
    const request = {
      path: url.pathname.slice("/api".length),
      params: url.searchParams,
      method: route.request().method(),
    };
    requests.push(request);
    const base: Record<string, Record<string, unknown>> = {
      "/health": { success: true },
      "/admin/me": { success: true, user: admin },
      "/notifications/count": { success: true, unread: 0 },
      "/notifications": { success: true, notifications: [], unread: 0, pagination: emptyPage },
      "/admin/categories": { success: true, categories: [], count: 0 },
      "/admin/sizes": { success: true, sizes: [] },
    };
    await route.fulfill(reply(request) ?? (base[request.path]
      ? { json: base[request.path] }
      : { status: 404, json: { success: false, message: "غير موجود" } }));
  });
  return requests;
}

export function isChatMutation({ path, method }: MockRequest): boolean {
  return /\/chat(\/|$)/.test(path) && (method !== "GET" || /\/read(\/|$)/.test(path));
}
