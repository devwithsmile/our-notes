import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const key = "browser-test-only-private-setup-token-at-least-32-characters";

test("simple shared checklist works for owner, approved partner, and public reader", async ({
  page,
  browser,
}) => {
  test.skip(
    process.env.TEST_PUBLIC_EDITING === "1",
    "Legacy private-mode regression",
  );
  test.setTimeout(180000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Our to-do list." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Set up list", exact: true }).click();
  await page.getByLabel("Your name", { exact: true }).fill("Alex");
  await page.getByLabel("Username", { exact: true }).fill("alex");
  await page.getByLabel("Password", { exact: true }).fill("alex-test-password");
  await page.getByLabel("Owner setup key").fill(key);
  await page
    .getByRole("button", { name: "Create your owner account", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  for (const task of [
    "Pick up groceries",
    "Book the weekend train tickets",
    "Water the plants",
  ]) {
    await page
      .getByRole("textbox", { name: "New task", exact: true })
      .fill(task);
    await page.getByRole("button", { name: "Add task", exact: true }).click();
    await expect(page.getByText(task, { exact: true })).toBeVisible();
  }
  const partnerContext = await browser.newContext();
  const partner = await partnerContext.newPage();
  await partner.goto("http://localhost:3100");
  await expect(
    partner.getByRole("checkbox", { name: "Mark Pick up groceries as done" }),
  ).toBeDisabled();
  await expect(partner.getByRole("textbox", { name: "New task" })).toHaveCount(
    0,
  );
  await partner
    .getByRole("button", { name: "Request access", exact: true })
    .click();
  await partner.getByLabel("Your name", { exact: true }).fill("Jamie");
  await partner.getByLabel("Username", { exact: true }).fill("jamie");
  await partner
    .getByLabel("Password", { exact: true })
    .fill("jamie-test-password");
  await partner
    .getByRole("button", { name: "Request editing access", exact: true })
    .click();
  await expect(
    partner.getByText("Your editing request is waiting for approval."),
  ).toBeVisible();
  await page.getByRole("button", { name: /Manage access/ }).click();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Remove access", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(partner.getByRole("textbox", { name: "New task" })).toBeVisible({
    timeout: 12000,
  });
  await partner
    .getByRole("checkbox", { name: "Mark Pick up groceries as done" })
    .check();
  await expect(
    page.getByRole("checkbox", { name: "Mark Pick up groceries as not done" }),
  ).toBeChecked({ timeout: 12000 });
  await partner
    .getByRole("textbox", { name: "New task" })
    .fill("Choose a movie for tonight");
  await partner.getByRole("button", { name: "Add task", exact: true }).click();
  await expect(
    page.getByText("Choose a movie for tonight", { exact: true }),
  ).toBeVisible({ timeout: 12000 });
  await page
    .getByRole("button", { name: "Edit Water the plants", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Edit task", exact: true })
    .fill("Water the balcony plants");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByText("Water the balcony plants", { exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Sangeet", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Alex & Jamie");
  await page
    .getByRole("textbox", { name: "Song name", exact: true })
    .fill("Kala Chashma");
  await page
    .getByRole("textbox", { name: "Spotify song link (optional)", exact: true })
    .fill("https://open.spotify.com/track/6rqhFgbbKwnb9MLmUQDhG6");
  await page.getByRole("tab", { name: "To-do list", exact: true }).click();
  await expect(
    page.getByText("Water the balcony plants", { exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Sangeet", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Song name", exact: true }),
  ).toHaveValue("Kala Chashma");
  await page.getByRole("button", { name: "Add person", exact: true }).click();
  await expect(page.getByText("Kala Chashma", { exact: true })).toBeVisible();
  await partner.getByRole("tab", { name: "Sangeet", exact: true }).click();
  await expect(partner.getByText("Kala Chashma", { exact: true })).toBeVisible({
    timeout: 12000,
  });
  await partner
    .getByRole("button", { name: "Edit Alex & Jamie", exact: true })
    .click();
  await partner
    .locator(".sangeet-edit")
    .getByRole("textbox", { name: "Song name", exact: true })
    .fill("London Thumakda");
  await expect(
    partner.locator(".sangeet-edit").getByRole("textbox", {
      name: "Spotify song link (optional)",
      exact: true,
    }),
  ).toHaveValue("https://open.spotify.com/track/6rqhFgbbKwnb9MLmUQDhG6");
  await partner
    .locator(".sangeet-edit")
    .getByRole("textbox", { name: "Spotify song link (optional)", exact: true })
    .fill("https://open.spotify.com/track/6rqhFgbbKwnb9MLmUQDhG6?si=shared");
  await partner.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("London Thumakda", { exact: true })).toBeVisible({
    timeout: 12000,
  });

  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Family group");
  await page
    .getByRole("textbox", { name: "Song name", exact: true })
    .fill("Family song");
  await page.getByRole("button", { name: "Add person", exact: true }).click();
  await expect(page.getByText("Family song", { exact: true })).toBeVisible();
  const handle = page.getByRole("button", {
    name: "Drag Family group to reorder",
    exact: true,
  });
  await handle.scrollIntoViewIfNeeded();
  const start = await handle.boundingBox();
  const target = await page
    .getByRole("button", { name: "Drag Alex & Jamie to reorder", exact: true })
    .boundingBox();
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    target.x + target.width / 2,
    target.y + target.height / 2,
    { steps: 12 },
  );
  await page.mouse.up();
  await expect(page.locator(".sangeet-row").first()).toContainText(
    "Family group",
  );
  await expect(partner.locator(".sangeet-row").first()).toContainText(
    "Family group",
    { timeout: 12000 },
  );
  const search = page.getByRole("searchbox", {
    name: "Search by person or group",
  });
  await search.fill("aLeX");
  await expect(page.locator(".sangeet-row")).toHaveCount(1);
  await expect(page.locator(".sangeet-row")).toContainText("Alex & Jamie");
  await search.fill("Nobody matches");
  await expect(page.getByText("No matching people.")).toBeVisible();
  await search.fill("");
  await expect(page.locator(".sangeet-row")).toHaveCount(2);

  // Keyboard reordering and cancellation use the same drag handle.
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".performance-dragging")).toHaveCount(1);
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.locator(".sangeet-row").first()).toContainText(
    "Family group",
  );
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".performance-dragging")).toHaveCount(1);
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page.keyboard.press("ArrowDown");
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page.keyboard.press("Space");
  await expect(page.locator(".sangeet-row").last()).toContainText(
    "Family group",
  );
  await expect(handle).toBeEnabled();
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".performance-dragging")).toHaveCount(1);
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page.keyboard.press("ArrowUp");
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page.keyboard.press("Space");
  await expect(page.locator(".sangeet-row").first()).toContainText(
    "Family group",
  );
  await expect(handle).toBeEnabled();

  const sampleAudio = Buffer.alloc(44 + 8000 * 2 * 3);
  sampleAudio.write("RIFF");
  sampleAudio.writeUInt32LE(sampleAudio.length - 8, 4);
  sampleAudio.write("WAVE", 8);
  sampleAudio.write("fmt ", 12);
  sampleAudio.writeUInt32LE(16, 16);
  sampleAudio.writeUInt16LE(1, 20);
  sampleAudio.writeUInt16LE(1, 22);
  sampleAudio.writeUInt32LE(8000, 24);
  sampleAudio.writeUInt32LE(16000, 28);
  sampleAudio.writeUInt16LE(2, 32);
  sampleAudio.writeUInt16LE(16, 34);
  sampleAudio.write("data", 36);
  sampleAudio.writeUInt32LE(sampleAudio.length - 44, 40);
  await page
    .getByLabel("Upload audio for Alex & Jamie", { exact: true })
    .setInputFiles({
      name: "dance.wav",
      mimeType: "audio/wav",
      buffer: sampleAudio,
    });
  const audio = page.locator('audio[aria-label="Audio for Alex & Jamie"]');
  await expect(audio).toBeVisible();
  await audio.evaluate((element) => element.play());
  await expect
    .poll(() => audio.evaluate((element) => element.paused))
    .toBe(false);
  await audio.evaluate((element) => element.pause());
  await expect
    .poll(() => audio.evaluate((element) => element.paused))
    .toBe(true);
  await audio.evaluate((element) => element.play());
  await page.getByRole("tab", { name: "To-do list", exact: true }).click();
  await expect
    .poll(() => audio.evaluate((element) => element.paused))
    .toBe(true);
  await page.getByRole("tab", { name: "Sangeet", exact: true }).click();
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    storageState: await page.context().storageState(),
  });
  const mobile = await mobileContext.newPage();
  await mobile.goto("http://localhost:3100");
  await mobile.getByRole("tab", { name: "Sangeet", exact: true }).click();
  const touch = await mobileContext.newCDPSession(mobile);
  for (const last of [true, false]) {
    const grip = mobile.getByRole("button", {
      name: "Drag Family group to reorder",
      exact: true,
    });
    await expect(grip).toBeEnabled();
    await grip.scrollIntoViewIfNeeded();
    const from = await grip.boundingBox();
    const to = await mobile
      .getByRole("button", {
        name: "Drag Alex & Jamie to reorder",
        exact: true,
      })
      .boundingBox();
    const x = from.x + from.width / 2,
      y = from.y + from.height / 2;
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    for (let step = 1; step <= 12; step++) {
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y + ((to.y + to.height / 2 - y) * step) / 12 }],
      });
    }
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(
      last
        ? mobile.locator(".sangeet-row").last()
        : mobile.locator(".sangeet-row").first(),
    ).toContainText("Family group");
    await expect(grip).toBeEnabled();
  }
  await mobileContext.close();
  await page.getByRole("tab", { name: "Reels to make", exact: true }).click();
  for (const [name, tag] of [
    ["Couple entrance", "Couple"],
    ["Family reel", "Family"],
  ]) {
    await page
      .getByRole("textbox", { name: "Reel name", exact: true })
      .fill(name);
    await page
      .getByRole("textbox", { name: "Link URL", exact: true })
      .fill("https://example.com/reel");
    await page
      .getByRole("textbox", { name: "Tag (optional)", exact: true })
      .fill(tag);
    await page.getByRole("button", { name: "Save reel", exact: true }).click();
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  }
  const tags = page.getByRole("group", {
    name: "Filter reels by tag",
    exact: true,
  });
  await tags.getByRole("button", { name: "Couple", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Couple entrance", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Family reel", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Edit Couple entrance", exact: true })
    .click();
  await page
    .locator(".entry-edit")
    .getByRole("textbox", { name: "Tag (optional)", exact: true })
    .fill("Bride");
  await page
    .locator(".entry-edit")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await expect(
    tags.getByRole("button", { name: "Bride", exact: true }),
  ).toBeVisible();
  await expect(
    tags.getByRole("button", { name: "Couple", exact: true }),
  ).toHaveCount(0);
  await tags.getByRole("button", { name: "All tags", exact: true }).click();
  // New sections: categorized songs and links, and an editor-only guest list.
  await expect(page.getByRole("tab").nth(2)).toHaveText("Links");
  await page.getByRole("tab", { name: "Song list", exact: true }).click();
  for (const category of ["Hindi", "Marathi", "Bhojpuri"]) {
    await page
      .getByRole("textbox", { name: "Song name", exact: true })
      .fill(`${category} favourite`);
    await page
      .getByRole("combobox", { name: "Category", exact: true })
      .selectOption(category);
    await page.getByRole("button", { name: "Add song", exact: true }).click();
    await expect(
      page.getByText(`${category} favourite`, { exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "Marathi", exact: true }).click();
  await expect(
    page.getByText("Marathi favourite", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Hindi favourite", { exact: true }),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "Bhojpuri", exact: true }).click();
  await expect(
    page.getByText("Bhojpuri favourite", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Hindi", exact: true }).click();
  await expect(
    page.getByText("Hindi favourite", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "All songs", exact: true }).click();
  await page.getByRole("tab", { name: "Links", exact: true }).click();
  await page
    .getByLabel("Link name", { exact: true })
    .fill("Haldi outfit ideas");
  await page
    .getByRole("textbox", { name: "Link URL", exact: true })
    .fill("https://example.com/outfits");
  await page
    .getByRole("combobox", { name: "Category", exact: true })
    .selectOption("Haldi");
  await page.getByRole("button", { name: "Save link", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Haldi outfit ideas" }),
  ).toHaveAttribute("href", "https://example.com/outfits");
  await page.getByRole("button", { name: "Wedding", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Haldi outfit ideas" }),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "Haldi", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Haldi outfit ideas" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Guest list", exact: true }).click();
  await page
    .getByLabel("Guest name", { exact: true })
    .fill("Private wedding guest");
  await page.getByRole("button", { name: "Add guest", exact: true }).click();
  await expect(
    page.getByText("Private wedding guest", { exact: true }),
  ).toBeVisible();
  await partner.getByRole("tab", { name: "Guest list", exact: true }).click();
  await expect(
    partner.getByText("Private wedding guest", { exact: true }),
  ).toBeVisible({ timeout: 12000 });
  await page
    .getByRole("button", { name: "Edit Private wedding guest", exact: true })
    .click();
  await page
    .locator(".entry-edit")
    .getByLabel("Guest name", { exact: true })
    .fill("Private wedding guest updated");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    partner.getByText("Private wedding guest updated", { exact: true }),
  ).toBeVisible({ timeout: 12000 });
  await page
    .getByRole("textbox", { name: "Guest name", exact: true })
    .fill("Aasish");
  await page
    .getByRole("button", { name: "Add accompanying guest", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Add accompanying guest", exact: true })
    .click();
  await page.getByRole("button", { name: "Add guest", exact: true }).click();
  await expect(page.getByText("Aasish + 2", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Our guests 4 people", exact: true }),
  ).toBeVisible();
  await expect(
    partner.getByRole("heading", { name: "Our guests 4 people", exact: true }),
  ).toBeVisible({ timeout: 12000 });
  await page.getByRole("button", { name: "Edit Aasish", exact: true }).click();
  await page
    .locator(".entry-edit")
    .getByRole("button", { name: "Add accompanying guest", exact: true })
    .click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Aasish + 3", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Our guests 5 people", exact: true }),
  ).toBeVisible();
  await mkdir("test-results/screenshots", { recursive: true });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const tab of ["Links", "Song list", "Reels to make", "Guest list"]) {
      await page.getByRole("tab", { name: tab, exact: true }).click();
      await page.screenshot({
        path: `test-results/screenshots/new-${tab.replaceAll(" ", "-")}-${width}.png`,
        fullPage: true,
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  }
  await page.getByRole("tab", { name: "Sangeet", exact: true }).click();
  await page.getByRole("tab", { name: "Guest list", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete Aasish", exact: true })
    .click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Our guests 1 person", exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Sangeet", exact: true }).click();
  const publicContext = await browser.newContext();
  const publicPage = await publicContext.newPage();
  await publicPage.goto("http://localhost:3100");
  await publicPage.getByRole("tab", { name: "Sangeet", exact: true }).click();
  await expect(
    publicPage.getByText("London Thumakda", { exact: true }),
  ).toBeVisible();
  await expect(
    publicPage.getByRole("button", { name: "Add person", exact: true }),
  ).toHaveCount(0);
  await expect(
    publicPage.getByRole("button", { name: "Edit Alex & Jamie", exact: true }),
  ).toHaveCount(0);
  await expect(
    publicPage.getByRole("tab", { name: "Guest list", exact: true }),
  ).toHaveCount(0);
  expect(
    (await publicPage.request.get("http://localhost:3100/api/guests")).status(),
  ).toBe(403);
  const publicAudio = publicPage.locator(
    'audio[aria-label="Audio for Alex & Jamie"]',
  );
  await expect(publicAudio).toBeVisible();
  await publicAudio.evaluate((element) => element.play());
  await expect
    .poll(() => publicAudio.evaluate((element) => element.paused))
    .toBe(false);
  await publicAudio.evaluate((element) => element.pause());
  await expect(
    publicPage.getByRole("button", { name: "Replace audio", exact: true }),
  ).toHaveCount(0);
  const spotifyLink = publicPage.getByRole("link", {
    name: "Open London Thumakda in Spotify",
    exact: true,
  });
  await expect(spotifyLink).toHaveAttribute(
    "href",
    "https://open.spotify.com/track/6rqhFgbbKwnb9MLmUQDhG6?si=shared",
  );
  await expect(spotifyLink).toHaveAttribute("target", "_blank");
  await publicPage.route("https://open.spotify.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "Spotify destination" }),
  );
  const popupPromise = publicPage.waitForEvent("popup");
  await spotifyLink.click();
  const spotifyPage = await popupPromise;
  await expect(spotifyPage).toHaveURL(
    "https://open.spotify.com/track/6rqhFgbbKwnb9MLmUQDhG6?si=shared",
  );
  await spotifyPage.close();
  const publicData = await (
    await publicPage.request.get("http://localhost:3100/api/list")
  ).json();
  expect(publicData).not.toHaveProperty("guests");
  expect(JSON.stringify(publicData)).not.toContain("Private wedding guest");
  await publicPage.getByRole("tab", { name: "Song list", exact: true }).click();
  await expect(
    publicPage.getByText("Marathi favourite", { exact: true }),
  ).toBeVisible();
  await expect(
    publicPage.getByRole("button", { name: "Add song", exact: true }),
  ).toHaveCount(0);
  await publicPage.getByRole("tab", { name: "Links", exact: true }).click();
  await expect(
    publicPage.getByRole("link", { name: "Haldi outfit ideas" }),
  ).toBeVisible();
  await expect(
    publicPage.getByRole("button", { name: "Save link", exact: true }),
  ).toHaveCount(0);
  await publicPage
    .getByRole("tab", { name: "Reels to make", exact: true })
    .click();
  await expect(
    publicPage.getByRole("link", { name: "Couple entrance", exact: true }),
  ).toBeVisible();
  await expect(
    publicPage.getByRole("button", { name: "Save reel", exact: true }),
  ).toHaveCount(0);
  await publicPage
    .getByRole("group", { name: "Filter reels by tag", exact: true })
    .getByRole("button", { name: "Family", exact: true })
    .click();
  await expect(
    publicPage.getByRole("link", { name: "Family reel", exact: true }),
  ).toBeVisible();
  await expect(
    publicPage.getByRole("link", { name: "Couple entrance", exact: true }),
  ).toHaveCount(0);
  await publicContext.close();
  await mkdir("test-results/screenshots", { recursive: true });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.screenshot({
      path: `test-results/screenshots/sangeet-${width}.png`,
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.getByRole("tab", { name: "Sangeet", exact: true }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(
    page.getByRole("tab", { name: "To-do list", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(
    page.getByRole("tab", { name: "Guest list", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Sangeet", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete Alex & Jamie", exact: true })
    .click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page.getByText("London Thumakda", { exact: true })).toHaveCount(
    0,
  );
  await page.getByRole("tab", { name: "To-do list", exact: true }).click();
  await partner.getByRole("tab", { name: "To-do list", exact: true }).click();
  await mkdir("test-results/screenshots", { recursive: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "test-results/screenshots/simple-todos-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/screenshots/simple-todos-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", {
      name: "Delete Water the balcony plants",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(
    page.getByText("Water the balcony plants", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /Manage access/ }).click();
  await partner.getByRole("tab", { name: "Guest list", exact: true }).click();
  await page
    .getByRole("button", { name: "Remove access", exact: true })
    .click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(partner.getByRole("textbox", { name: "New task" })).toHaveCount(
    0,
    { timeout: 12000 },
  );
  await expect(
    partner.getByRole("checkbox", {
      name: "Mark Choose a movie for tonight as done",
    }),
  ).toBeDisabled();
  await expect(
    partner.getByRole("tab", { name: "Guest list", exact: true }),
  ).toHaveCount(0);
  await expect(
    partner.getByText("Private wedding guest updated", { exact: true }),
  ).toHaveCount(0);
  expect(
    (await partner.request.get("http://localhost:3100/api/guests")).status(),
  ).toBe(403);
  for (const width of [375, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await partner.getByRole("tab", { name: "Sangeet", exact: true }).click();
  await expect(
    partner.getByRole("button", { name: "Add person", exact: true }),
  ).toHaveCount(0);
  // Owner recovery works while signed out, without knowing the old password.
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page
    .getByRole("button", { name: "Forgot password?", exact: true })
    .click();
  await page.getByLabel("Setup token", { exact: true }).fill("incorrect-token");
  await page
    .getByLabel("New password", { exact: true })
    .fill("recovered-owner-password");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("different-password");
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
    "The passwords do not match.",
  );
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("recovered-owner-password");
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
    "The setup token is incorrect.",
  );
  await page.getByLabel("Setup token", { exact: true }).fill(key);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/screenshots/owner-recovery.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: /Manage access/ }).click();
  await page.getByRole("button", { name: "Deny", exact: true }).click();
  await expect(page.getByText(/@jamie · Access denied/)).toBeVisible();
  await expect(
    partner.getByText(
      "Your editing request was denied. You can still view everything.",
    ),
  ).toBeVisible({ timeout: 12000 });
  await page.screenshot({
    path: "test-results/screenshots/manage-access.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Reset password for Jamie", exact: true })
    .click();
  await page
    .getByLabel("New password", { exact: true })
    .fill("reset-partner-password");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("reset-partner-password");
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("status")).toContainText(
    "Password reset for Jamie.",
  );
  await expect(
    partner.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible({ timeout: 12000 });
  await partner.getByRole("button", { name: "Sign in", exact: true }).click();
  await partner.getByLabel("Username", { exact: true }).fill("jamie");
  await partner
    .getByLabel("Password", { exact: true })
    .fill("reset-partner-password");
  await partner
    .getByRole("dialog")
    .getByRole("button", { name: "Sign in", exact: true })
    .click();
  await expect(partner.getByRole("dialog")).not.toBeVisible();
  await expect(
    partner.getByText(
      "Your editing request was denied. You can still view everything.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(
    partner.getByRole("button", { name: "Add person", exact: true }),
  ).toBeVisible({ timeout: 12000 });
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await partnerContext.close();
  expect(errors).toEqual([]);
});
