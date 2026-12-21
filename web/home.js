// SPDX-License-Identifier: GPL-3.0-or-later
function captureCover() {
  const image = document.createElement("canvas");
  image.width = 576;
  image.height = 324;
  const g = image.getContext("2d"),
    ratio = Math.max(image.width / canvas.width, image.height / canvas.height);
  g.drawImage(
    canvas,
    (image.width - canvas.width * ratio) / 2,
    (image.height - canvas.height * ratio) / 2,
    canvas.width * ratio,
    canvas.height * ratio,
  );
  return image.toDataURL("image/jpeg", 0.85);
}
function dashboard(list) {
  const modalBox = $("#modal");
  modalBox.classList.add("dashboard");
  $("#close").before($("#about"));
  const learn = document.createElement("button");
  learn.id = "learn";
  learn.textContent = "Guide";
  learn.onclick = () => guide();
  $("#about").before(learn);
  const latest = list
    .filter((p) => !p.id.startsWith("backup-"))
    .sort((a, b) => b.modified - a.modified)[0];
  const banner = document.createElement("section");
  banner.className = "welcome";
  const cover = new Image();
  cover.src = latest?.cover || art[0];
  cover.alt = "";
  banner.append(cover);
  const resume = document.createElement("button");
  resume.innerHTML =
    "<small>CONTINUE EDITING</small><strong>" +
    escapeHTML(latest?.name || "Into the wild") +
    "</strong><span>" +
    icon("play") +
    " Resume</span>";
  resume.onclick = () => {
    if (latest && latest.id !== project.id) activate(latest);
    modalBox.close();
  };
  banner.append(resume);
  modalBox.querySelector(".row").after(banner);
  const filters = document.createElement("div");
  filters.className = "filters";
  filters.innerHTML =
    '<h3>Recent projects</h3><input type="search" id="find" placeholder="Search projects" aria-label="Search projects"><select id="view" aria-label="Filter projects"><option>Recent</option><option>Favourites</option><option>Recovery</option></select>';
  $("#recent").before(filters);
  const empty = document.createElement("p");
  empty.textContent = "No projects match this view.";
  $("#recent").after(empty);
  function filter() {
    const query = $("#find").value.toLowerCase(),
      mode = $("#view").value;
    let count = 0;
    for (const card of all("#recent article")) {
      const p = list.find((item) => item.id === card.dataset.id);
      const show =
        p.name.toLowerCase().includes(query) &&
        p.id.startsWith("backup-") === (mode === "Recovery") &&
        (mode !== "Favourites" || p.star);
      card.hidden = !show;
      count += Number(show);
    }
    empty.hidden = count > 0;
  }
  for (const p of list.sort((a, b) => b.modified - a.modified)) {
    const card = document.createElement("article");
    card.dataset.id = p.id;
    const open = document.createElement("button");
    open.className = "projectTile";
    const image = new Image();
    image.loading = "lazy";
    image.src = p.cover || art[0];
    image.alt = "";
    const duration = Math.max(0, ...p.clips.map((c) => c.at + c.len));
    const info = document.createElement("span");
    info.innerHTML =
      "<b>" +
      escapeHTML(p.name) +
      "</b><small>" +
      escapeHTML(p.ratio) +
      " · " +
      fmt(duration) +
      " · " +
      new Date(p.modified).toLocaleDateString() +
      "</small>";
    open.append(image, info);
    open.onclick = () => {
      activate(p);
      modalBox.close();
    };
    const star = document.createElement("button");
    star.className = "star";
    star.title = "Favourite";
    const paint = () => {
      star.textContent = p.star ? "★" : "☆";
      star.setAttribute("aria-pressed", String(!!p.star));
    };
    star.onclick = () => {
      p.star = !p.star;
      if (project.id === p.id) {
        project.star = p.star;
        save();
      } else store("projects", true).put(p, p.id);
      paint();
      filter();
    };
    paint();
    card.append(open, star);
    $("#recent").append(card);
  }
  $("#find").oninput = $("#view").onchange = filter;
  filter();
  $("#new").onclick = () => {
    modal(
      "New project",
      '<label>Name<input id="titleInput" value="Untitled film" maxlength="60"></label><label>Format<select id="formatInput"></select></label><button id="create" class="wide primary">Create project</button>',
    );
    for (const option of $("#ratio").options)
      $("#formatInput").append(option.cloneNode(true));
    $("#titleInput").select();
    $("#create").onclick = () => {
      const p = fresh();
      p.name = $("#titleInput").value.trim() || p.name;
      p.ratio = $("#formatInput").value;
      activate(p);
      modalBox.close();
    };
    $("#titleInput").onkeydown = (e) => {
      if (e.key === "Enter") $("#create").click();
    };
  };
  $("#demo").onclick = () => {
    activate(fresh(true));
    modalBox.close();
  };
  $("#openPack").onclick = () => {
    modalBox.close();
    $("#files").click();
  };
  $("#about").onclick = about;
}
const layouts = {
  Balanced: [null, null, null],
  Cut: [240, 254, "47%"],
  Colour: [224, 340, "27%"],
  Monitor: [220, 235, "24%"],
};
function applyLayout(name, custom) {
  const dims =
    custom ??
    (name === "Custom"
      ? JSON.parse(localStorage.customLayout || "null")
      : layouts[name]);
  if (!dims) return toast("Save a custom layout first");
  for (const button of all(".floating .undock")) button.click();
  ["left", "right", "height"].forEach((k, i) => {
    const value = typeof dims[i] === "number" ? dims[i] + "px" : dims[i];
    if (value) {
      localStorage[k] = value;
      root.style.setProperty("--" + k, value);
    } else {
      localStorage.removeItem(k);
      root.style.removeProperty("--" + k);
    }
  });
  lanes();
}
function layoutMenu() {
  modal(
    "Workspace",
    '<div id="layoutOptions" class="grid"></div><hr><label>Preview quality<select id="quality"><option value="auto">Adaptive · 270–540p</option><option value="540">Standard · 540p</option><option value="270">Low memory · 270p</option></select></label><button id="remember" class="wide">Save panel sizes as Custom</button><button class="wide" id="immersive">Full-screen editor</button><button class="wide" id="cover">Set current frame as project cover</button><button class="wide" id="rename">Rename project</button>',
  );
  for (const name of [...Object.keys(layouts), "Custom"]) {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => {
      $("#modal").close();
      applyLayout(name);
    };
    $("#layoutOptions").append(b);
  }
  $("#quality").value = ["270", "auto"].includes(localStorage.previewHeight)
    ? localStorage.previewHeight
    : "540";
  $("#quality").onchange = (e) => {
    localStorage.previewHeight = e.target.value;
    size();
    draw();
  };
  deskLayouts();
  $("#remember").onclick = () => {
    localStorage.customLayout = JSON.stringify(
      ["left", "right", "height"].map((k) => localStorage[k] || null),
    );
    $("#modal").close();
    toast("Custom sizes saved");
  };
  $("#immersive").onclick = async () => {
    $("#modal").close();
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen)
      await document.documentElement
        .requestFullscreen()
        .catch(() => toast("Full screen unavailable"));
    else toast("Full screen unavailable");
  };
  $("#cover").onclick = () => {
    project.cover = captureCover();
    project.pinned = true;
    save();
    $("#modal").close();
    toast("Cover saved");
  };
  $("#rename").onclick = () => {
    modal(
      "Rename project",
      '<input class="wide" id="renameText" maxlength="60"><button class="primary wide" id="renameSave">Save</button>',
    );
    $("#renameText").value = project.name;
    $("#renameSave").onclick = () => {
      project.name = $("#renameText").value.trim() || project.name;
      $("#name").value = project.name;
      save();
      $("#modal").close();
    };
  };
}
function mediaTile(asset) {
  const button = tile(
    asset.file.name,
    '<img alt="" draggable="false" src="' + asset.thumb + '">',
    () => appendAsset(asset.id),
  );
  const image = button.querySelector("img");
  if (asset.kind === "video") {
    const bar = document.createElement("i");
    button.append(bar);
    button.onpointermove = (e) => {
      if (!asset.frames?.length) return;
      const x = clamp(
        (e.clientX - button.getBoundingClientRect().left) / button.clientWidth,
        0,
        0.999,
      );
      image.src = asset.frames[Math.floor(x * asset.frames.length)];
      bar.style.left = 100 * x + "%";
    };
    button.onpointerleave = () => {
      image.src = asset.thumb;
      bar.style.left = "-5px";
    };
  }
  return button;
}
$("#layout").onclick = layoutMenu;
const monitor = $("#stage");
let gesture;
monitor.addEventListener(
  "touchstart",
  (e) => {
    if (e.touches.length !== 1 || canvas.onclick || rendering) {
      delete monitor.dataset.scrub;
      gesture = null;
      return;
    }
    const point = e.touches[0];
    gesture = { x: point.clientX, y: point.clientY, start: t };
  },
  { passive: true },
);
monitor.addEventListener(
  "touchmove",
  (e) => {
    if (!gesture || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - gesture.x,
      dy = e.touches[0].clientY - gesture.y;
    if (!gesture.moved && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      gesture.moved = true;
      gesture.last = gesture.x;
      gesture.position = gesture.start;
      pause();
    }
    if (gesture.moved) {
      e.preventDefault();
      const fine = dy > 40,
        rate = fine ? 2 : Math.min(30, end());
      const point = e.touches[0].clientX;
      gesture.position = clamp(
        gesture.position +
          ((point - gesture.last) * rate) / monitor.clientWidth,
        0,
        end(),
      );
      gesture.last = point;
      seek(
        fine
          ? Math.round(gesture.position * deskPrefs.fps) / deskPrefs.fps
          : gesture.position,
      );
      followCursor(true);
      monitor.dataset.scrub = (fine ? "Fine · " : "") + fmt(t);
    }
  },
  { passive: false },
);
for (const event of ["touchend", "touchcancel"])
  monitor.addEventListener(event, () => {
    gesture = null;
    delete monitor.dataset.scrub;
  });
