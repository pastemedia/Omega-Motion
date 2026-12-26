// SPDX-License-Identifier: GPL-3.0-or-later
const collectionCounts = {
  Transitions: 100,
  Titles: 100,
  Colour: 100,
  Effects: 150,
  Graphics: 100,
  Sounds: 300,
  Music: 100,
  Stickers: 500,
  Templates: 100,
};
const tones = [
  "#f9b89d",
  "#95f3ea",
  "#f0dd70",
  "#c2bcfe",
  "#f489c8",
  "#a4dcff",
  "#b6e397",
  "#ff8655",
  "#ffeffa",
  "#e9e7ff",
];
const marks = Array.from(
  "✦✴✳✽✿❀❖◈◉◎◐◒▲◆■●★☆☀☁☂☃☄☎☏☑☛☞☯♠♣♥♦♫♪✓✗➜➤➥↗↘↻∞≋≈⊕⊙△◇",
);
const phrases = [
  "Field notes",
  "Behind the scenes",
  "On the road",
  "New arrivals",
  "Studio diary",
  "Quick tips",
  "The interview",
  "In focus",
  "Weekend guide",
  "Watch next",
];
function recipe(kind, i) {
  const n = i % 10,
    k = Math.floor(i / 10);
  const transition = ["Fade", "Zoom", "Slide", "Spin", "Iris"][i % 5];
  if (kind === "Transitions")
    return { transition, intro: 0.15 + Math.floor(i / 5) * 0.07 };
  if (kind === "Colour")
    return {
      brightness: 88 + 2 * k,
      contrast: 96 + 2 * n,
      hue: (n - 5) * 6,
      saturation: 70 + k * 7,
    };
  if (kind === "Effects")
    return {
      hue: k * 20 - 140,
      blur: n * 0.35,
      saturation: 140 - 7 * n,
      contrast: 92 + k * 3,
    };
  const props = {
    text: phrases[k],
    color: tones[n],
    font: 5 + k * 0.6,
    transition,
    intro: 0.3 + n * 0.08,
    y: n % 2 ? 27 : 0,
  };
  if (kind === "Graphics")
    Object.assign(props, {
      graphic: "Ribbon",
      text: phrases[k].toUpperCase(),
      font: 4 + k * 0.25,
    });
  if (kind === "Stickers")
    Object.assign(props, { text: marks[k], font: 22, y: 0 });
  return props;
}
function audioRecipe(kind, i) {
  const music = kind === "Music",
    beat = 60 / (80 + (i % 10) * 5),
    length = music ? beat * 16 : 0.12 + (i % 30) * 0.035;
  const samples = new Float32Array(Math.floor(48000 * length));
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  for (let j = 0; j < samples.length; j++) {
    const time = j / 48000,
      step = Math.floor(time / beat),
      u = music ? time % beat : time;
    const root = 110 * 2 ** (Math.floor(i / (music ? 10 : 30)) / 12);
    const hz = music
      ? root *
        2 **
          (scale[(step * (1 + (i % 5)) + Math.floor(step / 4) * 3 + i) % 8] /
            12)
      : root * (1 + (i % 6));
    const angle =
      2 *
      Math.PI *
      hz *
      u *
      (music ? 1 : 1 + ((i % 2 ? 1.7 : -0.35) * u) / length);
    const env =
      Math.min(1, u * 200) *
      Math.exp((-4 * u) / (music ? beat : length)) *
      Math.min(1, (length - time) * 100);
    samples[j] =
      env *
      (12500 * Math.sin(angle) +
        4000 * Math.sin(angle * (music ? 2 : 3 + (i % 7))) +
        (music ? 5500 * Math.sin(Math.PI * root * time) : 0));
  }
  return new File([monoWav(samples)], kind + " " + (i + 1) + ".wav", {
    type: "audio/wav",
  });
}
async function applyRecipe(kind, i) {
  if (["Sounds", "Music"].includes(kind))
    return importFiles([audioRecipe(kind, i)]);
  if (kind === "Templates") {
    const p = fresh(true);
    p.name = phrases[Math.floor(i / 10)] + " " + ((i % 10) + 1);
    delete p.cover;
    p.clips.forEach((c, j) =>
      Object.assign(
        c,
        c.kind === "text"
          ? recipe(j === 3 ? "Titles" : "Graphics", (i + j - 3) % 100)
          : {
              ...recipe("Colour", (i + j) % 100),
              ...recipe("Transitions", (i + j) % 100),
              scene: (i + j) % 3,
            },
      ),
    );
    return activate(p);
  }
  const props = recipe(kind, i);
  if (["Transitions", "Effects", "Colour"].includes(kind)) {
    const c = current();
    if (!c) return toast("Select a clip first");
    return edit(() => Object.assign(c, props));
  }
  const c = { ...baseClip("text", t, 2, 3), ...props };
  edit(() => {
    project.clips.push(c);
    selected = c.id;
  });
}
function collection() {
  modal(
    "Studio collection",
    '<p>Generated variations · Templates open a new project. Colour, effects and transitions update the selected clip.</p><select id="category" class="wide" aria-label="Category"></select><div class="grid" id="choices"></div><div class="row"><button id="prevSet">Previous</button><span class="grow" id="pageSet"></span><button id="nextSet">Next</button></div>',
  );
  const cat = $("#category");
  for (const [key, count] of Object.entries(collectionCounts))
    cat.add(new Option(key + " · " + count, key));
  let page = 0,
    preview;
  function show() {
    const kind = cat.value,
      count = collectionCounts[kind];
    $("#choices").replaceChildren();
    for (let i = page * 10; i < page * 10 + 10; i++) {
      const props = recipe(kind, i),
        item = document.createElement("button");
      item.style.cssText =
        "min-height:52px;white-space:normal;background:#202635;color:" +
        props.color;
      item.textContent =
        (props.text ||
          (props.intro
            ? props.transition + " " + props.intro.toFixed(2) + "s"
            : kind)) +
        " · " +
        (i + 1);
      if (props.hue !== undefined) {
        item.style.background =
          "linear-gradient(#10132655,#10132688),url(" +
          art[0] +
          ") center/cover";
        item.style.filter =
          "hue-rotate(" +
          props.hue +
          "deg) saturate(" +
          props.saturation +
          "%) contrast(" +
          props.contrast +
          "%)";
      }
      item.onclick = () => {
        preview?.pause();
        $("#modal").close();
        applyRecipe(kind, i).catch((e) => toast(e.message));
      };
      const cell = document.createElement("div");
      item.className = "wide";
      cell.append(item);
      if (["Music", "Sounds"].includes(kind)) {
        const listen = document.createElement("button");
        listen.textContent = "▶ Listen";
        listen.onclick = () => {
          preview?.pause();
          const url = URL.createObjectURL(audioRecipe(kind, i));
          let revoked = false;
          const revoke = () => {
            if (!revoked) {
              revoked = true;
              URL.revokeObjectURL(url);
            }
          };
          preview = new Audio(url);
          preview.onpause = preview.onended = revoke;
          preview.play().catch((e) => {
            revoke();
            toast(e.message);
          });
        };
        cell.append(listen);
      }
      $("#choices").append(cell);
    }
    $("#prevSet").disabled = !page;
    $("#nextSet").disabled = (page + 1) * 10 >= count;
    $("#pageSet").textContent = page + 1 + " / " + count / 10;
  }
  onModalClose(() => preview?.pause());
  cat.onchange = () => {
    page = 0;
    show();
  };
  $("#prevSet").onclick = () => {
    page--;
    show();
  };
  $("#nextSet").onclick = () => {
    page++;
    show();
  };
  show();
}
