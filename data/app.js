const $ = (id) => document.getElementById(id),
  c = $("c"),
  g = c.getContext("2d", { willReadFrequently: true }),
  key = window.POCKET_CONFIG?.key || "@KEY@",
  demo = key.startsWith("@"),
  note = (text) => {
    const [title, ...details] = text.split(". ");
    $("msg-title").textContent = title.replace(/\.$/, "");
    $("msg-detail").textContent = details.join(". ");
    $("msg").classList.toggle(
      "is-info",
      !/\b(failed|could not|storage full|unable)\b/i.test(text),
    );
    $("msg").hidden = !text;
  };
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
let mode = "Krillion",
  activePrimary = "Krillion",
  marqueeMode = "Text",
  photo = null,
  clip = [],
  drawing = canvas(),
  selected = -1,
  items = [],
  busy = false,
  loading = false;
const primaryModes = ["Krillion", "Marquee", "Bounce", "Saved"];
const contentModes = [
  ["Text", "Text"],
  ["Draw", "Draw"],
];
let theme = "Marquee",
  prefs2 = {};
try {
  prefs2 = JSON.parse(localStorage.getItem("myDesign") || "{}");
} catch {}
function persistPreference(id, value) {
  prefs2[id] = value;
  try {
    localStorage.setItem("myDesign", JSON.stringify(prefs2));
  } catch {}
}
function editorSections() {
  if (activePrimary == "Krillion") {
    return `
      <section class="editor-section">
        <h2>Result</h2>
        <div class="field-grid">
          <label class="field">
            <span>Dive #</span>
            <input id="krillion-dive" type="number" min="1" max="999999" step="1" inputmode="numeric" aria-label="Dive number" />
          </label>
          <label class="field">
            <span>Points</span>
            <input id="krillion-points" type="number" min="0" max="701" step="5" inputmode="numeric" aria-label="Points" />
          </label>
          <label class="field">
            <span>Better than %</span>
            <input id="krillion-percent" type="number" min="0" max="100" step="1" inputmode="numeric" aria-label="Better than percentage" />
          </label>
        </div>
      </section>`;
  }

  let message = "";
  if (activePrimary == "Marquee" && mode == "Text") {
    message = `
      <section class="editor-section">
        <h2>Message</h2>
        <label class="field">
          <span>Text</span>
          <input id="words" maxlength="120" aria-label="Message" />
        </label>
        <div class="field-grid">
          <label class="field">
            <span>Text size</span>
            <select id="size" aria-label="Text size">
              <option value="36">Small</option>
              <option value="54">Medium</option>
              <option value="78">Large</option>
              <option value="104">Extra large</option>
            </select>
          </label>
          <label class="field">
            <span>Typeface</span>
            <select id="font" aria-label="Typeface">
              <option value="round">Soft Bold</option>
              <option value="system-ui">System</option>
              <option value="monospace">Monospace</option>
              <option value="serif">Serif</option>
              <option value="VT323">Krillion</option>
            </select>
          </label>
        </div>
      </section>`;
  } else if (activePrimary == "Bounce") {
    message = `
      <section class="editor-section">
        <h2>Bounce</h2>
        <label class="field">
          <span>Text</span>
          <input id="bounce-text" maxlength="15" aria-label="Bounce text" />
        </label>
        <label class="field">
          <span>Speed</span>
          <select id="bounce-speed" aria-label="Bounce speed">
            <option value="10000">Slow</option>
            <option value="6000">Normal</option>
            <option value="3000">Fast</option>
          </select>
        </label>
      </section>`;
  } else if (activePrimary == "Marquee" && mode == "Draw") {
    message = `
      <section class="editor-section">
        <h2>Drawing</h2>
        <div class="field-grid">
          <label class="field">
            <span>Brush size</span>
            <input type="range" id="brush" min="1" max="32" value="7" />
          </label>
          <button id="clear" class="button-secondary" type="button">Clear</button>
        </div>
        <p class="helper-text">Draw directly on the display preview.</p>
      </section>`;
  } else if (activePrimary == "Saved") {
    message =
      '<p class="helper-text">Choose a saved screen below or save the current design.</p>';
  }

  let mediaSection = "";
  if (activePrimary == "Marquee" && (photo || clip.length)) {
    mediaSection = `
      <div class="section-divider"></div>
      <section class="editor-section">
        <h2>Media</h2>
        <div class="field-grid">
          <button id="fit" class="button-secondary" type="button">Fit</button>
          <button id="fill" class="button-secondary" type="button">Fill</button>
        </div>
        <div class="field-grid">
          <label class="field">
            <span>Left / right</span>
            <input id="x" type="range" min="0" max="100" value="50" />
          </label>
          <label class="field">
            <span>Up / down</span>
            <input id="y" type="range" min="0" max="100" value="50" />
          </label>
        </div>
        <label class="check-field">
          <input id="show-overlay" type="checkbox" checked />
          <span>Show text over media</span>
        </label>
        ${
          mode == "Text"
            ? ""
            : `
              <label class="field">
                <span>Overlay text</span>
                <input id="words" maxlength="120" aria-label="Overlay text" />
              </label>
              <div class="field-grid">
                <label class="field">
                  <span>Text size</span>
                  <select id="size" aria-label="Overlay text size">
                    <option value="36">Small</option>
                    <option value="54">Medium</option>
                    <option value="78">Large</option>
                    <option value="104">Extra large</option>
                  </select>
                </label>
                <label class="field">
                  <span>Typeface</span>
                  <select id="font" aria-label="Overlay typeface">
                    <option value="round">Soft Bold</option>
                    <option value="system-ui">System</option>
                    <option value="monospace">Monospace</option>
                    <option value="serif">Serif</option>
                    <option value="VT323">Krillion</option>
                  </select>
                </label>
              </div>`
        }
        <p class="helper-text">Videos become silent 24-frame loops up to 3 seconds.</p>
        <button id="removeMedia" class="button-tertiary" type="button">Remove media</button>
      </section>`;
  }

  return `
    ${message}
    ${message && !mediaSection ? '<div class="section-divider"></div>' : ""}
    ${mediaSection}
    ${mediaSection ? '<div class="section-divider"></div>' : ""}
    ${
      activePrimary != "Bounce"
        ? `<section class="editor-section">
            <h2>Playback</h2>
            <label class="field">
              <span>Motion</span>
              <select id="motion" aria-label="Motion">
                <option>Still</option>
                <option>Float</option>
                <option>Scroll</option>
                <option>Blink</option>
              </select>
            </label>
            ${
              activePrimary == "Marquee" &&
              mode == "Text" &&
              prefs2.motion == "Scroll"
                ? `<label class="field">
                    <span>Scroll speed</span>
                    <select id="speed" aria-label="Scroll speed">
                      <option value="45">Slow</option>
                      <option value="80">Medium</option>
                      <option value="125">Fast</option>
                    </select>
                  </label>`
                : ""
            }
          </section>
          <div class="section-divider"></div>`
        : ""
    }
    ${
      activePrimary != "Bounce"
        ? `<section class="editor-section">
            <h2>Appearance</h2>
            <div class="field-grid">
              <label class="field">
                <span>Ink</span>
                <span class="color-control">
                  <input type="color" id="ink" value="#ffe7b0" />
                  <output id="ink-value" for="ink">#FFE7B0</output>
                </span>
              </label>
              <label class="field">
                <span>Background</span>
                <span class="color-control">
                  <input type="color" id="bg" value="#3822a4" />
                  <output id="bg-value" for="bg">#3822A4</output>
                </span>
              </label>
            </div>
            ${
              activePrimary == "Marquee"
                ? `<label class="photo-upload">
                    <img src="/assets/photo.svg" alt="" />
                    <span>${photo || clip.length ? "Replace photo or video" : "Add a photo or video"}</span>
                    <input hidden type="file" accept="image/*,video/*" id="wall" />
                  </label>`
                : ""
            }
          </section>`
        : ""
    }
  `;
}
function renderEditor() {
  $("tabs").innerHTML = primaryModes
    .map(
      (name) =>
        `<button type="button" role="tab" aria-selected="${name == activePrimary}" data-primary="${name}">${name}</button>`,
    )
    .join("");
  for (let button of $("tabs").children)
    button.onclick = () => selectPrimary(button.dataset.primary);

  $("subtabs").hidden = activePrimary != "Marquee";
  $("subtabs").innerHTML =
    activePrimary == "Marquee"
      ? contentModes
          .map(
            ([id, label]) =>
              `<button type="button" role="tab" aria-selected="${id == mode}" data-mode="${id}">${label}</button>`,
          )
          .join("")
      : "";
  for (let button of $("subtabs").children)
    button.onclick = () => selectContentMode(button.dataset.mode);

  $("controls").innerHTML = editorSections();
  wireEditorControls();
}
function selectPrimary(name) {
  if (loading) return;
  activePrimary = name;
  if (name == "Marquee") {
    mode = marqueeMode;
    theme = "Marquee";
  } else if (name == "Bounce") {
    mode = "Loops";
    theme = "Bounce";
  } else if (name == "Krillion") {
    mode = "Krillion";
    theme = "Krillion";
  } else {
    mode = "Saved";
  }
  renderEditor();
  c.style.touchAction = mode == "Draw" ? "none" : "auto";
  render(0);
}
function selectContentMode(name) {
  if (loading) return;
  activePrimary = "Marquee";
  marqueeMode = name;
  mode = name;
  theme = "Marquee";
  renderEditor();
  c.style.touchAction = mode == "Draw" ? "none" : "auto";
  render(0);
}
function wireEditorControls() {
  for (let [id, preference, fallback, min, max] of [
    ["krillion-dive", "krillionDive", "1", 1, 999999],
    ["krillion-points", "krillionPoints", "0", 0, 999999],
    ["krillion-percent", "krillionPercent", "0", 0, 100],
  ]) {
    let element = $(id);
    if (!element) continue;
    element.value = prefs2[preference] ?? fallback;
    element.oninput = () => {
      if (element.value !== "") {
        const value = Number(element.value);
        if (Number.isFinite(value))
          element.value = String(
            Math.min(max, Math.max(min, Math.floor(value))),
          );
      }
      persistPreference(preference, element.value);
      render(0);
    };
  }

  const defaults = {
    speed: "80",
    words: prefs2.say ?? "ask",
    size: "54",
    font: "round",
    ink: "#ffe7b0",
    bg: "#3822a4",
    motion: "Still",
  };
  for (let id of ["speed", "words", "size", "font", "ink", "bg", "motion"]) {
    let element = $(id);
    if (!element) continue;
    element.value = prefs2[id] ?? defaults[id];
    if (id == "ink" || id == "bg")
      $(`${id}-value`).textContent = element.value.toUpperCase();
    element.oninput = () => {
      persistPreference(id, element.value);
      if (id == "words" || id == "size" || id == "font") cachedLine = null;
      if (id == "motion" && activePrimary == "Marquee" && mode == "Text")
        renderEditor();
      if (id == "ink" || id == "bg")
        $(`${id}-value`).textContent = element.value.toUpperCase();
      render(0);
    };
  }
  for (let [id, preference, fallback] of [
    ["bounce-text", "bounceText", "25!"],
    ["bounce-speed", "bounceSpeed", "3000"],
  ]) {
    let element = $(id);
    if (!element) continue;
    element.value = prefs2[preference] ?? fallback;
    element.oninput = () => {
      persistPreference(preference, element.value);
      render(0);
    };
  }
  if ($("motion")) $("motion").disabled = mode == "Loops";
  if ($("show-overlay")) {
    $("show-overlay").checked = prefs2.showOverlay != "false";
    $("show-overlay").onchange = () => {
      persistPreference("showOverlay", String($("show-overlay").checked));
      render(0);
    };
  }
  if ($("wall")) $("wall").onchange = loadMedia;
  if ($("clear"))
    $("clear").onclick = () => {
      drawing = canvas();
      render(0);
    };
  if ($("fit") && $("fill")) {
    let fit = prefs2.fit == "true";
    $("fit").classList.toggle("on", fit);
    $("fill").classList.toggle("on", !fit);
    for (let id of ["fit", "fill"])
      $(id).onclick = () => {
        persistPreference("fit", String(id == "fit"));
        $("fit").classList.toggle("on", id == "fit");
        $("fill").classList.toggle("on", id == "fill");
        render(0);
      };
  }
  for (let id of ["x", "y", "brush"]) {
    if ($(id)) {
      $(id).value = prefs2[id] ?? $(id).value;
      $(id).oninput = () => {
        persistPreference(id, $(id).value);
        render(0);
      };
    }
  }
  if ($("removeMedia"))
    $("removeMedia").onclick = () => {
      photo = null;
      clip = [];
      renderEditor();
      render(0);
    };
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
function drawMarqueeLine(line, x, y, limit, center) {
  if (line.runs) {
    softDraw(line, x, y, limit, center);
    return;
  }
  g.save();
  g.font = line.font;
  g.textAlign = center ? "center" : "left";
  g.textBaseline = "middle";
  g.fillText(line.str, x, y, limit);
  g.restore();
}
function photoWords(offset) {
  let line = marquee()[0];
  g.fillStyle = "#fff";
  for (let j = 0; j < 2; j++)
    drawMarqueeLine(line, 160 - offset + 320 * j, 85, 286, true);
}
let cachedLine;
function marquee() {
  let str = $("words").value || "♥",
    size = Number($("size").value),
    typeface = $("font").value;
  if (
    cachedLine?.str !== str ||
    cachedLine.size !== size ||
    cachedLine.typeface !== typeface
  ) {
    if (typeface == "round") {
      cachedLine = { str, size, typeface, ...softLine(str, size) };
    } else {
      let font = `800 ${size}px ${typeface}`;
      g.save();
      g.font = font;
      let width = g.measureText(str).width;
      g.restore();
      cachedLine = { str, size, typeface, font, width };
    }
  }
  return [
    cachedLine,
    Math.min(2560, Math.ceil((cachedLine.width + 60) / 320) * 320),
  ];
}
function strip(x) {
  let [line, w] = marquee();
  g.fillStyle = $("ink").value;
  for (let n = 0; n < 2; n++)
    drawMarqueeLine(line, n * w - x + 28, 85, w - 56, false);
}
function scene(i, textOffset, animationTime = performance.now()) {
  let f = i / 24,
    pink = "#ff6996",
    gold = "#ffdc61",
    mint = "#6affbd";
  if (theme == "Marquee") {
    if (photo || clip.length) {
      drawMediaFrame(i);
      rect(0, 0, 320, 170, "#03071155");
      if ($("show-overlay").checked)
        photoWords(
          textOffset ??
            Math.floor((performance.now() * Number($("speed").value)) / 1000) %
              320,
        );
      return;
    }
    let w = marquee()[1];
    strip(
      Math.floor((performance.now() * Number($("speed").value)) / 1000) % w,
    );
  } else if (theme == "Bounce") {
    rect(0, 0, 320, 170, "#020205");
    let duration = Number($("bounce-speed")?.value) || 3000,
      phase = (animationTime % duration) / duration,
      text = $("bounce-text")?.value || " ",
      textWidth;
    g.save();
    g.font = "900 42px Arial";
    textWidth = g.measureText(text).width;
    g.restore();
    let size = Math.min(42, (250 * 42) / Math.max(1, textWidth)),
      objectWidth = Math.max(50, Math.min(280, (textWidth * size) / 42 + 24)),
      x = (320 - objectWidth) * triangle(phase),
      y = 120 * triangle(phase * 2 + 0.25),
      cl = [mint, pink, gold, "#8973ff", "#47ceff", "#ff7244"][
        [0, 3, 9, 12, 15, 21].filter((k) => i >= k).length - 1
      ];
    g.save();
    g.translate(x + objectWidth / 2, y + 25);
    g.transform(1, 0, -0.25, 1, 0, 0);
    word(text, 0, -5, size, cl, objectWidth - 16, "Arial");
    oval(0, 19, objectWidth / 2, 7, cl);
    oval(0, 19, 10, 2.6, "black");
    g.restore();
  }
}

const krillionArtwork = {};
const frameDelay = 80;
for (const [name, source] of [
  ["water", "/assets/water-bg.webp"],
  ["logo", "/assets/krillion-logo.png"],
  ["bubble", "/assets/bubble.svg"],
]) {
  const image = new Image();
  image.onload = () => {
    if (activePrimary == "Krillion") render(0);
  };
  image.onerror = () => note(`Could not load Krillion artwork: ${name}.`);
  image.src = source;
  krillionArtwork[name] = image;
}

function drawKrillionText(text, x, y, maxWidth = Infinity) {
  const align = g.textAlign,
    fontSize = Number(g.font.match(/(\d+(?:\.\d+)?)px/)?.[1]) || 0,
    spacing = fontSize * 0.14,
    glyphs = Array.from(text),
    widths = glyphs.map((glyph) => g.measureText(glyph).width),
    width =
      widths.reduce((total, glyphWidth) => total + glyphWidth, 0) +
      spacing * Math.max(0, glyphs.length - 1),
    scale = Math.min(1, maxWidth / width);
  let cursor = align == "center" ? -width / 2 : align == "right" ? -width : 0;

  g.save();
  g.translate(x, y);
  g.scale(scale, 1);
  g.textAlign = "left";
  glyphs.forEach((glyph, index) => {
    g.fillText(glyph, cursor, 0);
    cursor += widths[index] + spacing;
  });
  g.restore();
}

function drawKrillion(frameIndex) {
  const navy = "#04182a",
    cyan = "#4de3ff",
    muted = "#7d93b8",
    red = "#ff5d8f",
    phase = ((frameIndex % 24) * Math.PI * 2) / 24,
    bob = Math.sin(phase) * 5,
    tilt = (Math.sin(phase) * 10 * Math.PI) / 180,
    dive = Math.max(1, Math.floor(Number($("krillion-dive").value) || 0)),
    points = Math.max(0, Math.floor(Number($("krillion-points").value) || 0)),
    percentile = Math.max(
      0,
      Math.min(100, Math.floor(Number($("krillion-percent").value) || 0)),
    );

  const water = krillionArtwork.water;
  if (water?.naturalWidth)
    place(g, water, water.width, water.height, true, 0.5, 0.5);
  else rect(0, 0, 320, 170, navy);
  rect(0, 0, 320, 170, "rgba(4, 24, 42, 0.38)");
  const drawKrill = (x, y, size) => {
    if (!krillionArtwork.logo?.naturalWidth) return;
    g.save();
    g.translate(x + size / 2, y + size / 2 + bob);
    g.rotate(tilt);
    g.drawImage(krillionArtwork.logo, -size / 2, -size / 2, size, size);
    g.restore();
  };

  g.textBaseline = "middle";
  g.textAlign = "left";
  g.font = '400 22px "VT323", monospace';
  g.fillStyle = "#ff5d8f";
  drawKrillionText("KRILLION", 15, 20);
  g.fillStyle = "#4de3ffd9";
  drawKrillionText("KRILLION", 19, 16);
  g.fillStyle = "#fff";
  drawKrillionText("KRILLION", 17, 18);

  g.textAlign = "right";
  g.font = '400 13px "VT323", monospace';
  g.fillStyle = muted;
  drawKrillionText(`DIVE #${dive} COMPLETE`, 303, 18, 140);

  g.textAlign = "left";
  g.font = '400 70px "VT323", monospace';
  g.fillStyle = "#e8f1ff";
  g.fillText(String(points), 17, 67, 116);
  g.font = '400 16px "VT323", monospace';
  g.fillStyle = cyan;
  g.fillText(`-${(points * 10).toLocaleString("en-US")}m`, 20, 98);

  const start = 145,
    end = 302,
    baseline = 106,
    center = 216,
    spread = 20,
    peak = 40,
    quantiles = [
      [0, -3],
      [10, -1.2816],
      [25, -0.6745],
      [50, 0],
      [75, 0.6745],
      [90, 1.2816],
      [100, 3],
    ],
    curveY = (x) =>
      baseline - peak * Math.exp(-0.5 * Math.pow((x - center) / spread, 2)),
    upperIndex = quantiles.findIndex(([value]) => value >= percentile),
    upper = quantiles[Math.max(1, upperIndex)],
    lower = quantiles[Math.max(0, upperIndex - 1)],
    quantile =
      lower[1] +
      ((percentile - lower[0]) * (upper[1] - lower[1])) / (upper[0] - lower[0]),
    marker = Math.max(start, Math.min(end, center + quantile * spread));

  const traceBellArea = () => {
    g.beginPath();
    g.moveTo(start, baseline);
    for (let x = start; x <= end; x++) g.lineTo(x, curveY(x));
    g.lineTo(end, baseline);
    g.closePath();
  };
  const backgroundFill = g.createLinearGradient(
    start,
    baseline - peak,
    end,
    baseline,
  );
  backgroundFill.addColorStop(0, "rgba(77, 227, 255, 0.02)");
  backgroundFill.addColorStop(0.5, "rgba(77, 227, 255, 0.12)");
  backgroundFill.addColorStop(1, "rgba(77, 227, 255, 0.02)");
  traceBellArea();
  g.fillStyle = backgroundFill;
  g.fill();

  g.save();
  g.beginPath();
  g.rect(start, baseline - peak - 2, marker - start, peak + 6);
  g.clip();
  const scoreFill = g.createLinearGradient(
    start,
    baseline - peak,
    marker,
    baseline,
  );
  scoreFill.addColorStop(0, "rgba(77, 227, 255, 0.1)");
  scoreFill.addColorStop(0.5, "rgba(77, 227, 255, 0.4)");
  scoreFill.addColorStop(1, "rgba(77, 227, 255, 0.18)");
  traceBellArea();
  g.fillStyle = scoreFill;
  g.fill();
  g.restore();

  g.strokeStyle = muted;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(start, baseline);
  g.lineTo(end, baseline);
  g.stroke();
  for (let step = 0; step < 8; step++) {
    const x = Math.round(start + ((end - start) * step) / 7);
    g.beginPath();
    g.moveTo(x, baseline);
    g.lineTo(x, baseline + 4);
    g.stroke();
  }

  g.strokeStyle = cyan;
  g.lineWidth = 2;
  g.beginPath();
  for (let x = start; x <= end; x++) {
    if (x == start) g.moveTo(x, curveY(x));
    else g.lineTo(x, curveY(x));
  }
  g.stroke();

  g.strokeStyle = red;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(marker, curveY(marker));
  g.lineTo(marker, baseline);
  g.stroke();
  g.fillStyle = red;
  g.beginPath();
  g.arc(marker, curveY(marker), 3, 0, Math.PI * 2);
  g.fill();

  g.textAlign = "center";
  g.font = '400 16px "VT323", monospace';
  g.fillStyle = red;
  g.fillText("YOU", marker, 119);
  g.textAlign = "left";
  g.font = '400 14px "VT323", monospace';
  g.fillStyle = cyan;
  drawKrillionText(
    `BETTER THAN ${percentile}% OF TODAY'S PLAYERS`,
    17,
    151,
    286,
  );

  g.fillStyle = "rgba(0, 0, 0, 0.08)";
  for (let y = 0; y < 170; y += 3) g.fillRect(0, y, 320, 1);
  g.save();
  g.imageSmoothingEnabled = false;
  drawKrill(280, 30, 40);
  g.restore();

  const bubble = krillionArtwork.bubble;
  if (bubble?.naturalWidth) {
    const progress = (frameIndex % frameCount) / frameCount,
      x = 293 - 10 * Math.sin((progress * Math.PI) / 2),
      y = 50 + bob - 60 * progress,
      size = 8;
    g.save();
    g.drawImage(bubble, x - size / 2, y - size / 2, size, size);
    g.restore();
  }
}

function place(ctx, img, w, h, fill, x, y) {
  let s = (fill ? Math.max : Math.min)(320 / w, 170 / h);
  ctx.drawImage(img, (320 - w * s) * x, (170 - h * s) * y, w * s, h * s);
}
function drawMediaFrame(i) {
  let frame = photo || clip[i % clip.length];
  place(
    g,
    frame,
    frame.width,
    frame.height,
    $("fill").classList.contains("on"),
    $("x").value / 100,
    $("y").value / 100,
  );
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
  let f = $("wall").files[0];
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
      if (!v.videoWidth || !v.videoHeight) throw Error();
      let frames = [];
      for (let i = 0; i < 24; i++) {
        let t = (Math.min(3, v.duration) * i) / 24;
        if (t !== v.currentTime) {
          let done = waitFor(v, "seeked");
          v.currentTime = t;
          await done;
        }
        let scale = Math.min(320 / v.videoWidth, 170 / v.videoHeight),
          frame = document.createElement("canvas");
        frame.width = Math.max(1, Math.round(v.videoWidth * scale));
        frame.height = Math.max(1, Math.round(v.videoHeight * scale));
        let frameContext = frame.getContext("2d");
        if (!frameContext) throw Error();
        frameContext.drawImage(v, 0, 0, frame.width, frame.height);
        frames.push(frame);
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
    renderEditor();
    render(0);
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
function drawText(withShadow = false) {
  let lines = $("words").value.split("\n"),
    size = Math.min(+$("size").value, 145 / lines.length);
  g.save();
  if (withShadow) {
    g.shadowColor = "rgba(0, 0, 0, 0.85)";
    g.shadowBlur = 3;
    g.shadowOffsetX = 1;
    g.shadowOffsetY = 1;
  }
  if ($("font").value == "round") {
    lines.forEach((line, index) =>
      softDraw(
        softLine(line, size),
        160,
        85 + (index - (lines.length - 1) / 2) * size,
        306,
        true,
      ),
    );
  } else {
    g.font = "800 " + size + "px " + $("font").value;
    g.textAlign = "center";
    g.textBaseline = "middle";
    lines.forEach((line, index) => {
      let y = 85 + (index - (lines.length - 1) / 2) * size;
      if (withShadow) g.strokeText(line, 160, y, 306);
      g.fillText(line, 160, y, 306);
    });
  }
  g.restore();
}
function render(i, textOffset, animationTime = performance.now()) {
  if (activePrimary == "Krillion") {
    drawKrillion(Math.floor(animationTime / frameDelay));
    return;
  }

  let a = (animationTime % 3000) * (Math.PI / 1500),
    ink = $("ink")?.value ?? "#ffe7b0",
    bg = $("bg")?.value ?? "#3822a4",
    m = $("motion")?.value ?? "Scroll",
    hasMedia = Boolean(photo || clip.length);
  g.fillStyle = bg;
  g.fillRect(0, 0, 320, 170);
  if (
    mode == "Loops" ||
    (activePrimary == "Marquee" && mode == "Text" && m == "Scroll")
  ) {
    g.save();
    scene(i, textOffset, animationTime);
    g.restore();
    return;
  }
  if (activePrimary == "Marquee" && mode != "Saved" && hasMedia)
    drawMediaFrame(i);
  g.fillStyle = ink;
  g.save();
  if (m == "Float") g.translate(0, Math.round(Math.sin(a) * 10));
  if (m == "Blink" && i >= 12) g.globalAlpha = 0.25;
  if (m == "Scroll")
    g.translate(-Math.round(((animationTime % 3000) * 320) / 3000), 0);
  for (let repeat = 0; repeat < (m == "Scroll" ? 2 : 1); repeat++) {
    if (mode == "Text") {
      if (!hasMedia || $("show-overlay").checked) drawText(hasMedia);
    } else if (mode == "Draw") {
      g.drawImage(drawing, 0, 0, 320, 170);
      if (hasMedia && $("show-overlay").checked) drawText(true);
    } else if (mode == "Saved" && items[selected]) {
      g.drawImage(items[selected], 0, 0, 320, 170);
    } else {
      g.font = "bold 18px system-ui";
      g.textAlign = "center";
      g.fillText("Choose a saved screen", 160, 85);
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
      selectPrimary("Saved");
      shelf(false);
    };
    $("shelf").append(b);
  });
  $("empty-state").hidden = items.length > 0;
  $("saved-count").textContent = `${items.length} saved`;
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
  if (loading || (mode == "Saved" && !items[selected])) {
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
function pack(mask = false) {
  dg.drawImage(c, 0, 0, 320, 170);
  let p = dg.getImageData(0, 0, 320, 170).data,
    out = new Uint16Array(54400),
    flip = $("flip").checked;
  for (let i = 0; i < 54400; i++) {
    let j = i * 4,
      d = (319 - (i % 320)) * 170 + Math.floor(i / 320);
    let red = p[j],
      green = p[j + 1],
      blue = p[j + 2];
    out[flip ? 54399 - d : d] = mask
      ? (Math.max(red, green, blue) >> 3) << 11
      : ((red >> 3) << 11) | ((green >> 2) << 5) | (blue >> 3);
  }
  return out;
}
async function post(url, body, success) {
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
    note("Send failed. Check Pocket Viewer Wi-Fi and reload.");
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
    bounce = !slides && activePrimary == "Bounce",
    bounceDuration = Number($("bounce-speed")?.value) || 3000,
    krillionAnimation = !slides && mode == "Krillion",
    animationStart = Math.floor(performance.now() / frameDelay) * frameDelay,
    ticker =
      !slides &&
      activePrimary == "Marquee" &&
      mode == "Text" &&
      theme == "Marquee" &&
      $("motion").value == "Scroll",
    mediaTicker = ticker && Boolean(photo),
    videoTicker = ticker && !photo && Boolean(clip.length),
    scrollingTicker =
      ticker && !videoTicker && (!mediaTicker || $("show-overlay").checked);
  if (bounce) {
    render(6, undefined, bounceDuration / 4);
    frames.push(pack(true));
  } else if (mediaTicker) {
    drawMediaFrame(0);
    if (scrollingTicker) {
      rect(0, 0, 320, 170, "#03071155");
      frames.push(pack());
      rect(0, 0, 320, 170, "black");
      photoWords(0);
      frames.push(pack());
    } else {
      frames.push(pack());
    }
  } else if (videoTicker) {
    for (let j = 0; j < clip.length; j++) {
      render(j, Math.floor((j * Number($("speed").value)) / 8) % 320);
      frames.push(pack());
    }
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
    let n = krillionAnimation
      ? 24
      : mode == "Loops" || clip.length || $("motion").value != "Still"
        ? 24
        : 1;
    for (let j = 0; j < n; j++) {
      render(
        j,
        undefined,
        animationStart + j * frameDelay,
      );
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
      (scrollingTicker
        ? (mediaTicker ? "overlay=1&" : "") +
          "scroll=" +
          $("speed").value +
          "&reverse=" +
          Number($("flip").checked) +
          "&"
        : bounce
          ? "bounce=1&flip=" + Number($("flip").checked) + "&"
          : "") +
      "ms=" +
      (slides
        ? $("delay").value
        : bounce
          ? bounceDuration
          : frameDelay),
    data,
    "Playing on device",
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
if (location.hash == "#loops") {
  mode = "Text";
  marqueeMode = "Text";
  prefs2.motion = "Scroll";
}
renderEditor();
shelf(false);
render(0);
let prev = -1;
let previousKrillionFrame = -1;
function animate(t) {
  if (activePrimary == "Krillion") {
    let frame = Math.floor(t / frameDelay);
    if (frame != previousKrillionFrame) {
      drawKrillion(frame);
      previousKrillionFrame = frame;
    }
    prev = -1;
  } else {
    previousKrillionFrame = -1;
    let tick = Math.floor(t / frameDelay);
    if (prev != tick || mode == "Loops") {
      render(tick % 24, undefined, mode == "Loops" ? t : tick * frameDelay);
      prev = tick;
    }
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
document.fonts
  .load('400 22px "VT323"')
  .then(() => {
    if (activePrimary == "Krillion") render(0);
  })
  .catch(() => note("Could not load the Krillion font."));
$("state").parentElement.title = demo
  ? "Preview mode · Connect to Pocket Viewer Wi-Fi to send"
  : "Connected to Pocket Viewer Wi-Fi";
note(demo ? "Preview only · 320 × 170" : "Ready · 320 × 170");
