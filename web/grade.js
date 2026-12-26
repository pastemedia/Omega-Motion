// SPDX-License-Identifier: GPL-3.0-or-later
const filterCanvas = document.createElement("canvas");
let gpu;
function setupGPU() {
  const gl = filterCanvas.getContext("webgl2", {
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  function attach(type, src) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  attach(
    gl.VERTEX_SHADER,
    `#version 300 es
 out vec2 uv;
 void main(){
 vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 uv=p*vec2(.5,-.5)+.5;gl_Position=vec4(p,0,1);
 }`,
  );
  attach(
    gl.FRAGMENT_SHADER,
    `#version 300 es
 precision highp float;
 precision highp sampler3D;
 in vec2 uv;
 uniform sampler2D image;
 uniform sampler3D lut;
 uniform float cube;
 uniform float lutMix;
 uniform float key;
 uniform vec3 screenRGB;
 uniform vec3 matte;
 uniform vec3 cleanup;
 uniform bool showMask;
 uniform vec3 lift;
 uniform vec3 gamma;
 uniform vec3 gain;
 out vec4 color;
 float screenAlpha(vec3 rgb){
 vec3 delta=rgb-screenRGB;
 float dist=length(delta-vec3(dot(delta,vec3(.2126,.7152,.0722))));
 return smoothstep(matte.x,matte.x+matte.y,dist);
 }
 void main(){
 vec4 pixel=texture(image,uv);
 vec3 p=pixel.rgb;
 if(matte.y>0.){
 float alpha=screenAlpha(p);
 if(cleanup.z>0.){
 vec2 d=1./vec2(textureSize(image,0));
 float around=screenAlpha(texture(image,uv+vec2(d.x,0.)).rgb)+screenAlpha(texture(image,uv-vec2(d.x,0.)).rgb)
 +screenAlpha(texture(image,uv+vec2(0.,d.y)).rgb)+screenAlpha(texture(image,uv-vec2(0.,d.y)).rgb);
 alpha=mix(alpha,around*.25,cleanup.z*.7);
 }
 alpha=clamp((alpha-cleanup.x)/(1.-cleanup.x-cleanup.y),0.,1.);
 if(showMask){color=vec4(vec3(alpha),1.);return;}
 vec3 chroma=screenRGB-vec3(dot(screenRGB,vec3(.2126,.7152,.0722)));
 float spill=max(0.,dot(p-vec3(dot(p,vec3(.2126,.7152,.0722))),chroma)/max(.001,dot(chroma,chroma)));
 p=clamp(p-chroma*spill*matte.z,0.,1.);
 pixel.a*=alpha;
 }else if(key>0.){
 float m=smoothstep(key,key+.09,p.g-max(p.r,p.b));
 pixel.a*=1.-m;
 p.g=min(p.g,max(p.r,p.b)+.1);
 }
 p=pow(max(vec3(0.),(p+lift)*gain),1./gamma);
 if(cube>1.)p=mix(p,texture(lut,(clamp(p,0.,1.)*(cube-1.)+.5)/cube).rgb,lutMix);
 color=vec4(p,pixel.a);
 }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  function tex(unit, target) {
    gl.activeTexture(unit);
    gl.bindTexture(target, gl.createTexture());
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(target, side, gl.CLAMP_TO_EDGE);
  }
  const uniforms = new Map();
  const loc = (k) => {
    if (!uniforms.has(k)) uniforms.set(k, gl.getUniformLocation(program, k));
    return uniforms.get(k);
  };
  tex(gl.TEXTURE1, gl.TEXTURE_3D);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage3D(
    gl.TEXTURE_3D,
    0,
    gl.RGB8,
    1,
    1,
    1,
    0,
    gl.RGB,
    gl.UNSIGNED_BYTE,
    new Uint8Array(3),
  );
  gl.uniform1i(loc("lut"), 1);
  tex(gl.TEXTURE0, gl.TEXTURE_2D);
  let last,
    textureWidth = 0,
    textureHeight = 0;
  filterCanvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  filterCanvas.addEventListener("webglcontextrestored", () => {
    gpu = undefined;
  });
  return (el, c, w, h, previewCube) => {
    if (gl.isContextLost()) return el;
    if (filterCanvas.width !== w || filterCanvas.height !== h) {
      filterCanvas.width = w;
      filterCanvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    const tw = el.videoWidth || el.naturalWidth || el.width,
      th = el.videoHeight || el.naturalHeight || el.height;
    if (tw === textureWidth && th === textureHeight)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, el);
    else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
      textureWidth = tw;
      textureHeight = th;
    }
    const k = c.chroma;
    gl.uniform3f(
      loc("matte"),
      k?.threshold || 0,
      k?.softness || 0,
      k?.spill || 0,
    );
    gl.uniform3f(loc("cleanup"), k?.black ?? 0, k?.white ?? 0, k?.smooth ?? 0);
    gl.uniform1i(loc("showMask"), k?.mask ? 1 : 0);
    if (k) gl.uniform3fv(loc("screenRGB"), k.rgb);
    for (const key of ["lift", "gamma", "gain"])
      gl.uniform3fv(
        loc(key),
        c[key] || (key === "lift" ? [0, 0, 0] : [1, 1, 1]),
      );
    gl.uniform1f(loc("key"), c.keyGreen || 0);
    const cube = previewCube || (c.lut ? project.luts?.[c.lut] : null);
    gl.uniform1f(loc("lutMix"), (c.lutMix ?? 100) / 100);
    if (cube && last !== cube) {
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage3D(
        gl.TEXTURE_3D,
        0,
        gl.RGB8,
        cube.n,
        cube.n,
        cube.n,
        0,
        gl.RGB,
        gl.UNSIGNED_BYTE,
        Uint8Array.from(atob(cube.data), (s) => s.charCodeAt(0)),
      );
      last = cube;
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.uniform1f(loc("cube"), cube?.n || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return filterCanvas;
  };
}
function grade(el, c, w, h, previewCube) {
  if (
    !previewCube &&
    !c.chroma &&
    !c.lift &&
    !c.gamma &&
    !c.gain &&
    !c.keyGreen &&
    !c.lut
  )
    return el;
  if (gpu === undefined) {
    try {
      gpu = setupGPU();
    } catch {
      gpu = null;
    }
    if (!gpu) toast("WebGL 2 unavailable. Advanced grading disabled.");
  }
  return gpu ? gpu(el, c, w, h, previewCube) : el;
}
function oncePerGesture(input) {
  let saved = false;
  input.addEventListener("input", () => {
    if (!saved) {
      checkpoint();
      saved = true;
    }
  });
  input.addEventListener("change", () => (saved = false));
}
function gradeUI(c) {
  const panel = document.createElement("details");
  panel.innerHTML = "<summary>RGB grade & green screen</summary>";
  for (const k of ["lift", "gamma", "gain"]) {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = '<span style="width:44px">' + k + "</span>";
    for (let i = 0; i < 3; i++) {
      const a = document.createElement("input");
      a.type = "range";
      a.style.flex = "1";
      a.style.width = "36px";
      a.style.accentColor = ["#fa7076", "#61eb9d", "#609bff"][i];
      a.title = k + " " + "RGB"[i];
      a.setAttribute("aria-label", k + " " + ["red", "green", "blue"][i]);
      a.min = k === "lift" ? -0.5 : 0.15;
      a.max = k === "lift" ? 0.5 : 2;
      a.step = 0.01;
      a.value = c[k]?.[i] ?? (k === "lift" ? 0 : 1);
      oncePerGesture(a);
      a.oninput = () => {
        c[k] ??= Array(3).fill(k === "lift" ? 0 : 1);
        c[k][i] = +a.value;
        draw();
        scheduleSave();
      };
      row.append(a);
    }
    panel.append(row);
  }
  const key = document.createElement("label");
  key.innerHTML =
    'Green key<input type="range" min="0" max=".8" step=".01" value="' +
    (+c.keyGreen || 0) +
    '">';
  oncePerGesture(key.lastChild);
  key.lastChild.oninput = (e) => {
    c.keyGreen = +e.target.value;
    draw();
    scheduleSave();
  };
  panel.append(key);
  const reset = document.createElement("button");
  reset.textContent = "Reset grade";
  reset.onclick = () =>
    edit(() => {
      for (const k of [
        "lift",
        "gamma",
        "gain",
        "lut",
        "lutMix",
        "keyGreen",
        "chroma",
      ])
        delete c[k];
    });
  panel.append(reset);
  panel.append(" Import .cube via Media");
  wheels(c, panel);
  $("#inspector").append(panel);
}
function parseCube(text) {
  const n = Number(text.match(/LUT_3D_SIZE\s+(\d+)/)?.[1]);
  if (!(n >= 2 && n <= 65)) throw Error("Expected a 2–65 point 3D LUT");
  let data = "";
  for (const line of text.split("\n")) {
    const values = line.split("#")[0].trim().split(/\s+/).map(Number);
    if (values.length === 3 && values.every(Number.isFinite))
      data += String.fromCharCode(
        ...values.map((x) => clamp(Math.round(x * 255), 0, 255)),
      );
  }
  if (data.length !== 3 * n ** 3) throw Error("Invalid cube size");
  return { n, data: btoa(data) };
}
function loadLUT(text, name = "Imported LUT") {
  const c = current();
  if (!c) throw Error("Select footage first");
  const cube = parseCube(text);
  edit(() => {
    project.luts ??= {};
    delete c.lutMix;
    c.lut = uid();
    project.luts[c.lut] = { ...cube, name };
  });
}
function graph(c) {
  const graph = document.createElement("canvas");
  graph.style.cssText = "position:static;width:100%;height:60px;margin:12px 0";
  graph.width = 260;
  graph.height = 60;
  const g = graph.getContext("2d");
  for (const [k, color] of [
    ["scale", "#71a4ff"],
    ["opacity", "#d685ff"],
    ["x", "#85efbc"],
  ]) {
    g.beginPath();
    g.strokeStyle = color;
    for (let i = 0; i < 260; i++) {
      const v = motion(c, (c.len * i) / 260)[k];
      g.lineTo(
        i,
        58 -
          55 *
            (k === "x" ? (v + 100) / 200 : k === "scale" ? v / 350 : v / 100),
      );
    }
    g.stroke();
  }
  graph.title = "Scale · blue / Opacity · violet / X · green";
  graph.setAttribute("role", "button");
  graph.setAttribute("tabindex", "0");
  graph.setAttribute("aria-label", "Keyframe preview graph; click or press arrows to seek");
  graph.onclick = (e) => seek(c.at + (c.len * e.offsetX) / graph.clientWidth);
  graph.onkeydown = (e) => {
    if (e.code === "ArrowRight") {
      e.preventDefault();
      seek(t + c.len / 20);
    } else if (e.code === "ArrowLeft") {
      e.preventDefault();
      seek(t - c.len / 20);
    } else if (e.code === "Enter" || e.code === "Space") {
      e.preventDefault();
      seek(c.at);
    }
  };
  ($("#ease").closest(".keyMeta") || $("#ease")).after(graph);
}
let segmenter, loadingModel;
async function portraitModel() {
  if (segmenter) return segmenter;
  if (!loadingModel)
    loadingModel = (async () => {
      const { FilesetResolver, ImageSegmenter } = await import(
        "./vendor/vision.js"
      );
      const files = await FilesetResolver.forVisionTasks(
        new URL("vendor/wasm", location.href).href,
      );
      segmenter = await ImageSegmenter.createFromOptions(files, {
        baseOptions: {
          modelAssetPath: new URL("vendor/selfie.tflite", location.href).href,
          delegate: "CPU",
        },
        outputCategoryMask: false,
        outputConfidenceMasks: true,
        runningMode: "IMAGE",
      });
      return segmenter;
    })();
  try {
    return await loadingModel;
  } finally {
    loadingModel = null;
  }
}
function portrait(el, matte, maskOnly = false) {
  const width = (matte?.softness ?? 45) / 100,
    threshold = clamp(
      0.505 - (matte?.edge ?? 0) / 100 - width / 2,
      0,
      1 - width,
    );
  const temp = document.createElement("canvas");
  temp.width = 256;
  temp.height = 256;
  const g = temp.getContext("2d");
  g.drawImage(el, 0, 0, 256, 256);
  segmenter.segment(temp, (result) => {
    let score = cleanMatte(
      result.confidenceMasks[0].getAsFloat32Array(),
      matte?.cleanup,
    );
    if (matte?.detail)
      score = refinePortrait(
        score,
        g.getImageData(0, 0, 256, 256).data,
        matte.detail,
      );
    const pixels = g.createImageData(256, 256);
    for (let i = 0; i < score.length; i++)
      pixels.data[4 * i + 3] =
        255 *
        (matte?.invert
          ? 1 - clamp((score[i] - threshold) / width, 0, 1)
          : clamp((score[i] - threshold) / width, 0, 1));
    g.putImageData(pixels, 0, 0);
  });
  const out = document.createElement("canvas");
  out.width = el.videoWidth || el.naturalWidth || el.width;
  out.height = el.videoHeight || el.naturalHeight || el.height;
  const dest = out.getContext("2d");
  if (maskOnly) {
    dest.fillStyle = "black";
    dest.fillRect(0, 0, out.width, out.height);
    dest.globalCompositeOperation = "source-over";
    const m = temp.getContext("2d");
    m.globalCompositeOperation = "source-in";
    m.fillStyle = "white";
    m.fillRect(0, 0, 256, 256);
    dest.drawImage(temp, 0, 0, out.width, out.height);
    return out;
  }
  dest.drawImage(el, 0, 0);
  dest.globalCompositeOperation = "destination-in";
  dest.drawImage(temp, 0, 0, out.width, out.height);
  return out;
}
async function cutout() {
  const c = current();
  if (!["video", "image"].includes(c?.kind))
    throw Error("Select a photo or video");
  if (!c.cutout) {
    toast("Loading the portrait model…");
    await portraitModel();
  }
  edit(() => (c.cutout = !c.cutout));
  toast(c.cutout ? "Portrait cutout on" : "Portrait cutout off");
}
