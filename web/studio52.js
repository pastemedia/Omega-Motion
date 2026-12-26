// SPDX-License-Identifier: GPL-3.0-or-later
// Reorder the actual buttons to preserve tab order, state and edit handlers.
const toolbarPresets = {
  Touch: ["Undo", "Split", "Trim left", "Trim right"],
  Assembly: ["Split", "Ripple delete", "Duplicate", "Snap"],
  Review: ["Fit timeline", "Timeline markers", "Transitions", "Creator tools"],
};
const toolbarChoices = [
  "Undo",
  "Redo",
  "Creator tools",
  "Transitions",
  "Fit timeline",
  "Edit multiple tracks",
  "Timeline markers",
  "Split",
  "Trim left",
  "Trim right",
  "Duplicate",
  "Delete",
  "Ripple delete",
  "Magnetic footage",
  "Snap",
  "Snap settings",
  "Add track",
];
const compactTools = matchMedia("(max-width: 780px)");
function checkedToolbar(value) {
  if (
    Array.isArray(value) &&
    value.length <= 4 &&
    new Set(value).size === value.length &&
    value.every((name) => toolbarChoices.includes(name))
  )
    return value;
  return null;
}
let toolbarOrder = null;
try {
  toolbarOrder = checkedToolbar(JSON.parse(localStorage.toolbarOrder));
} catch {}
function arrangeTools(tools, first) {
  const order =
    toolbarOrder ?? (compactTools.matches ? toolbarPresets.Touch : []);
  const buttons = Array.from(tools.children).slice(first);
  for (const name of [...order].reverse()) {
    const button = buttons.find((b) => b.title === name);
    if (button) {
      button.classList.add("pinnedTool");
      tools.insertBefore(button, tools.children[first]);
    }
  }
}
function setToolbar(value) {
  toolbarOrder = checkedToolbar(value);
  try {
    localStorage.toolbarOrder = JSON.stringify(toolbarOrder);
  } catch {}
  timeline();
  $("#tools").scrollLeft = 0;
}
compactTools.addEventListener("change", () => {
  if (project && !rendering && !toolbarOrder) timeline();
});
function toolbarSettings(box) {
  const panel = document.createElement("details");
  panel.id = "toolbarSettings";
  panel.innerHTML =
    '<summary>Timeline shortcuts</summary><p>Place up to four tools first. The rest stay available by scrolling.</p><div class="toolPresets"></div><div id="toolSlots"></div><p>Hold a frame arrow to repeat. Shift-click or press Shift + Left or Right to step ten frames. Ctrl + wheel zooms at the pointer. Drag with the middle button to pan.</p>';
  box.prepend(panel);
  const slots = Array.from({ length: 4 }, (_, i) => {
    const label = document.createElement("label"),
      select = document.createElement("select");
    label.append("Position " + (i + 1), select);
    select.add(new Option("Unused", ""));
    for (const name of toolbarChoices) select.add(new Option(name, name));
    select.onchange = () => {
      const other = slots.find((s) => s !== select && s.value === select.value);
      if (other && select.value) other.value = select.dataset.previous;
      update(slots.map((s) => s.value).filter(Boolean));
    };
    panel.querySelector("#toolSlots").append(label);
    return select;
  });
  function sync() {
    const order =
      toolbarOrder ?? (compactTools.matches ? toolbarPresets.Touch : []);
    slots.forEach((s, i) => (s.dataset.previous = s.value = order[i] || ""));
    for (const button of panel.querySelectorAll("button"))
      button.setAttribute(
        "aria-pressed",
        JSON.stringify(toolbarOrder) === button.dataset.order,
      );
  }
  function update(value) {
    setToolbar(value);
    sync();
  }
  for (const [name, value] of Object.entries({
    Auto: null,
    ...toolbarPresets,
    Standard: [],
  })) {
    const button = document.createElement("button");
    button.textContent = name;
    button.dataset.order = JSON.stringify(value);
    button.onclick = () => update(value);
    panel.querySelector(".toolPresets").append(button);
  }
  sync();
}
// Hold to shuttle frame by frame. Leave keyboard activation and taps as clicks.
function frameHold(button, direction) {
  let timer,
    pointer,
    repeated = false;
  function stop() {
    clearTimeout(timer);
    pointer = undefined;
    button.classList.remove("shuttling");
  }
  button.title += " · Hold to repeat · Shift for 10 frames";
  button.oncontextmenu = (e) => e.preventDefault();
  button.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary || rendering) return;
    repeated = false;
    pointer = e.pointerId;
    button.setPointerCapture(pointer);
    const stride = direction * (e.shiftKey ? 10 : 1);
    function repeat() {
      if (rendering || !project || document.querySelector("dialog[open]"))
        return stop();
      repeated = true;
      button.classList.add("shuttling");
      stepReview(stride);
      if (direction > 0 ? t < end() : t > 0) timer = setTimeout(repeat, 85);
    }
    timer = setTimeout(repeat, 350);
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    button.addEventListener(type, (e) => {
      if (e.pointerId === pointer) stop();
    });
  window.addEventListener("blur", stop);
  document.addEventListener("visibilitychange", stop);
  button.onclick = (e) => {
    if (!repeated || !e.detail) stepReview(direction * (e.shiftKey ? 10 : 1));
    repeated = false;
  };
}
frameHold($("#prev"), -1);
frameHold($("#next"), 1);
area.addEventListener(
  "wheel",
  (e) => {
    if (!e.ctrlKey || !e.deltaY || rendering || !project) return;
    e.preventDefault();
    const x = e.clientX - area.getBoundingClientRect().left - 85;
    const time = (area.scrollLeft + x) / zoom;
    const delta =
      e.deltaY *
      (e.deltaMode === 0 ? 1 : e.deltaMode === 1 ? 16 : area.clientHeight);
    const next = clamp(
      zoom * Math.exp(clamp(-delta * 0.002, -0.7, 0.7)),
      fittedZoom(4),
      220,
    );
    if (next === zoom) return;
    zoom = next;
    $("#tools input").value = zoom;
    lanes();
    area.scrollLeft = time * zoom - x;
  },
  { passive: false },
);
area.addEventListener(
  "pointerdown",
  (e) => {
    if (e.button !== 1 || rendering || !project) return;
    e.preventDefault();
    e.stopPropagation();
    area.setPointerCapture(e.pointerId);
    area.classList.add("panning");
    const x = area.scrollLeft + e.clientX,
      y = area.scrollTop + e.clientY;
    function pan(ev) {
      if (ev.pointerId !== e.pointerId) return;
      area.scrollLeft = x - ev.clientX;
      area.scrollTop = y - ev.clientY;
    }
    function stop(ev) {
      if (ev.pointerId !== e.pointerId) return;
      area.classList.remove("panning");
      area.removeEventListener("pointermove", pan);
      area.removeEventListener("pointerup", stop);
      area.removeEventListener("pointercancel", stop);
      area.removeEventListener("lostpointercapture", stop);
    }
    area.addEventListener("pointermove", pan);
    area.addEventListener("pointerup", stop);
    area.addEventListener("pointercancel", stop);
    area.addEventListener("lostpointercapture", stop);
  },
  true,
);
