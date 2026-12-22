// file: engine/build/ZipExporter.js
// Exportador ZIP (index.html + game.js + style.css + game.json).
import { buildStandaloneHTML, extractExportableNodes } from './HtmlExporter.js';
var CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
function safeStringify(obj, space = 2) {
  const seen = /* @__PURE__ */ new WeakSet();
  return JSON.stringify(obj, (k, v) => {
    if (k === "parent") return void 0;
    if (v && typeof v === "object") {
      if (seen.has(v)) return void 0;
      seen.add(v);
    }
    return v;
  }, space);
}
function crc32(bytes) {
  let c = 4294967295;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ c >>> 8;
  return (c ^ 4294967295) >>> 0;
}
function u16(v) {
  return [v & 255, v >>> 8 & 255];
}
function u32(v) {
  return [v & 255, v >>> 8 & 255, v >>> 16 & 255, v >>> 24 & 255];
}
export function buildZipBytes(files) {
  const enc = new TextEncoder();
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const dataBytes = typeof f.content === "string" ? enc.encode(f.content) : f.content;
    const crc = crc32(dataBytes);
    const size = dataBytes.length;
    const lh = new Uint8Array(30 + nameBytes.length + size);
    lh.set([
      80,
      75,
      3,
      4,
      // signature
      ...u16(20),
      // version needed
      ...u16(2048),
      // UTF-8 flag
      ...u16(0),
      // STORE (sem compressão)
      ...u16(0),
      ...u16(21537),
      // time/date
      ...u32(crc),
      ...u32(size),
      ...u32(size),
      ...u16(nameBytes.length),
      ...u16(0)
      // extra length
    ], 0);
    lh.set(nameBytes, 30);
    lh.set(dataBytes, 30 + nameBytes.length);
    locals.push(lh);
    const ch = new Uint8Array(46 + nameBytes.length);
    ch.set([
      80,
      75,
      1,
      2,
      // signature
      ...u16(20),
      ...u16(20),
      // versions
      ...u16(2048),
      // UTF-8 flag
      ...u16(0),
      // STORE
      ...u16(0),
      ...u16(21537),
      ...u32(crc),
      ...u32(size),
      ...u32(size),
      ...u16(nameBytes.length),
      ...u16(0),
      ...u16(0),
      // extra, comment
      ...u16(0),
      ...u16(0),
      // disk, internal attrs
      ...u32(0),
      // external attrs
      ...u32(offset)
    ], 0);
    ch.set(nameBytes, 46);
    centrals.push(ch);
    offset += lh.length;
  }
  const centralSize = centrals.reduce((s, b) => s + b.length, 0);
  const eocd = new Uint8Array(22);
  eocd.set([
    80,
    75,
    5,
    6,
    ...u16(0),
    ...u16(0),
    ...u16(files.length),
    ...u16(files.length),
    ...u32(centralSize),
    ...u32(offset),
    ...u16(0)
  ], 0);
  const total = offset + centralSize + eocd.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const b of locals) {
    out.set(b, pos);
    pos += b.length;
  }
  for (const b of centrals) {
    out.set(b, pos);
    pos += b.length;
  }
  out.set(eocd, pos);
  return out;
}
export function buildGameBundleFiles(opts = {}) {
  const {
    title = "Meu Jogo LLF",
    mode = "2d",
    customHTML = "",
    customCode = "",
    scene = null,
    uiHTML = "",
    graph = null,
    customSounds = {},
    layers = [],
    weaponSprites = {},
    uiWidgets = []
  } = opts;
  const gameData = {
    engine: "LLF Game Engine v2.0",
    title,
    mode,
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    customSounds,
    layers,
    uiHTML,
    visualGraph: graph ? {
      variables: graph.variables || {},
      nodes: graph.nodes || [],
      edges: graph.edges || []
    } : null,
    nodes: extractExportableNodes(scene),
    hasCustomHTML: Boolean(customHTML),
    hasCustomCode: Boolean(customCode)
  };
  let indexHtml;
  let gameJs;
  if (customHTML && customHTML.trim().length > 20) {
    indexHtml = customHTML;
    gameJs = '// Este jogo foi exportado como p\xE1gina HTML autocontida no index.html.\nconsole.log("LLF Game Engine:", ' + JSON.stringify(title) + ");\n";
  } else if (customCode && customCode.trim().length > 20) {
    indexHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/</g, "&lt;")} \u2014 LLF Game Engine</title>
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
  <header class="llf-bar">
    <strong>${title.replace(/</g, "&lt;")}</strong>
    <span id="llf-hud">Pronto</span>
  </header>
  <main class="llf-stage">
    <canvas id="llf-canvas" width="960" height="540"></canvas>
    <div id="llf-ui">${uiHTML || ""}</div>
  </main>
  <script src="./game.js"><\/script>
</body>
</html>`;
    gameJs = `// LLF Game Engine v2.0 \u2014 Jogo Standalone (index.html + game.js + style.css)
window.LLFAudioSynth = (function () {
  var ctx = null;
  function ensure() {
    if (!ctx && window.AudioContext) ctx = new AudioContext();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(function(){});
    return ctx;
  }
  var PRESETS = {
    jump:{wave:'square',freq:260,slide:420,dur:.2}, coin:{wave:'sine',freq:988,slide:330,dur:.22},
    laser:{wave:'sawtooth',freq:880,slide:-680,dur:.18}, hit:{wave:'square',freq:180,slide:-110,dur:.14},
    click:{wave:'sine',freq:660,slide:100,dur:.05}, victory:{wave:'triangle',freq:523,slide:520,dur:.5},
    powerup:{wave:'triangle',freq:330,slide:550,dur:.35}, explosion:{wave:'sawtooth',freq:110,slide:-80,dur:.45}
  };
  function play(p) {
    var c = ensure(); if (!c) return;
    p = Object.assign({wave:'square',freq:440,slide:0,duration:0.16,gain:0.15}, p || {});
    var o = c.createOscillator(), g = c.createGain(), now = c.currentTime, dur = p.duration || p.dur || 0.16;
    o.type = p.wave || 'square';
    o.frequency.setValueAtTime(Math.max(40, p.freq || 440), now);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, (p.freq || 440) + (p.slide || 0)), now + dur);
    g.gain.setValueAtTime(Math.min(0.4, p.gain || 0.15), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + dur + 0.02);
  }
  return { play: play, playPreset: function (n) { play(PRESETS[n] || PRESETS.click); }, presets: PRESETS };
})();

(function () {
  var canvas = document.getElementById('llf-canvas');
  var ctx2d = canvas.getContext('2d');
  var uiRoot = document.getElementById('llf-ui');
  var hudEl = document.getElementById('llf-hud');
  var gameCtx = {
    canvas: canvas, ctx2d: ctx2d, uiRoot: uiRoot, width: canvas.width, height: canvas.height,
    synth: window.LLFAudioSynth,
    setHUD: function (txt) { hudEl.textContent = typeof txt === 'string' ? txt : ('Pontos: ' + (txt.score ?? 0) + ' \u2022 Vidas: ' + (txt.hp ?? 3)); },
    log: function (m) { console.log('[LLF]', m); }
  };

  var moduleExports = null;
  try {
    var fn = new Function('ctx', 'canvas', 'ctx2d', 'uiRoot', 'synth', ${JSON.stringify(customCode + '\nif (typeof createGame === "function") return createGame(ctx);\nif (typeof startGame === "function") return startGame(ctx);\nreturn null;')});
    moduleExports = fn(gameCtx, canvas, ctx2d, uiRoot, window.LLFAudioSynth);
  } catch (err) {
    uiRoot.innerHTML = '<div style="padding:20px;color:#fecaca;background:#450a0a;border-radius:10px">Erro no jogo: ' + err.message + '</div>';
    console.error(err);
  }

  var last = performance.now();
  function tick(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (moduleExports) {
      if (moduleExports.update) moduleExports.update(dt, gameCtx);
      if (moduleExports.render) moduleExports.render(ctx2d, canvas.width, canvas.height);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
`;
  } else {
    indexHtml = buildStandaloneHTML({ title, mode, scene, uiHTML, graph, customSounds, weaponSprites, uiWidgets });
    gameJs = `// Jogo exportado pela LLF Game Engine v2.0 \u2014 abra index.html para jogar!
window.LLF_GAME_DATA = ${safeStringify(gameData, 2)};
`;
  }
  const styleCss = `*{box-sizing:border-box;margin:0;padding:0}
body{background:#070a14;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;min-height:100vh;display:flex;flex-direction:column}
.llf-bar{height:46px;background:#0f172a;border-bottom:1px solid #1e293b;display:flex;align-items:center;justify-content:space-between;padding:0 18px}
.llf-stage{flex:1;position:relative;display:flex;align-items:center;justify-content:center;padding:12px;overflow:auto}
#llf-canvas{max-width:100%;max-height:80vh;border:1px solid #1e293b;border-radius:10px;background:#0b1120}
#llf-ui{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}
#llf-ui>*{pointer-events:auto}
`;
  const readme = [
    `=== ${title} \u2014 Exportado pela LLF Game Engine v2.0 ===`,
    "",
    "COMO EXECUTAR LOCALMENTE:",
    "1. Descompacte este ZIP em uma pasta.",
    "2. D\xEA dois cliques em index.html (abre direto no navegador!).",
    "",
    "COMO SUBIR NO INFINITYFREE:",
    "1. Acesse o File Manager do InfinityFree -> pasta htdocs/.",
    "2. Envie todos os arquivos deste ZIP (index.html, game.js, style.css, game.json).",
    "3. Acesse seu dom\xEDnio \u2014 o jogo carrega imediatamente sem precisar configurar rotas!"
  ].join("\n");
  return [
    { name: "index.html", content: indexHtml },
    { name: "game.js", content: gameJs },
    { name: "style.css", content: styleCss },
    { name: "game.json", content: safeStringify(gameData, 2) },
    { name: "README.txt", content: readme }
  ];
}
export function downloadGameZip(opts = {}) {
  const files = buildGameBundleFiles(opts);
  const bytes = buildZipBytes(files);
  const blob = new Blob([bytes], { type: "application/zip" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const slug = String(opts.title || "llf-game").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "llf-game";
  a.download = `${slug}.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
  return { filename: `${slug}.zip`, fileCount: files.length, byteLength: bytes.length };
}
