// SPDX-License-Identifier: GPL-3.0-or-later
const version = "v3.9.0-preview.1",
  releasePage = "https://github.com/pastemedia/Omega-Motion/releases";
async function checkRelease(manual) {
  try {
    const r = await fetch(
      "https://api.github.com/repos/pastemedia/Omega-Motion/releases?per_page=10",
      { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" },
    );
    if (!r.ok) throw Error("No connection");
    const list = await r.json();
    const parse = (v) => /^v(\d+)\.(\d+)\.(\d+)(?:-preview\.(\d+))?$/.exec(v);
    function newer(a, b) {
      const x = parse(a),
        y = parse(b);
      if (!x || !y) return false;
      for (let i = 1; i <= 4; i++) {
        const first = +(x[i] ?? Infinity),
          second = +(y[i] ?? Infinity);
        if (first !== second) return first > second;
      }
      return false;
    }
    const next = list
      .filter((x) => !x.draft && newer(x.tag_name, version))
      .sort((a, b) => (newer(a.tag_name, b.tag_name) ? -1 : 1))[0];
    if (next) {
      if (manual) $("#status").textContent = "Available · " + next.tag_name;
      else
        toast(
          "Update available · " +
            next.tag_name +
            " · open Projects for details",
        );
    } else if (manual) $("#status").textContent = "No newer preview found";
  } catch {
    if (manual && $("#status"))
      $("#status").textContent =
        "Could not check GitHub. Your local editor remains available.";
  }
}
function about() {
  const android = !!window.NativeSave;
  modal(
    "Omega Motion " + version,
    '<p>Free and open source · GPL-3.0-or-later</p><p>Pack your projects before changing versions. Install updates only from the project releases page.</p><button id="visit">Open GitHub releases</button>' +
      (android
        ? "<p>Updates open in your system browser. Network permission supports optional direct device pairing.</p>"
        : '<label><input id="auto" type="checkbox">Check GitHub daily at startup</label><button id="check">Check for updates</button><p id="status"></p>') +
      '<hr><button id="starter">Install Coast effects</button><p>Includes Sea glass and Postcard. Use Tools → Extensions after installation.</p>',
  );
  $("#visit").onclick = () =>
    android
      ? NativeSave.releases()
      : window.open(releasePage, "_blank", "noopener,noreferrer");
  $("#starter").onclick = async () => {
    pluginImport(await (await fetch("coast.json")).json());
    $("#modal").close();
  };
  if (android) return;
  $("#auto").checked = localStorage.auto === "yes";
  $("#auto").onchange = (e) => {
    localStorage.auto = e.target.checked ? "yes" : "no";
  };
  $("#check").onclick = () => checkRelease(true);
}
if (
  !window.NativeSave &&
  localStorage.auto === "yes" &&
  Date.now() - Number(localStorage.checked || 0) > 86400000
) {
  localStorage.checked = Date.now();
  checkRelease(false);
}
