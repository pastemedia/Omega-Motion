const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
  });
  try {
    const page = await browser.newPage();
    await page.goto(process.env.EDITOR_URL);
    await page.waitForSelector(".clip");
    await page.click(".welcome button");
    await page.evaluate(() => importFiles([soundAsset("Drift")]));
    const pack = page.waitForEvent("download");
    await page.click("#bundle");
    await (await pack).saveAs("dist/Into-the-wild.omotion");
    const output = page.waitForEvent("download", { timeout: 120000 });
    await page.evaluate(() => record(540, 30, "compat", 2200000));
    await (await output).saveAs("dist/Into-the-wild.mp4");
  } finally {
    await browser.close();
  }
})();
