// SPDX-License-Identifier: GPL-3.0-or-later
const batchFrame = window !== top && location.hash === "#batch";
const jobs = [];
let activeJob,
  queuePaused = false;
async function runSnapshot(snapshot, settings, report) {
  db = await request(indexedDB.open("omega-motion", 1));
  await activate(structuredClone(snapshot));
  if (project.assets.some((id) => !assets.has(id)))
    throw Error("Missing media");
  return offlineExport(...settings, report);
}
function queueBadge() {
  const b = $("#renderBadge");
  b.hidden = !jobs.length;
  b.textContent = activeJob
    ? activeJob.held
      ? "Paused"
      : activeJob.state
    : jobs.some((j) => j.state === "Interrupted")
      ? "Retry exports"
      : jobs.filter((j) => j.output).length + " ready";
  b.onclick = queuePanel;
}
function enqueue(settings) {
  if (!project.clips.length) return toast("Add clips first");
  if (jobs.length >= 5) return toast("Remove a job first");
  const job = {
    id: uid(),
    created: Date.now(),
    snapshot: structuredClone(project),
    settings,
    state: "Waiting",
  };
  jobs.push(job);
  rememberJob(job);
  advanceQueue();
  queuePanel();
}
function advanceQueue() {
  if (activeJob || queuePaused) return;
  const job = jobs.find((j) => j.state === "Waiting");
  if (!job) return;
  activeJob = job;
  job.held = false;
  job.state = "Starting";
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.title = "Video renderer";
  frame.src = "index.html#batch";
  const attempt = (job.attempt = uid());
  job.cancel = () => finish("Cancelled");
  function finish(state) {
    if (activeJob !== job || job.attempt !== attempt) return;
    frame.remove();
    job.state = state;
    if (state === "Ready" || state === "Cancelled") rememberJob(job, true);
    job.resume?.();
    job.resume = null;
    activeJob = null;
    advanceQueue();
    queueBadge();
    if ($("#jobs")) paintQueue();
  }
  frame.onload = async () => {
    try {
      const output = await frame.contentWindow.runSnapshot(
        job.snapshot,
        job.settings,
        async (state) => {
          if (activeJob !== job || job.attempt !== attempt) return;
          job.state = state;
          queueBadge();
          if ($("#jobs") && $("#modal").open) paintQueue();
          if (job.held) await new Promise((resolve) => (job.resume = resolve));
          else if (playing)
            await new Promise((resolve) => setTimeout(resolve, 45));
        },
      );
      if (activeJob !== job || job.attempt !== attempt) return;
      if (!output) throw Error("Export interrupted");
      job.output = output;
      finish("Ready");
      toast("Export ready · Tools → Render queue");
    } catch (e) {
      finish("Failed · " + e.message);
    }
  };
  document.body.append(frame);
}
function queuePanel() {
  modal(
    "Render queue",
    '<p>Interrupted jobs can restart from the beginning using the queued edit and local originals. Retry lighter caps output at 540p, 30 fps and 3 Mbps. Save finished videos before closing.</p><div class="row"><button id="background">Continue editing</button><button id="holdRender"></button></div><button id="holdQueue" class="wide"></button><div id="jobs"></div>',
  );
  paintQueue();
}
function paintQueue() {
  queueBadge();
  $("#background").onclick = () => $("#modal").close();
  const hold = $("#holdRender");
  hold.hidden = !activeJob;
  hold.textContent = activeJob?.held
    ? "Resume render"
    : "Pause at frame checkpoint";
  hold.onclick = () => {
    activeJob.held = !activeJob.held;
    if (!activeJob.held) {
      activeJob.resume?.();
      activeJob.resume = null;
    }
    paintQueue();
  };
  const toggle = $("#holdQueue");
  toggle.textContent = queuePaused
    ? "Resume queue"
    : activeJob
      ? "Pause after current job"
      : "Pause queue";
  toggle.onclick = () => {
    queuePaused = !queuePaused;
    advanceQueue();
    paintQueue();
  };
  const el = $("#jobs");
  el.replaceChildren();
  if (!jobs.length)
    el.textContent = "Choose Export → Queue MP4 to add an edit.";
  for (const job of jobs) {
    const row = document.createElement("div");
    row.className = "row";
    const label = document.createElement("span");
    label.className = "grow";
    label.textContent =
      job.snapshot.name + " · " + job.settings[0] + "p · " + job.state;
    row.append(label);
    function button(name, fn) {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = fn;
      row.append(b);
    }
    if (
      job.state === "Waiting" &&
      jobs.find((j) => j.state === "Waiting") !== job
    )
      button("Run next", () => {
        jobs.splice(jobs.indexOf(job), 1);
        jobs.splice(
          jobs.findIndex((j) => j.state === "Waiting"),
          0,
          job,
        );
        paintQueue();
      });
    if (
      job.state === "Interrupted" ||
      job.state === "Cancelled" ||
      job.state.startsWith("Failed")
    ) {
      button("Retry", () => {
        rememberJob(job);
        job.state = "Waiting";
        advanceQueue();
        paintQueue();
      });
      if (
        job.settings[0] > 540 ||
        job.settings[1] > 30 ||
        job.settings[2] > 3000000
      )
        button("Retry lighter", () => {
          job.settings = job.settings.map((v, i) =>
            Math.min(v, [540, 30, 3000000][i]),
          );
          rememberJob(job);
          job.state = "Waiting";
          advanceQueue();
          paintQueue();
        });
    }
    if (job.output)
      button("Insert", () => insertRender(job).catch((e) => toast(e.message)));
    if (job.output)
      button("Save", () => download(job.output, job.snapshot.name + ".mp4"));
    button(job === activeJob ? "Cancel" : "Remove", () => {
      if (job === activeJob) job.cancel();
      else {
        rememberJob(job, true);
        jobs.splice(jobs.indexOf(job), 1);
      }
      paintQueue();
    });
    el.append(row);
  }
}

// Keep the render recipe separate from project saves and large output blobs.
let queueDB;
function queueStore() {
  if (!queueDB) {
    const open = indexedDB.open("omega-motion-queue", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("jobs");
    queueDB = request(open);
  }
  return queueDB;
}
async function rememberJob(job, remove = false) {
  try {
    const database = await queueStore();
    const table = database.transaction("jobs", "readwrite").objectStore("jobs");
    const { id, snapshot, settings, created } = job;
    if (remove) table.delete(id);
    else table.put({ id, snapshot, settings, created }, id);
    await new Promise((resolve, reject) => {
      table.transaction.oncomplete = resolve;
      table.transaction.onabort = reject;
    });
  } catch {
    toast("Queue storage unavailable. Keep this window open.");
  }
}
async function recoverQueue() {
  try {
    const database = await queueStore();
    const saved = await request(
      database.transaction("jobs").objectStore("jobs").getAll(),
    );
    for (const job of saved.sort((a, b) => a.created - b.created)) {
      if (
        !restorable(job.snapshot) ||
        !Array.isArray(job.settings) ||
        jobs.some((j) => j.id === job.id)
      )
        continue;
      jobs.push({ ...job, state: "Interrupted" });
    }
    if (jobs.length) {
      queueBadge();
      toast("Saved exports available in Deliver → Queue");
    }
  } catch {
    toast("Could not restore the render queue");
  }
}
