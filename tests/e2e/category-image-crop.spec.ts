import { test, expect, type Page, type Route } from "@playwright/test";

const api = "https://api.vioragaza.com/api";
const uploadUrl = "https://viora-test.r2.cloudflarestorage.com/cat.png";
const finalUrl = "https://cdn.example.test/platform/cat.png";
const user = { id: 1, name: "QA Admin", email: "qa@example.test", role: "ADMIN", isActive: true };
const emptyPage = { page: 1, limit: 15, total: 0, totalPages: 0 };

const root = {
  id: 1, name: "جمال", slug: "beauty", imageUrl: null, sortOrder: 0, isActive: true, sizeGroup: null,
  sizes: [], noSizes: false, noColors: false, parentId: null, createdAt: "2026-11-01", updatedAt: "2026-11-01",
  childrenCount: 0, productsCount: 0, storesCount: 0, children: [],
};

interface Server {
  tickets: Record<string, unknown>[];
  puts: { type: string | null; size: number }[];
  patches: Record<string, unknown>[];
}

async function serve(page: Page): Promise<Server> {
  const s: Server = { tickets: [], puts: [], patches: [] };
  await page.addInitScript(() => localStorage.setItem("token", "qa-fixture"));
  await page.route(uploadUrl, async (route: Route) => {
    const body = route.request().postDataBuffer();
    s.puts.push({ type: route.request().headers()["content-type"] ?? null, size: body?.length ?? 0 });
    return route.fulfill({ status: 200, body: "" });
  });
  await page.route(`${api}/**`, async (route: Route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api/, "");
    const base: Record<string, unknown> = {
      "/health": { success: true }, "/admin/me": { success: true, user },
      "/notifications/count": { success: true, unread: 0 },
      "/notifications": { success: true, notifications: [], unread: 0, pagination: emptyPage },
      "/admin/sizes": { success: true, sizes: [] },
    };
    if (base[path]) return route.fulfill({ json: base[path] });
    if (path === "/admin/categories" && request.method() === "GET") {
      return route.fulfill({ json: { success: true, categories: [root], count: 1 } });
    }
    if (path === "/uploads/image-ticket") {
      const ticket = request.postDataJSON() as Record<string, unknown>;
      s.tickets.push(ticket);
      return route.fulfill({ json: { success: true, uploadUrl, url: finalUrl, headers: { "Content-Type": ticket.contentType } } });
    }
    if (path === "/admin/categories/1" && request.method() === "PATCH") {
      s.patches.push(request.postDataJSON() as Record<string, unknown>);
      return route.fulfill({ json: { success: true, category: { ...root, ...(request.postDataJSON() as object) } } });
    }
    return route.fulfill({ status: 404, json: { success: false, message: "Unavailable" } });
  });
  return s;
}

/** صورة PNG عريضة 600×300 مرسومة بالمتصفح نفسه */
async function widePng(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 300;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "rgb(200, 30, 30)";
    ctx.fillRect(0, 0, 300, 300);
    ctx.fillStyle = "rgb(30, 30, 200)";
    ctx.fillRect(300, 0, 300, 300);
    return canvas.toDataURL("image/png");
  });
  return Buffer.from(dataUrl.split(",")[1], "base64");
}

async function openEdit(page: Page) {
  await page.goto("/categories");
  await page.getByText("جمال", { exact: true }).first().waitFor();
  await page.getByRole("button", { name: "تعديل" }).first().click();
  return page.getByRole("dialog", { name: "التصنيف" });
}

test("picking an image opens the cropper and uploads a square crop", async ({ page }) => {
  const s = await serve(page);
  const dialog = await openEdit(page);
  const png = await widePng(page);
  await dialog.locator("#category-file").setInputFiles({ name: "wide.png", mimeType: "image/png", buffer: png });

  const stage = dialog.getByRole("group", { name: "منطقة قص الصورة" });
  await expect(stage).toBeVisible();
  // الحفظ مقفول طول ما القص مفتوح
  await expect(dialog.getByRole("button", { name: "حفظ التغييرات", exact: true })).toBeDisabled();

  await dialog.getByRole("button", { name: "تكبير" }).click();
  await dialog.getByRole("button", { name: "اعتماد الصورة" }).click();

  await expect(stage).toHaveCount(0);
  expect(s.tickets).toHaveLength(1);
  expect(s.tickets[0]).toMatchObject({ contentType: "image/png", purpose: "platform" });
  expect(s.puts).toHaveLength(1);
  expect(s.puts[0].type).toBe("image/png");
  expect(s.puts[0].size).toBe(s.tickets[0].size);

  await dialog.getByRole("button", { name: "حفظ التغييرات", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(s.patches[0]).toMatchObject({ imageUrl: finalUrl });
});

test("the cropped file is square", async ({ page }) => {
  await serve(page);
  const dialog = await openEdit(page);
  // نلتقط الملف قبل الرفع: أبعاده من الـ PUT نفسه
  const sizes: { w: number; h: number }[] = [];
  await page.route(uploadUrl, async (route) => {
    const body = route.request().postDataBuffer()!;
    // ترويسة PNG: العرض والطول عند البايت 16 و20
    sizes.push({ w: body.readUInt32BE(16), h: body.readUInt32BE(20) });
    return route.fulfill({ status: 200, body: "" });
  });
  await dialog.locator("#category-file").setInputFiles({ name: "wide.png", mimeType: "image/png", buffer: await widePng(page) });
  await dialog.getByRole("button", { name: "اعتماد الصورة" }).click();
  await expect.poll(() => sizes.length).toBe(1);
  expect(sizes[0]).toEqual({ w: 300, h: 300 });
});

test("Escape cancels only the crop, and an unsupported type never opens it", async ({ page }) => {
  const s = await serve(page);
  const dialog = await openEdit(page);
  await dialog.locator("#category-file").setInputFiles({ name: "wide.png", mimeType: "image/png", buffer: await widePng(page) });
  await expect(dialog.getByRole("group", { name: "منطقة قص الصورة" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("group", { name: "منطقة قص الصورة" })).toHaveCount(0);
  await expect(dialog).toBeVisible();

  await dialog.locator("#category-file").setInputFiles({ name: "a.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
  await expect(dialog.getByText("نوع الصورة غير مدعوم")).toBeVisible();
  await expect(dialog.getByRole("group", { name: "منطقة قص الصورة" })).toHaveCount(0);
  expect(s.tickets).toHaveLength(0);
});
