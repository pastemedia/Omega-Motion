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
      project.name = "Omega Motion 4.9";
      const styles = ["Focus", "Flip", "Trail"];
      for (let i = 0; i < 3; i++) {
        const at = i * 3,
          style = styles[i];
        project.clips.push(
          { ...baseClip("scene", at, 0, 3), scene: i },
          {
            ...baseClip("text", at, 2, 3),
            text: "0" + (i + 1) + "   /   " + style.toUpperCase(),
            font: 5,
            y: -28,
            fade: 0.2,
          },
          {
            ...baseClip("text", at, 2, 3),
            text: [
              "Find the words that matter",
              "Bring each line to life",
              "Leave a trail of colour",
            ][i],
            caption: true,
            wordTimes: [0, 0.43, 0.89, 1.47, 2.13],
            font: 7,
            y: 26,
            subtitle: { ...captionPresets[style] },
          },
        );
      }
      refresh();
      await offlineExport(540, 24, 2000000);
    });
    await (await result).saveAs("dist/Captions49.mp4");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
