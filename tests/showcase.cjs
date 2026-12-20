// Export a demonstration using the same frame renderer as the editor.
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage();
    await p.goto(process.env.EDITOR_URL);
    await p.click(".welcome button");
    const result = p.waitForEvent("download", { timeout: 180000 });
    await p.evaluate(async () => {
      project = fresh();
      project.name = "Motion packs";
      Object.keys(designPacks).forEach((name, i) => {
        const at = i * 7;
        project.clips.push(
          { ...baseClip("scene", at + 2.5, 0, 1.75), scene: i % 3 },
          { ...baseClip("scene", at + 4.25, 0, 0.75), scene: (i + 1) % 3 },
          { ...packClip(name, "Intro", at), len: 2.5 },
          { ...packClip(name, "Lower third", at + 2.5), len: 1.6 },
          { ...packClip(name, "Transition", at + 3.85), len: 0.8 },
          { ...packClip(name, "Chapter", at + 5), len: 2 },
        );
      });
      refresh();
      await offlineExport(540, 24, 2000000);
    });
    await (await result).saveAs("dist/Motion-Packs.mp4");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
