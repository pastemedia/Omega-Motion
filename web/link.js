// SPDX-License-Identifier: GPL-3.0-or-later
let peer,
  pipe,
  inbox,
  shareEdits = false,
  allowRemote = false,
  sharing = false,
  linkTimer,
  shareId;
const transferLimit = 64 * 1024 ** 2;
function linkStatus(s) {
  if ($("#linkState")) $("#linkState").textContent = s;
  else toast(s);
}
function disconnect() {
  shareEdits = allowRemote = false;
  clearTimeout(linkTimer);
  pipe?.close();
  peer?.close();
  pipe = peer = null;
}
function channel(ch) {
  pipe = ch;
  ch.binaryType = "arraybuffer";
  let chunks = [],
    size = 0;
  ch.onopen = () => {
    if ($("#linkState")) linkPanel();
    else toast("Device paired");
  };
  ch.onclose = () => {
    if (pipe === ch) {
      shareEdits = allowRemote = false;
      linkStatus("Disconnected");
    }
  };
  ch.onmessage = async ({ data }) => {
    if (pipe !== ch) return;
    if (typeof data !== "string") {
      size += data.byteLength;
      if (size > transferLimit || !data.byteLength || chunks.length >= 4096) {
        disconnect();
        return;
      }
      chunks.push(data);
      return;
    }
    if (data === "done" && size) {
      inbox = new Blob(chunks);
      chunks = [];
      size = 0;
      if ($("#linkState")) linkPanel();
      linkStatus("Project received · Open copy to review");
      return;
    }
    if (!allowRemote || rendering || $("#modal").open) return;
    if (data === "play") play();
    if (data === "back" || data === "forward") {
      pause();
      seek(t + (data === "back" ? -5 : 5));
    }
  };
}
async function negotiate(code) {
  const remote = code
    ? JSON.parse(
        fflate
          .strFromU8(
            fflate.unzlibSync(
              Uint8Array.from(atob(code), (c) => c.charCodeAt(0)),
              { out: new Uint8Array(16384) },
            ),
          )
          .replace(/\0+$/, ""),
      )
    : null;
  if (remote?.type === "answer") {
    if (!peer) throw Error("Start pairing first");
    await peer.setRemoteDescription(remote);
    return "";
  }
  if (remote && remote.type !== "offer") throw Error("Invalid offer");
  disconnect();
  const pc = (peer = new RTCPeerConnection({ iceServers: [] }));
  pc.onconnectionstatechange = () => {
    if (pc === peer && pc.connectionState === "failed")
      linkStatus(
        "Pairing failed. Check that both devices can reach each other on the local network.",
      );
  };
  pc.ondatachannel = (e) => channel(e.channel);
  if (remote) await pc.setRemoteDescription(remote);
  else channel(pc.createDataChannel("motion"));
  await pc.setLocalDescription(
    remote ? await pc.createAnswer() : await pc.createOffer(),
  );
  for (let i = 0; i < 100 && pc.iceGatheringState !== "complete"; i++)
    await wait(50);
  return btoa(
    String.fromCharCode(
      ...fflate.zlibSync(fflate.strToU8(JSON.stringify(pc.localDescription))),
    ),
  );
}
async function sendEdit() {
  if (sharing) return;
  sharing = true;
  const ch = pipe;
  try {
    if (ch?.readyState !== "open") throw Error("Pair first");
    if (
      project.assets.reduce((sum, id) => sum + assets.get(id).file.size, 0) >
      transferLimit
    )
      throw Error("Use Pack for projects over 64 MB");
    const bytes = await packBytes();
    if (bytes.length > transferLimit)
      throw Error("Use Pack for projects over 64 MB");
    for (let i = 0; i < bytes.length; i += 16384) {
      while (ch.bufferedAmount > 524288 && ch.readyState === "open")
        await wait(20);
      ch.send(bytes.subarray(i, i + 16384));
    }
    ch.send("done");
    linkStatus("Copy sent");
  } catch (e) {
    shareEdits = false;
    linkStatus(e.message);
  } finally {
    sharing = false;
  }
}
function syncEdit() {
  if (!shareEdits) return;
  clearTimeout(linkTimer);
  if (project.id !== shareId) {
    shareEdits = false;
    return;
  }
  linkTimer = setTimeout(() => {
    if (shareEdits && project.id === shareId) sendEdit();
  }, 3000);
}
function linkPanel() {
  const ready = pipe?.readyState === "open";
  modal(
    "Device link",
    '<p id="linkState" role="status"></p><div id="linkBody"></div>',
  );
  const host = $("#linkBody");
  function action(text, fn) {
    const b = document.createElement("button");
    b.className = "wide";
    b.textContent = text;
    b.onclick = async () => {
      try {
        await fn();
      } catch (e) {
        linkStatus(e.message);
      }
    };
    host.append(b);
  }
  if (!ready) {
    host.innerHTML =
      '<p>Use trusted devices on the same network. Create an offer, paste it on the other device and return its answer here. Pairing codes include network information. Keep codes private.</p><textarea class="wide" id="signal" aria-label="Pairing code" placeholder="Paste code here"></textarea><div id="matrix"></div>';
    async function show(code) {
      if (code && !peer.localDescription.sdp.includes("candidate:"))
        return linkStatus(
          "No network route available. Try another network or use Pack.",
        );
      if (!code) return linkStatus("Connecting…");
      $("#signal").value = code;
      $("#signal").select();
      const qr = qrcode(0, "M");
      qr.addData(code);
      qr.make();
      const img = new Image();
      img.src = qr.createDataURL(4, 8);
      img.style.width = "100%";
      img.alt = "Pairing code";
      $("#matrix").replaceChildren(img);
    }
    action("Create offer", async () => show(await negotiate("")));
    action("Apply received code", async () => {
      const code = $("#signal").value.trim();
      if (!code || code.length > 4096) throw Error("Paste a pairing code");
      await show(await negotiate(code));
    });
  } else {
    linkStatus("Paired");
    action("Send project copy", sendEdit);
    action(
      shareEdits ? "Stop sending edits" : "Auto-send this project after edits",
      () => {
        shareEdits = !shareEdits;
        shareId = project.id;
        linkPanel();
      },
    );
    action(
      allowRemote
        ? "Disable remote controls"
        : "Allow remote controls while editing",
      () => {
        allowRemote = !allowRemote;
        linkPanel();
      },
    );
    for (const [label, cmd] of [
      ["Play or pause", "play"],
      ["−5 seconds", "back"],
      ["+5 seconds", "forward"],
    ])
      action(label, () => pipe.send(cmd));
  }
  if (inbox)
    action("Open received copy", async () => {
      const f = inbox;
      await unpack(f);
      if (inbox === f) inbox = null;
      $("#modal").close();
    });
  action("Disconnect", () => {
    disconnect();
    $("#modal").close();
  });
}
async function sharedLibrary() {
  const list = await request(store("projects").getAll());
  modal(
    "Project library",
    '<p>Reuse local media or save a named copy of your edit.</p><button id="revision" class="primary wide">Save version</button><div id="pool"></div>',
  );
  $("#revision").onclick = async () => {
    const p = structuredClone(project);
    p.id = uid();
    p.name += " · " + new Date().toLocaleString();
    p.modified = Date.now();
    await request(store("projects", true).put(p, p.id));
    $("#modal").close();
    toast("Version saved in Projects");
  };
  for (const id of new Set(list.flatMap((p) => p.assets))) {
    if (project.assets.includes(id)) continue;
    const file = await request(store("media").get(id));
    if (!file || !$("#pool")) continue;
    const b = document.createElement("button");
    b.className = "wide";
    b.textContent = file.name;
    b.onclick = async () => {
      b.disabled = true;
      await loadAsset(file, id);
      project.assets.push(id);
      library();
      save();
      b.remove();
    };
    $("#pool").append(b);
  }
}
