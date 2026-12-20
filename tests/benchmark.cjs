const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage();
    await p.goto(process.env.EDITOR_URL);
    await p.click("#learn");
    for (let i = 0; i < 4; i++) await p.click("#nextStep");
    const results = await p.evaluate(() => {
      accessPanel();
      document.querySelector("#accessOptions button").click();
      if (!document.documentElement.classList.contains("contrast"))
        throw Error("Contrast toggle");
      document.querySelector("#modal").close();
      const rows = [];
      for (const res of [270, 540, 1080]) {
        size(res);
        const times = [];
        for (let i = -5; i < 30; i++) {
          t = 1 + i / 30;
          const start = performance.now();
          draw();
          ctx.getImageData(0, 0, 1, 1); // force readback
          if (i >= 0) times.push(performance.now() - start);
        }
        times.sort((a, b) => a - b);
        rows.push([res, times[15].toFixed(2), times[28].toFixed(2)]);
      }
      return rows;
    });
    for (const line of results) console.log("| " + line.join(" | ") + " |");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
