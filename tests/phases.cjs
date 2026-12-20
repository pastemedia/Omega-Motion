const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--allow-loopback-in-peer-connection",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  try {
    const p = await browser.newPage();
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    await p.goto(process.env.EDITOR_URL);
    await p.click(".welcome button");
    await p.evaluate(() => {
      groupAtHead();
      if (project.clips.filter((c) => c.group).length !== 2)
        throw Error("Group selection");
      groupAtHead();
      if (project.clips.some((c) => c.group)) throw Error("Unlink");
    });
    await p.evaluate(() => {
      project.clips = project.clips.slice(0, 1);
      project.clips[0].len = 0.2;
      refresh();
      enqueue([540, 30, 2000000]);
      enqueue([540, 30, 2000000]);
      project.name = "Changed";
    });
    await p.waitForFunction(() => !activeJob, null, { timeout: 90000 });
    console.log(await p.evaluate(() => jobs.map((j) => j.state)));
    assert(
      await p.evaluate(() =>
        jobs.every(
          (j) => j.output?.size > 100 && j.snapshot.name !== project.name,
        ),
      ),
    );
    await p.click("#close");
    assert(
      await p.evaluate(() => {
        collection();
        return (
          marks.length === 50 &&
          Object.values(collectionCounts).reduce((a, b) => a + b) === 1550 &&
          Object.keys(collectionCounts).every((k) =>
            ["Music", "Sounds"].includes(k)
              ? audioRecipe(k, 0).size > 44
              : new Set(
                  Array.from({ length: collectionCounts[k] }, (_, i) =>
                    JSON.stringify(recipe(k, i)),
                  ),
                ).size === collectionCounts[k],
          )
        );
      }),
    );
    await p.selectOption("#category", "Stickers");
    await p.click("#choices button");
    assert(await p.evaluate(() => current().text === marks[0]));
    await p.evaluate(() => {
      project.clips = [{ ...baseClip("scene", 0, 0, 5), scene: 0 }];
      captions([[1, 2, "sample line"]]);
      transcript();
    });
    await p.click("#lines button:last-child");
    assert(
      await p.evaluate(() => end() === 4 && project.clips[1].offset === 2),
    );
    await p.click("#close");
    await p.evaluate(() => {
      seek(0);
      adjustment();
      mixing();
    });
    await p
      .locator("#buses input")
      .first()
      .evaluate((el) => {
        el.value = 67;
        el.dispatchEvent(new Event("change"));
      });
    assert(
      await p.evaluate(() => trackGain(0) === 0.67 && current().adjustment),
    );
    await p.click("#close");
    await p.evaluate(() => {
      current().keyframes = [
        { time: 0, x: 0, y: 0, scale: 100, angle: 0, opacity: 100 },
      ];
      numericKeys();
    });
    await p.locator("#keyList input").first().fill("0.55");
    await p.keyboard.press("Tab");
    assert(await p.evaluate(() => current().keyframes[0].time === 0.55));
    await p.click("#close");
    assert.deepEqual(errors, []);
    const other = await browser.newPage();
    await other.goto(process.env.EDITOR_URL);
    await other.click(".welcome button");
    const offer = await p.evaluate(() => negotiate(""));
    console.log(
      "Offer created",
      await p.evaluate(() => peer.localDescription.sdp.includes("candidate:")),
    );
    const answer = await other.evaluate((code) => negotiate(code), offer);
    await p.evaluate((code) => negotiate(code), answer);
    if (
      await p.evaluate(() => peer.localDescription.sdp.includes("candidate:"))
    ) {
      await other.waitForFunction(() => pipe?.readyState === "open");
    } else {
      console.log(
        "No ICE candidates in test host. Relaying data channel messages via Playwright for protocol tests only.",
      );
      await p.exposeFunction("relay", (data) =>
        other.evaluate(
          (d) =>
            pipe.onmessage({
              data: typeof d === "string" ? d : Uint8Array.from(d).buffer,
            }),
          data,
        ),
      );
      await other.evaluate(() => {
        disconnect();
        channel({ close() {} });
      });
      await p.evaluate(() => {
        disconnect();
        let chain = Promise.resolve();
        channel({
          readyState: "open",
          close() {},
          send(data) {
            chain = chain.then(() =>
              relay(typeof data === "string" ? data : Array.from(data)),
            );
          },
        });
      });
    }
    await p.evaluate(() => sendEdit());
    await other.waitForFunction(() => inbox?.size > 0);
    await other.evaluate(async () => {
      await unpack(inbox);
      allowRemote = true;
    });
    assert.equal(await other.evaluate(() => project.name), "Changed");
    await p.evaluate(() => pipe.send("forward"));
    await other.waitForFunction(() => t === end());
    await other.close();
    await p.evaluate(() => disconnect());
    console.log("Project exchange and remote seek passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
