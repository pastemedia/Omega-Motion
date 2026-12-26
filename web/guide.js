// SPDX-License-Identifier: GPL-3.0-or-later
function guide(index = 0) {
  const steps = [
    [
      "Choose your canvas",
      "Start a new project in Projects. Pick 9:16 for vertical video or 16:9 for landscape. Choose Sample to explore an existing edit.",
    ],
    [
      "Build a rough cut",
      "Import video, images or audio in Media. Drag clips to arrange them. Move the playhead and choose Split to cut. On phones, swipe across the monitor to seek.",
    ],
    [
      "Polish the story",
      "Choose a clip, then open Adjust on mobile. Try Looks or Tools → Studio collection. Auto captions runs on device. Review the words in Transcript before cutting.",
    ],
    [
      "Save and export",
      "Pack saves your edit and source files together. Try a short 540p export first. Queue MP4 lets you edit while frames render. Save ready jobs from Tools → Render queue before closing.",
    ],
  ];
  const [title, body] = steps[index];
  modal(
    "Getting started · " + (index + 1) + " of 4",
    '<progress max="4" aria-label="Guide progress" value="' +
      (index + 1) +
      '"></progress><h3>' +
      title +
      "</h3><p>" +
      body +
      '</p><div class="row"><button id="backStep">Back</button><button class="primary" id="nextStep">' +
      (index === 3 ? "Open editor" : "Next") +
      "</button></div>",
  );
  $("#backStep").disabled = index === 0;
  $("#backStep").onclick = () => guide(index - 1);
  $("#nextStep").onclick = () =>
    index === 3 ? $("#modal").close() : guide(index + 1);
  $("#nextStep").focus();
}
function accessPanel() {
  modal(
    "Accessibility",
    '<p>Keyboard shortcuts work outside dialogs and text inputs. Use S to split, arrows to step and Ctrl+Z to undo. Space activates a focused button or toggles playback.</p><div id="accessOptions"></div><button class="wide" id="tour">Getting started</button>',
  );
  for (const [key, label] of [
    ["contrast", "High contrast"],
    ["still", "Reduce motion in controls"],
    ["touch", "Larger toolbar targets"],
  ]) {
    const b = document.createElement("button");
    b.className = "wide";
    const render = () => {
      const on = localStorage[key] === "1";
      b.setAttribute("aria-pressed", String(on));
      b.textContent = label + (on ? " · On" : " · Off");
      root.classList.toggle(key, on);
    };
    b.onclick = () => {
      try {
        localStorage[key] = localStorage[key] === "1" ? "0" : "1";
      } catch {}
      render();
    };
    render();
    $("#accessOptions").append(b);
  }
  $("#tour").onclick = () => guide();
}
for (const key of ["contrast", "still", "touch"])
  root.classList.toggle(key, localStorage[key] === "1");
