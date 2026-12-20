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
      project.name = "Transitions";
      const styles = Object.values(cutStyles).flat();
      const span = 1.5;
      project.clips.push({ ...baseClip("scene", 0, 0, span), scene: 0 });
      styles.forEach((style, i) => {
        const at = (i + 1) * span;
        project.clips.push(
          {
            ...baseClip("scene", at, 0, span),
            scene: (i + 1) % 3,
            join: { style, ease: "Smooth", duration: 1.1 },
          },
          {
            ...baseClip("text", at - span / 2, 2, span),
            text: String(i + 1).padStart(2, "0") + "    " + style,
            font: 7,
            graphic: "Ribbon",
            y: 34,
            fade: 0.12,
          },
        );
      });
      refresh();
      await offlineExport(540, 24, 2000000);
    });
    await (await result).saveAs("dist/Transitions.mp4");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
