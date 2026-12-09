import type { Page } from "@playwright/test";

export const FRONTEND_URL =
  process.env.FRONTEND_URL ?? "http://localhost:3000";

export function pageUrl(path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${FRONTEND_URL}${normalized}`;
}

export async function gotoAndWait(page: Page, path = "/"): Promise<void> {
  await page.goto(pageUrl(path), { waitUntil: "domcontentloaded" });
}
