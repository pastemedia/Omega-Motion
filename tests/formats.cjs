const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const assert = require("assert");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
  });
  try {
    const p = await b.newPage();
    await p.goto(process.env.EDITOR_URL || "http://127.0.0.1:8778");
    await p.waitForSelector(".clip");
    await p.click(".welcome button");
    await p.evaluate(() => {
      localStorage.previewHeight = "270";
      project.clips = project.clips.slice(0, 1);
      project.clips[0].len = 0.1;
      project.clips[0].transition = "None";
      refresh();
    });
    for (const [height, ratio, width, expected] of [
      [540, "9:16", 540, 960],
      [1080, "16:9", 1920, 1080],
      [2160, "16:9", 3840, 2160],
    ]) {
      const result = await p.evaluate(
        async ({ height, ratio }) => {
          project.ratio = ratio;
          let saved;
          const old = download;
          download = (blob) => {
            saved = blob;
          };
          await offlineExport(height, 60, 8000000);
          download = old;
          return saved
            ? Array.from(new Uint8Array(await saved.arrayBuffer()))
            : document.querySelector("#toast").textContent;
        },
        { height, ratio },
      );
      assert.equal(
        await p.evaluate(() => Math.min(canvas.height, canvas.width)),
        270,
      );
      if (typeof result === "string") throw Error(result);
      const path = "/tmp/motion-format-" + height + ".mp4";
      require("fs").writeFileSync(path, Buffer.from(result));
      const stream = JSON.parse(
        execFileSync("ffprobe", [
          "-v",
          "error",
          "-show_streams",
          "-of",
          "json",
          path,
        ]),
      ).streams[0];
      console.log(
        stream.width,
        stream.height,
        stream.r_frame_rate,
        stream.nb_frames,
      );
      assert.equal(stream.width, width);
      assert.equal(stream.height, expected);
      assert.equal(stream.nb_frames, "6");
      assert.equal(stream.r_frame_rate, "60/1");
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
