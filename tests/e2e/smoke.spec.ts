import { expect, test } from "@playwright/test";
import { gotoAndWait } from "../fixtures/helpers";

test("home page renders", async ({ page }) => {
  await gotoAndWait(page, "/");
  await expect(page.getByRole("heading", { name: "farm-ts" })).toBeVisible();
});
