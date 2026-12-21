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
      project.name = "Omega Motion 4.8";
      const span = 3.5;
      for (let i = 0; i < 5; i++) {
        const at = i * span;
        const clip = {
          ...baseClip("scene", at, 0, i === 4 ? 2 : span),
          scene: i % 3,
        };
        if (i)
          clip.join = {
            style: cutStyles.Lens[i - 1],
            duration: 1.1,
            ease: "Smooth",
          };
        if (i < 4) {
          clip.motionStyle = {
            style: filmStyles[i],
            seconds: span,
            strength: 84,
            tint: "#ff8d52",
          };
          project.clips.push(
            {
              ...baseClip("text", at + 0.4, 2, 2.65),
              text: [
                "Rise with the sun",
                "Into the blue",
                "Chase the light",
                "After the glow",
              ][i],
              motionStyle: {
                style: kineticStyles[i],
                seconds: 1.35,
                strength: 92,
                tint: "#ffe7a9",
              },
              y: 15,
              font: 11,
              fade: 0.18,
            },
            {
              ...baseClip("text", at + 0.4, 2, 2.65),
              text:
                "0" +
                (i + 1) +
                "    /    " +
                filmStyles[i] +
                "    +    " +
                kineticStyles[i],
              font: 4.4,
              y: 32,
              fade: 0.24,
            },
            {
              ...baseClip("text", at + span - 0.56, 2, 1.12),
              text: cutStyles.Lens[i].toUpperCase(),
              font: 4,
              y: -34,
              fade: 0.18,
            },
          );
        } else
          project.clips.push({
            ...baseClip("text", at + 0.5, 2, 1.5),
            text: "Omega Motion  4.8",
            font: 10,
            y: 18,
            fade: 0.24,
          });
        project.clips.push(clip);
      }
      refresh();
      await offlineExport(540, 24, 2600000);
    });
    await (await result).saveAs("dist/Creative48.mp4");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
