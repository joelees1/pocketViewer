const $ = (id) => document.getElementById(id),
  c = $("c"),
  g = c.getContext("2d", { willReadFrequently: true }),
  key = window.POCKET_CONFIG?.key || "@KEY@",
  demo = key.startsWith("@"),
  note = (t) => ($("msg").textContent = t);
g.scale(3, 3);
g.imageSmoothingQuality = "high";
const down = document.createElement("canvas");
down.width = 320;
down.height = 170;
const dg = down.getContext("2d", { willReadFrequently: true });
dg.imageSmoothingQuality = "high";
const canvas = () => {
  let a = document.createElement("canvas");
  a.width = 960;
  a.height = 510;
  a.getContext("2d").scale(3, 3);
  return a;
};
let mode,
  photo = null,
  clip = [],
  drawing = canvas(),
  selected = -1,
  items = [],
  busy = false,
  loading = false;
const modes = ["Loops", "Text", "Media", "Draw", "Saved"];
const themes = ["Marquee", "Bounce"];
let theme = "Marquee",
  prefs2 = {};
try {
  prefs2 = JSON.parse(localStorage.getItem("myDesign") || "{}");
} catch {}
function choose(t) {
  theme = t;
  $("motion").parentElement.parentElement.hidden = t != "Marquee";
  $("controls").innerHTML = '<div id="options"></div><div class="grid"></div>';
  let grid = $("controls").lastChild;
  for (let n of themes) {
    let b = document.createElement("button");
    b.textContent = n;
    b.className = t == n ? "on" : "";
    b.onclick = () => choose(n);
    grid.append(b);
  }
  let box = $("options");
  box.innerHTML =
    {
      Marquee:
        '<label>Scrolling message<input id="say" maxlength=100></label><div class=row><select aria-label="Message" id="phrases"><option value="">Quick messages</option><option>do not disturb ✦</option><option>I AM ONLINE ♥</option><option>ask me about my hair clip</option></select><select aria-label="Speed" id="speed"><option value=45>Slow</option><option value=80>Medium</option><option value=125>Fast</option></select></div>',
    }[t] || "";
  let defaults = { say: "hello, world! ♥", speed: "80" };
  for (let el of box.querySelectorAll("input,select")) {
    if (el.id == "phrases") {
      el.onchange = () => {
        if (el.value) {
          $("say").value = el.value;
          $("say").oninput();
        }
      };
      continue;
    }
    el.value = prefs2[el.id] ?? defaults[el.id];
    el.oninput = () => {
      prefs2[el.id] = el.value;
      try {
        localStorage.setItem("myDesign", JSON.stringify(prefs2));
      } catch {}
      render(0);
    };
  }
  if (t == "Marquee") {
    box.insertAdjacentHTML(
      "beforeend",
      '<label class="pick">＋ Add a background photo<input hidden type=file accept="image/*" id=wall></label><button id=resetPhoto>Remove photo</button>',
    );
    const reflect = () => {
      $("resetPhoto").hidden = !backdrop;
      $("motion").parentElement.parentElement.hidden = !!backdrop;
      render(0);
    };
    $("resetPhoto").onclick = () => {
      backdrop = null;
      $("wall").value = "";
      reflect();
    };
    $("wall").onchange = async () => {
      let file = $("wall").files[0];
      if (!file || loading) return;
      let url = URL.createObjectURL(file),
        img = new Image();
      loading = true;
      try {
        img.src = url;
        await img.decode();
        backdrop = canvas();
        place(
          backdrop.getContext("2d"),
          img,
          img.width,
          img.height,
          true,
          0.5,
          0.5,
        );
        reflect();
        note("Photo added.");
      } catch {
        note("Try a JPEG or PNG.");
      } finally {
        URL.revokeObjectURL(url);
        loading = false;
      }
    };
    reflect();
  }
  render(0);
}
function rect(x, y, w, h, c) {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}
function oval(x, y, w, h, c) {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, 7);
  g.fill();
}
function poly(c, ...p) {
  g.fillStyle = c;
  g.beginPath();
  for (let j = 0; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]);
  g.closePath();
  g.fill();
}
function word(s, x, y, size, color, width = 315, font = "system-ui") {
  g.font = "900 " + size + "px " + font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = color;
  g.fillText(s, x, y, width);
}
const triangle = (t) => 1 - Math.abs(2 * (t % 1) - 1);
// Keep the same tracking even on Safari versions without canvas letterSpacing.
const splitGlyphs =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;
function softLine(str, size) {
  const font = "bold " + size + "px Arial, Helvetica, sans-serif";
  g.save();
  g.font = font;
  let glyphs = splitGlyphs
    ? Array.from(splitGlyphs.segment(str), (p) => p.segment)
    : Array.from(str);
  let width = 0;
  let runs = glyphs.map((ch) => {
    let x = width;
    width += g.measureText(ch).width - (ch === " " ? 0 : 0.056 * size);
    return [ch, x];
  });
  g.restore();
  return { font, runs, width: width + 0.056 * size, size };
}
function softDraw(line, x, y, limit, center) {
  let { font, runs, width, size } = line;
  g.save();
  g.font = font;
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.translate(x, y);
  let scale = Math.min(1, limit / width);
  g.scale(scale, scale);
  if (center) g.translate(-width / 2, 0);
  g.lineJoin = "round";
  g.lineWidth = size * 0.027;
  g.strokeStyle = g.fillStyle;
  for (let [ch, at] of runs) {
    if (/^[a-zA-Z0-9.,!?]+$/.test(ch)) g.strokeText(ch, at, 0);
    g.fillText(ch, at, 0);
  }
  g.restore();
}
let backdrop = null;
function photoBase() {
  g.drawImage(backdrop, 0, 0, 320, 170);
  rect(0, 0, 320, 170, "#03071155");
}
function photoWords(offset) {
  let line = softLine($("say").value || "♥", 56);
  g.fillStyle = "#fff";
  for (let j = 0; j < 2; j++)
    softDraw(line, 160 - offset + 320 * j, 85, 286, true);
}
let cachedLine;
function marquee() {
  let str = $("say").value || "♥";
  if (cachedLine?.str !== str) cachedLine = { str, ...softLine(str, 66) };
  return [
    cachedLine,
    Math.min(2560, Math.ceil((cachedLine.width + 60) / 320) * 320),
  ];
}
function strip(x) {
  let [line, w] = marquee();
  g.fillStyle = $("ink").value;
  for (let n = 0; n < 2; n++) softDraw(line, n * w - x + 28, 85, w - 56, false);
}
function scene(i, a) {
  let f = i / 24,
    si = Math.sin(a),
    white = "#fff6dc",
    pink = "#ff6996",
    gold = "#ffdc61",
    mint = "#6affbd",
    night = "#090c20";
  if (theme == "Marquee") {
    if (backdrop) {
      photoBase();
      photoWords(
        Math.floor((performance.now() * Number($("speed").value)) / 1000) % 320,
      );
      return;
    }
    let w = marquee()[1];
    strip(
      Math.floor((performance.now() * Number($("speed").value)) / 1000) % w,
    );
  } else if (theme == "Bounce") {
    rect(0, 0, 320, 170, "#020205");
    let x = 218 * triangle(f),
      y = 116 * triangle(f * 2 + 0.25),
      cl = [mint, pink, gold, "#8973ff", "#47ceff", "#ff7244"][
        [0, 3, 9, 12, 15, 21].filter((k) => i >= k).length - 1
      ];
    g.save();
    g.translate(x + 51, y + 25);
    g.transform(1, 0, -0.25, 1, 0, 0);
    word("HI!", 0, -5, 42, cl, 94, "Arial");
    oval(0, 19, 46, 7, cl);
    oval(0, 19, 10, 2.6, "black");
    g.restore();
  }
}

function tab(name) {
  if (loading) return;
  mode = name;
  $("tabs").innerHTML = modes
    .map(
      (n) =>
        '<button class="' + (n == mode ? "on" : "") + '">' + n + "</button>",
    )
    .join("");
  for (let b of $("tabs").children) b.onclick = () => tab(b.textContent);
  $("controls").innerHTML = {
    Loops: "",
    Text: '<textarea id=words rows=2 maxlength=120 aria-label="Message">hello, world!</textarea><div class=row><select id=font aria-label=Typeface><option value="round">Soft Bold</option><option value="system-ui">System</option><option>monospace</option><option>serif</option></select><label>Size<input id=size type=range min=10 max=120 value=54></label></div>',
    Media:
      '<label class=pick>＋ Choose photo or video<input hidden type=file accept="image/*,video/*" id=file></label><div class=row><button id=fit>Fit</button><button id=fill class=on>Fill</button></div><div class=row><label>Left / right<input id=x type=range value=50></label><label>Up / down<input id=y type=range value=50></label></div><p>Up to 3 seconds become a silent 24-frame, 3-second loop. Choose a photo for adjustable cropping.</p>',
    Draw: "<div class=row><label>Brush size<input type=range id=brush min=1 max=32 value=7></label><button id=clear>Clear</button></div><p>Draw directly on the display preview.</p>",
    Saved:
      "<p>Tap a saved screen below. Each save captures one still frame. Slides play in the order saved.</p>",
  }[mode];
  $("motion").value = "Still";
  $("motion").disabled = mode == "Loops";
  c.style.touchAction = mode == "Draw" ? "none" : "auto";
  if (mode == "Loops") choose(theme);
  else $("motion").parentElement.parentElement.hidden = false;
  if (mode == "Draw") $("clear").onclick = () => (drawing = canvas());
  if (mode == "Media") {
    $("file").onchange = loadMedia;
    for (let id of ["fit", "fill"])
      $(id).onclick = () => {
        $("fit").className = id == "fit" ? "on" : "";
        $("fill").className = id == "fill" ? "on" : "";
      };
  }
}
function place(ctx, img, w, h, fill, x, y) {
  let s = (fill ? Math.max : Math.min)(320 / w, 170 / h);
  ctx.drawImage(img, (320 - w * s) * x, (170 - h * s) * y, w * s, h * s);
}
const waitFor = (el, event) =>
  new Promise((resolve, reject) => {
    let t = setTimeout(() => reject(Error()), 12000);
    el["on" + event] = () => {
      clearTimeout(t);
      resolve();
    };
    el.onerror = () => {
      clearTimeout(t);
      reject(Error());
    };
  });
async function loadMedia() {
  let f = $("file").files[0];
  if (!f || loading) return;
  photo = null;
  clip = [];
  loading = true;
  note("Preparing media…");
  let url = URL.createObjectURL(f);
  try {
    if (f.type.startsWith("video/")) {
      let v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.preload = "auto";
      let ready = waitFor(v, "loadeddata");
      v.src = url;
      v.load();
      await ready;
      let frames = [];
      for (let i = 0; i < 24; i++) {
        let t = (Math.min(3, v.duration) * i) / 24;
        if (t !== v.currentTime) {
          let done = waitFor(v, "seeked");
          v.currentTime = t;
          await done;
        }
        let a = canvas();
        place(
          a.getContext("2d"),
          v,
          v.videoWidth,
          v.videoHeight,
          true,
          0.5,
          0.5,
        );
        frames.push(a);
      }
      clip = frames;
      photo = null;
      v.removeAttribute("src");
      v.load();
    } else {
      let im = new Image();
      im.src = url;
      await im.decode();
      photo = im;
      clip = [];
    }
    note("Ready to send");
  } catch {
    note("Could not read media. Try a JPEG or short MP4.");
  } finally {
    URL.revokeObjectURL(url);
    loading = false;
  }
}
let last = null;
function point(e) {
  let r = c.getBoundingClientRect();
  return [
    ((e.clientX - r.left) * 320) / r.width,
    ((e.clientY - r.top) * 170) / r.height,
  ];
}
c.onpointerdown = (e) => {
  if (mode != "Draw") return;
  c.setPointerCapture(e.pointerId);
  last = point(e);
  c.onpointermove(e);
};
c.onpointermove = (e) => {
  if (!last || mode != "Draw") return;
  let k = drawing.getContext("2d"),
    p = point(e);
  k.lineCap = "round";
  k.lineWidth = +$("brush").value;
  k.strokeStyle = $("ink").value;
  k.beginPath();
  k.moveTo(...last);
  k.lineTo(p[0] + 0.01, p[1]);
  k.stroke();
  last = p;
};
c.onlostpointercapture = () => (last = null);
function render(i) {
  let a = (i * Math.PI) / 12,
    ink = $("ink").value,
    bg = $("bg").value,
    m = $("motion").value;
  g.fillStyle = bg;
  g.fillRect(0, 0, 320, 170);
  g.fillStyle = ink;
  g.save();
  if (m == "Float") g.translate(0, Math.round(Math.sin(a) * 10));
  if (m == "Blink" && i >= 12) g.globalAlpha = 0.25;
  if (m == "Scroll") g.translate(-Math.round((i * 320) / 24), 0);
  for (let repeat = 0; repeat < (m == "Scroll" ? 2 : 1); repeat++) {
    if (mode == "Loops") {
      scene(i, a);
      g.restore();
      return;
    } else if (mode == "Text") {
      let lines = $("words").value.split("\n"),
        size = Math.min(+$("size").value, 145 / lines.length);
      if ($("font").value == "round") {
        lines.forEach((s, j) =>
          softDraw(
            softLine(s, size),
            160,
            85 + (j - (lines.length - 1) / 2) * size,
            306,
            true,
          ),
        );
      } else {
        g.font = "800 " + size + "px " + $("font").value;
        g.textAlign = "center";
        g.textBaseline = "middle";
        lines.forEach((s, j) =>
          g.fillText(s, 160, 85 + (j - (lines.length - 1) / 2) * size, 306),
        );
      }
    } else if (mode == "Draw") g.drawImage(drawing, 0, 0, 320, 170);
    else if (mode == "Saved" && items[selected])
      g.drawImage(items[selected], 0, 0, 320, 170);
    else if (mode == "Media" && photo)
      place(
        g,
        photo,
        photo.width,
        photo.height,
        $("fill").className == "on",
        $("x").value / 100,
        $("y").value / 100,
      );
    else if (mode == "Media" && clip.length)
      g.drawImage(clip[i], 0, 0, 320, 170);
    else {
      g.font = "bold 18px system-ui";
      g.textAlign = "center";
      g.fillText(
        mode == "Saved" ? "Choose a saved screen" : "Choose a photo or video",
        160,
        85,
      );
    }
    g.translate(320, 0);
  }
  g.restore();
}
function shelf(write = true) {
  $("shelf").replaceChildren();
  items.forEach((im, j) => {
    let b = document.createElement("button");
    b.className = j === selected ? "chosen" : "";
    b.append(im);
    im.alt = "Screen " + (j + 1);
    b.onclick = () => {
      selected = j;
      tab("Saved");
      shelf(false);
    };
    $("shelf").append(b);
  });
  $("hint").hidden = items.length > 0;
  $("actions").hidden = !items.length;
  $("remove").disabled = selected < 0;
  if (write)
    try {
      localStorage.setItem(
        "studio1",
        JSON.stringify(items.map((im) => im.src)),
      );
    } catch {
      note("Storage full. Changes only last this session.");
    }
}
function ready() {
  if (
    loading ||
    (mode == "Media" && !photo && !clip.length) ||
    (mode == "Saved" && !items[selected])
  ) {
    note("Choose a screen or wait for media to load.");
    return false;
  }
  return true;
}
$("save").onclick = () => {
  if (!ready()) return;
  if (mode != "Loops") render(Math.floor(performance.now() / 125) % 24);
  if (items.length >= 24)
    return note("24 screens saved. Remove one to make room.");
  let im = new Image();
  im.src = c.toDataURL("image/jpeg", 0.92);
  selected = items.push(im) - 1;
  note("Still saved to My screens");
  shelf();
};
$("remove").onclick = () => {
  if (selected >= 0) {
    items.splice(selected, 1);
    selected = items.length - 1;
    shelf();
  }
};
function pack() {
  dg.drawImage(c, 0, 0, 320, 170);
  let p = dg.getImageData(0, 0, 320, 170).data,
    out = new Uint16Array(54400),
    flip = $("flip").checked;
  for (let i = 0; i < 54400; i++) {
    let j = i * 4,
      d = (319 - (i % 320)) * 170 + Math.floor(i / 320);
    out[flip ? 54399 - d : d] =
      ((p[j] >> 3) << 11) | ((p[j + 1] >> 2) << 5) | (p[j + 2] >> 3);
  }
  return out;
}
async function post(url, body, success) {
  if (demo) return note("Preview only");
  if (busy) return;
  busy = true;
  note("Sending…");
  $("send").disabled = true;
  let ctrl = new AbortController(),
    t = setTimeout(() => ctrl.abort(), 60000);
  try {
    let r = await fetch(url, {
      method: "POST",
      headers: { "X-Pocket": key },
      body,
      signal: ctrl.signal,
    });
    if (!r.ok || (await r.text()) != "ok") throw Error();
    note(success);
  } catch {
    note("Send failed. Check Pocket Studio Wi-Fi and reload.");
  } finally {
    clearTimeout(t);
    busy = false;
    $("send").disabled = false;
  }
}
function send(slides) {
  if (busy || loading || (!slides && !ready())) return;
  if (slides && (!items.length || items.some((im) => !im.naturalWidth)))
    return note("Wait for saved images to load before sending.");
  let frames = [],
    ticker = !slides && mode == "Loops" && theme == "Marquee";
  if (ticker && backdrop) {
    photoBase();
    frames.push(pack());
    rect(0, 0, 320, 170, "black");
    photoWords(0);
    frames.push(pack());
    render(0);
  } else if (ticker) {
    let w = marquee()[1];
    for (let x = 0; x < w; x += 320) {
      rect(0, 0, 320, 170, $("bg").value);
      strip(x);
      frames.push(pack());
    }
  } else if (slides) {
    for (let im of items) {
      g.drawImage(im, 0, 0, 320, 170);
      frames.push(pack());
    }
  } else {
    let n =
      mode == "Loops" ||
      (mode == "Media" && clip.length) ||
      $("motion").value != "Still"
        ? 24
        : 1;
    for (let j = 0; j < n; j++) {
      render(j);
      frames.push(pack());
    }
  }
  let data = new FormData();
  data.append(
    "screen",
    new Blob(frames, { type: "application/octet-stream" }),
    "screen.bin",
  );
  post(
    "/frame?color=565&" +
      (ticker
        ? (backdrop ? "overlay=1&" : "") +
          "scroll=" +
          $("speed").value +
          "&reverse=" +
          Number($("flip").checked) +
          "&"
        : "") +
      "ms=" +
      (slides ? $("delay").value : 125),
    data,
    "Playing on your LILYGO · You can lock your phone",
  );
}
$("send").onclick = () => send(false);
$("play").onclick = () => send(true);
$("light").onchange = () =>
  post("/light?value=" + $("light").value, null, "Brightness updated");
$("homeBtn").onclick = () => post("/home", null, "Connection screen shown");
try {
  items = JSON.parse(localStorage.getItem("studio1") || "[]").map((src) => {
    let im = new Image();
    im.src = src;
    return im;
  });
  selected = items.length - 1;
} catch {}
tab(location.hash == "#text" ? "Text" : "Loops");
shelf(false);
render(0);
let prev = -1;
function animate(t) {
  let tick = Math.floor(t / 125);
  if (prev != tick || mode == "Loops") {
    render(tick % 24);
    prev = tick;
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
if (!demo) $("state").textContent = "S3 · Wi-Fi";
note(demo ? "Preview only · 320 × 170" : "Ready · 320 × 170");
