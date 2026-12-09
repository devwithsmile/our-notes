import { test, expect } from "@playwright/test";

test("everyone can edit shared wedding lists without an account", async ({
  page,
  browser,
}) => {
  test.skip(
    process.env.TEST_PUBLIC_EDITING !== "1",
    "Public-mode server required",
  );
  await page.goto("/");
  await expect(
    page.getByText("Everyone can view and edit. No sign-in needed."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Request access", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "New task", exact: true })
    .fill("Anyone can add this");
  await page.getByRole("button", { name: "Add task", exact: true }).click();
  await expect(
    page.getByText("Anyone can add this", { exact: true }),
  ).toBeVisible();
  const context = await browser.newContext();
  const second = await context.newPage();
  await second.goto("http://localhost:3100");
  await second
    .getByRole("button", { name: "Edit Anyone can add this", exact: true })
    .click();
  await second
    .getByRole("textbox", { name: "Edit task", exact: true })
    .fill("Edited on another machine");
  await second.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByText("Edited on another machine", { exact: true }),
  ).toBeVisible({ timeout: 12000 });
  await page.getByRole("tab", { name: "Guest list", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Guest name", exact: true })
    .fill("Public guest");
  await page.getByRole("button", { name: "Add guest", exact: true }).click();
  await expect(page.getByText("Public guest", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Everyone can view and edit this guest list."),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Sangeet", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Public dancer");
  await page
    .getByRole("textbox", { name: "Song name", exact: true })
    .fill("Public song");
  await page.getByRole("button", { name: "Add person", exact: true }).click();
  const wav = Buffer.alloc(16044);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVE", 8);
  wav.write("fmt ", 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(16000, 40);
  const picker = page.getByLabel("Upload audio for Public dancer", {
    exact: true,
  });
  await picker.setInputFiles({
    name: "too-large.mp3",
    mimeType: "audio/mpeg",
    buffer: Buffer.alloc(4367816),
  });
  await expect(page.locator(".audio-error")).toContainText("4.17 MB");
  await picker.setInputFiles({
    name: "song.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await expect(page.locator("audio")).toBeVisible();
  await page.locator("audio").evaluate((audio) => audio.play());
  await expect
    .poll(() => page.locator("audio").evaluate((audio) => audio.paused))
    .toBe(false);
  await context.close();
});
