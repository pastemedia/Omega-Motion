const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1360, height: 820 } });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    await p.goto(process.env.EDITOR_URL);
    await p.click(".welcome button");
    const stats = await p.evaluate(() => {
      project = fresh();
      const join = { style: "Dissolve", duration: 0.6, ease: "Smooth" };
      const scene = (i, track = 0) => ({
        ...baseClip("scene", i, track, 1),
        scene: i % 3,
        join: i ? join : undefined,
      });
      project.clips = [
        scene(2),
        scene(0),
        scene(1),
        scene(0, 1),
        scene(1, 1),
        { ...scene(0, 2), len: 3, opacity: 30 },
      ];
      const check = renderIndex();
      size(270);
      for (const time of [
        0, 0.69, 0.7, 0.95, 1, 1.29, 1.3, 1.7, 2, 2.2, 2.99, 3, 0.8,
      ]) {
        t = time;
        draw();
        const reference = canvas.toDataURL();
        const { plan, layers } = check.at(time);
        draw(plan, layers);
        if (canvas.toDataURL() !== reference)
          throw Error("Pixel mismatch at " + time);
      }
      project.clips = Array.from({ length: 5000 }, (_, i) => scene(i));
      project.clips.push(
        { ...scene(0, 1), len: 5000 },
        { ...scene(0, 1), at: 1000, len: 3000 },
      );
      const before = performance.now(),
        index = renderIndex(),
        build = performance.now() - before;
      const pairs = cutPairs().filter((pair) => pair.b.join);
      const queries = Array.from(
        { length: 600 },
        (_, i) => ((i * 197) % 5000) + (i % 10) / 10,
      );
      const start = performance.now();
      const expected = queries.map((time) => {
        const plan = cutPlan(time, pairs);
        return project.clips
          .filter((c) => plan.get(c) || (c.at <= time && time < c.at + c.len))
          .sort((a, b) => a.track - b.track);
      });
      const baseline = performance.now() - start;
      const next = performance.now();
      const actual = queries.map((time) => index.at(time).layers);
      const indexed = performance.now() - next;
      if (
        actual.some(
          (layers, i) =>
            layers.length !== expected[i].length ||
            layers.some((c, j) => c !== expected[i][j]),
        )
      )
        throw Error("Layer mismatch");
      project = fresh();
      t = 0;
      selected = null;
      refresh();
      return { build, baseline, indexed };
    });
    console.log("5,002 clips, 600 layer queries (ms)", stats);
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    const result = await p.evaluate(() => {
      const base = current();
      project.clips = Array.from({ length: 16 }, (_, i) => ({
        ...base,
        id: uid(),
        at: i,
        len: 1,
        join: i
          ? { style: "Dissolve", duration: 0.4, ease: "Linear" }
          : undefined,
      }));
      refresh();
      const first = players.get(project.clips[0].id);
      for (let i = 0; i < 16; i++) seek(i + 0.5);
      const normal = players.size;
      const detached = !first.el.hasAttribute("src") && !first.el.onseeked;
      localStorage.previewHeight = "270";
      seek(1);
      const low = players.size;
      const both = project.clips.slice(0, 2).every((c) => players.has(c.id));
      seek(0);
      play();
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
      const stopped =
        !playing &&
        !playbackIndex &&
        [...players.values()].every((p) => p.el.paused);
      play();
      const resumed = !!playbackIndex && playing;
      pause();
      return { normal, low, detached, both, stopped, resumed };
    });
    assert.deepEqual(result, {
      normal: 8,
      low: 4,
      detached: true,
      both: true,
      stopped: true,
      resumed: true,
    });
    const download = p.waitForEvent("download", { timeout: 60000 });
    const peak = await p.evaluate(async () => {
      project.clips.forEach((c, i) => {
        c.at = i / 8;
        c.len = 1 / 8;
      });
      const audio = {
        ...project.clips[0],
        id: uid(),
        kind: "audio",
        track: 1,
        len: 2,
      };
      project.clips.push(audio);
      refresh();
      let maximum = 0;
      const mp4 = await offlineExport(270, 24, 2000000, () => {
        maximum = Math.max(maximum, players.size);
      });
      if (!mp4?.size) throw Error("Missing offline export");
      window.download(mp4, "cuts47.mp4");
      return maximum;
    });
    assert(peak > 0 && peak <= 4);
    await (await download).saveAs("/tmp/cuts47.mp4");
    const probe = require("node:child_process").execFileSync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type,nb_frames,duration",
      "-of",
      "json",
      "/tmp/cuts47.mp4",
    ]);
    const streams = JSON.parse(probe).streams;
    assert.equal(
      Number(streams.find((s) => s.codec_type === "video").nb_frames),
      48,
    );
    assert(
      Math.abs(
        Number(streams.find((s) => s.codec_type === "audio").duration) - 2,
      ) < 0.05,
    );
    console.log("16 cuts, 48 frames, sampled peak players", peak);
    const retries = await p.evaluate(async () => {
      localStorage.previewHeight = "540";
      project.clips = project.clips.slice(0, 10);
      for (const clip of project.clips) {
        clip.at = 0;
        clip.len = 2;
        delete clip.join;
      }
      refresh();
      if (project.clips.some((c) => !players.has(c.id)))
        throw Error("Active source evicted");
      let requests = 0;
      const el = players.get(project.clips[0].id).el;
      el.play = () => {
        requests++;
        return Promise.reject(new DOMException("Blocked", "NotAllowedError"));
      };
      play();
      draw();
      await Promise.resolve();
      await Promise.resolve();
      draw();
      pause();
      return requests;
    });
    assert.equal(retries, 1);
    assert.deepEqual(errors, []);
    console.log(
      "Transition pixels, decoder limits, hidden preview pause and resume passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
