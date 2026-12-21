// SPDX-License-Identifier: GPL-3.0-or-later
function trackEditor() {
  pause();
  modal(
    "Edit multiple tracks",
    '<p>Rename tracks or shift their clips together within the current sequence. Connected layers follow magnetic footage.</p><div id="trackNames"></div><label>Shift in frames<input type="number" step="1" id="trackShift" value="0"></label><div class="row"><button id="earlier">−1 frame</button><button id="later">+1 frame</button><button id="allTracks">Select all</button></div><p id="shiftInfo" role="status"></p><button class="primary wide" id="shiftApply">Apply changes</button>',
  );
  const shift = $("#trackShift"),
    apply = $("#shiftApply"),
    fps = deskPrefs.fps;
  const rows = project.tracks.map((name, i) => {
    const row = document.createElement("label"),
      check = document.createElement("input"),
      field = document.createElement("input");
    check.type = "checkbox";
    check.checked = i === current()?.track;
    check.setAttribute("aria-label", "Shift " + name);
    field.value = name;
    field.maxLength = 40;
    field.setAttribute("aria-label", "Track " + (i + 1) + " name");
    row.append(check, field);
    $("#trackNames").append(row);
    check.onchange = field.oninput = update;
    return { check, field };
  });
  $("#allTracks").onclick = () => {
    const value = !rows.every((r) => r.check.checked);
    for (const r of rows) r.check.checked = value;
    update();
  };
  $("#earlier").onclick = () => {
    shift.stepDown();
    update();
  };
  $("#later").onclick = () => {
    shift.stepUp();
    update();
  };
  shift.oninput = update;
  function update() {
    const delta = shift.valueAsNumber / fps;
    const targets = project.clips.filter(
      (c) =>
        (c.sequence || null) === insideSequence && rows[c.track].check.checked,
    );
    const ids = new Set(targets.map((c) => c.id));
    const linked = project.magnetic && !insideSequence;
    let warning = "";
    if (rows.some((r) => !r.field.value.trim()))
      warning = "Enter a name for each track.";
    else if (!Number.isInteger(shift.valueAsNumber) || Math.abs(delta) > 86400)
      warning = "Enter whole frames within 24 hours.";
    else if (delta && linked && targets.some((c) => !c.track))
      warning = "Turn off magnetic editing before shifting footage.";
    else if (delta && targets.some((c) => c.at + delta < -1e-7))
      warning = "A clip would move before the start.";
    else if (delta && !targets.length) warning = "Select a track with clips.";
    $("#shiftInfo").textContent =
      warning ||
      targets.length + " clips · " + fps + " fps · " + delta.toFixed(3) + " s";
    apply.disabled = !!warning;
    apply.onclick = () => {
      edit(() => {
        project.tracks = rows.map((r) => r.field.value.trim());
        for (const c of targets) {
          c.at = Math.max(0, c.at + delta);
          if (c.anchor && !ids.has(c.anchor.id)) c.anchor.offset += delta;
        }
      });
      $("#modal").close();
    };
  }
  update();
}

function highlightRanges(points, cuts, len, limit, duration) {
  const bounds = [0, ...cuts, len];
  const shots = [];
  let cursor = 0;
  for (let i = 1; i < bounds.length; i++) {
    const a = bounds[i - 1],
      b = bounds[i];
    let best = { time: (a + b) / 2, score: -1 };
    while (cursor < points.length && points[cursor].time < b) {
      const sample = points[cursor++];
      // Ignore the boundary flash when comparing activity within a shot.
      const score =
        (sample.face ? 40 : 0) +
        (sample.time > a ? Math.min(35, sample.motion) : 0) +
        sample.detail;
      if (score > best.score) best = { ...sample, score };
    }
    const size = Math.min(duration, b - a);
    if (size < 0.1) continue;
    const start = clamp(best.time - size / 2, a, b - size);
    shots.push({
      start,
      end: start + size,
      score: best.score,
      pixels: best.pixels,
      face: best.face,
    });
  }
  return shots
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .sort((a, b) => a.start - b.start);
}
function highlightControls(c, points, open) {
  const panel = document.createElement("details");
  panel.id = "highlightPanel";
  panel.innerHTML =
    '<summary>Automatic highlights</summary><p>Pick one moment per selected scene using faces when available, movement and detail. Create a separate project in source order.</p><div id="reelSettings"></div><div id="reelChoices"></div><p id="reelInfo"></p><button class="wide primary" id="makeReel">Create highlights</button>';
  $("#splitScenes").after(panel);
  let marks = [];
  const count = rhythmSlider(
    $("#reelSettings"),
    "shotCount",
    "Max shots",
    1,
    12,
    1,
    5,
    update,
  );
  const duration = rhythmSlider(
    $("#reelSettings"),
    "shotLength",
    "Seconds per shot",
    0.5,
    8,
    0.5,
    2,
    update,
  );
  const button = $("#makeReel"),
    info = $("#reelInfo");
  function update() {
    const ranges = highlightRanges(
      points,
      marks,
      c.len,
      +count.value,
      +duration.value,
    );
    const list = $("#reelChoices");
    list.replaceChildren();
    let selected;
    function review() {
      selected = ranges.filter((r) => r.check.checked);
      info.textContent =
        selected.length +
        (selected.length === 1 ? " shot" : " shots") +
        " · " +
        fmt(selected.reduce((s, r) => s + r.end - r.start, 0));
      button.disabled = !selected.length;
    }
    for (const range of ranges) {
      const row = document.createElement("label"),
        thumb = document.createElement("canvas");
      const check = (range.check = document.createElement("input"));
      check.type = "checkbox";
      check.checked = true;
      check.onchange = review;
      thumb.width = 48;
      thumb.height = 27;
      if (range.pixels)
        thumb
          .getContext("2d")
          .putImageData(new ImageData(range.pixels, 48, 27), 0, 0);
      row.append(
        check,
        thumb,
        fmt(c.at + range.start) +
          " – " +
          fmt(c.at + range.end) +
          (range.face ? " · Face" : ""),
      );
      list.append(row);
    }
    review();
    button.onclick = async () => {
      if (!open()) return;
      button.disabled = true;
      try {
        const result = assembleSpeech(c, selected, false);
        result.name = project.name.slice(0, 46) + " · Highlights";
        await request(store("projects", true).put(result, result.id));
        if (!open()) return;
        await activate(result);
        $("#modal").close();
        toast("Highlights created in a new project");
      } catch (e) {
        info.textContent = e.message;
        button.disabled = false;
      }
    };
  }
  return (cuts) => {
    marks = cuts;
    update();
  };
}

// Share the CPU tone tables with WebGL. Masks, hue mixing and exports use
// colourPixels so an unavailable graphics context never prevents delivery.
let previewGrade;
function setupPreviewGrade() {
  const pad = document.createElement("canvas");
  const gl = pad.getContext("webgl2", {
    premultipliedAlpha: false,
    antialias: false,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(
    gl.VERTEX_SHADER,
    `#version 300 es
 out vec2 uv;
 void main(){
 vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
 uv=vec2(p.x,1.-p.y);
 gl_Position=vec4(p*2.-1.,0.,1.);
 }`,
  );
  attach(
    gl.FRAGMENT_SHADER,
    `#version 300 es
 precision highp float;
 uniform highp sampler2D sourceFrame;
 uniform highp sampler2D tables;
 uniform vec3 controls;
 in vec2 uv;
 out vec4 frag;
 void main(){
 vec4 src=texture(sourceFrame,uv);
 vec3 rgb=floor(src.rgb*255.+.5);
 float l=floor(dot(rgb,vec3(.2126,.7152,.0722))+.5);
 float sat=controls.y*(1.-(max(max(rgb.r,rgb.g),rgb.b)-min(min(rgb.r,rgb.g),rgb.b))/255.);
 vec3 tone=texelFetch(tables,ivec2(int(l),1),0).rgb;
 ivec3 k=ivec3(clamp(floor((rgb+sat*(rgb-l))*controls.x+tone+.5),0.,255.));
 vec3 mapped=vec3(texelFetch(tables,ivec2(k.r,0),0).r,texelFetch(tables,ivec2(k.g,0),0).g,texelFetch(tables,ivec2(k.b,0),0).b);
 frag=vec4(mix(rgb,mapped,controls.z)/255.,src.a);
 }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  function bind(unit, name) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, param, gl.NEAREST);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  }
  bind(0, "sourceFrame");
  bind(1, "tables");
  const controls = gl.getUniformLocation(program, "controls");
  let last, w, h;
  const render = (input, s) => {
    if (gl.isContextLost()) return null;
    const resized = input.width !== w || input.height !== h;
    if (s !== last) {
      const { maps, tones } = colourTables(s),
        data = new Float32Array(2048);
      for (let i = 0; i < 256; i++)
        for (let j = 0; j < 3; j++) {
          data[i * 4 + j] = maps[j][i];
          data[1024 + i * 4 + j] = tones[j][i];
        }
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA32F,
        256,
        2,
        0,
        gl.RGBA,
        gl.FLOAT,
        data,
      );
      last = s;
    }
    gl.activeTexture(gl.TEXTURE0);
    if (resized) {
      pad.width = w = input.width;
      pad.height = h = input.height;
      gl.viewport(0, 0, w, h);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        input,
      );
    } else
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        input,
      );
    gl.uniform3f(controls, 2 ** s.exposure, s.vibrance / 100, s.mix / 100);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if ((resized || rendering) && gl.getError() !== gl.NO_ERROR)
      throw Error("Grade unavailable");
    return pad;
  };
  render.release = () => {
    if (!w || gl.isContextLost()) return;
    pad.width = pad.height = 1;
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    last = null;
    w = h = 0;
  };
  return render;
}
function acceleratedGrade(input, s) {
  try {
    if (previewGrade === undefined) previewGrade = setupPreviewGrade();
    return previewGrade?.(input, s);
  } catch {
    previewGrade = null;
  }
}
