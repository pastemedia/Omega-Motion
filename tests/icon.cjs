(async () => {
  const b = await require("playwright").chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const p = await b.newPage();
  await p.setContent(
    "<style>body{margin:0}</style>" + require("fs").readFileSync("mark.svg"),
  );
  await p
    .locator("svg")
    .screenshot({ path: "web/mark.png", omitBackground: true });
  await b.close();
})();
