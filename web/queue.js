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
    : jobs.filter((j) => j.output).length + " ready";
  b.onclick = queuePanel;
}
function enqueue(settings) {
  if (!project.clips.length) return toast("Add clips first");
  if (jobs.length >= 5) return toast("Remove a job first");
  jobs.push({ snapshot: structuredClone(project), settings, state: "Waiting" });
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
    '<p>Keep the app open. Save finished videos before closing. Jobs use the edit captured when added.</p><div class="row"><button id="background">Continue editing</button><button id="holdRender"></button></div><button id="holdQueue" class="wide"></button><div id="jobs"></div>',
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
    if (job.state === "Cancelled" || job.state.startsWith("Failed"))
      button("Retry", () => {
        job.state = "Waiting";
        advanceQueue();
        paintQueue();
      });
    if (job.output)
      button("Insert", () => insertRender(job).catch((e) => toast(e.message)));
    if (job.output)
      button("Save", () => download(job.output, job.snapshot.name + ".mp4"));
    button(job === activeJob ? "Cancel" : "Remove", () => {
      if (job === activeJob) job.cancel();
      else jobs.splice(jobs.indexOf(job), 1);
      paintQueue();
    });
    el.append(row);
  }
}
