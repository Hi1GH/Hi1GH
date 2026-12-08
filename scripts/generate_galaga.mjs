#!/usr/bin/env node
/**
 * Gerador de animação Galaga para README do GitHub.
 * Sem dependências: usa apenas Node 18+ (fetch nativo).
 *
 * Saída: galaga-profile.svg (SMIL puro — sem JavaScript, sem CSS externo).
 * Dados dinâmicos: repositórios e linguagem dominante via GitHub REST API.
 * Sem token ou sem rede, usa uma lista fixa de fallback.
 */

import { writeFileSync } from "node:fs";

const WIDTH = 960;
const HEIGHT = 320;
const PIXEL = 4;
const OUT = process.env.GALAGA_OUTPUT || "galaga-profile.svg";

const OWNER = (process.env.GITHUB_REPOSITORY || "Hi1GH/Hi1GH").split("/")[0] || "Hi1GH";
const TOKEN = process.env.GITHUB_TOKEN || "";
const EXCLUDED = new Set(
  (process.env.EXCLUDE_REPOS || "tbh-auto")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean)
);

const LANG_COLORS = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Python: "#3572A5",
  Java: "#b07219",
  C: "#555555",
  "C++": "#f34b7d",
  "C#": "#178600",
  SQL: "#e38c00",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Go: "#00ADD8",
  Rust: "#dea584",
  Shell: "#89e051",
  Ruby: "#701516",
  PHP: "#4F5D95",
};

const FALLBACK = [
  { label: "JS", lang: "JavaScript" },
  { label: "NODE", lang: "JavaScript" },
  { label: "JAVA", lang: "Java" },
  { label: "SQL", lang: "SQL" },
  { label: "C", lang: "C" },
  { label: "WEB", lang: "HTML" },
];

// Metade esquerda + centro; a metade direita é espelhada para não errar a asa.
const SHIP_HALF = [
  "......W",
  ".....WW",
  "....WWR",
  "...WWWR",
  "..WWWRR",
  ".WWWWRR",
  "WWWWWBR",
  "WWWWWBB",
  "WWWWW..",
];
const SHIP = SHIP_HALF.map((row) => row + [...row.slice(0, -1)].reverse().join(""));

const SPRITES = [
  // Boss Galaga
  [
    "..C.......C..",
    ".CCC.....CCC.",
    "CCCCC...CCCCC",
    "CCCCCC.CCCCCC",
    ".CCCCCCCCCCC.",
    "..CCCCCCCCC..",
    ".CC.C...C.CC.",
    "C...........C",
    ".............",
  ],
  // Butterfly
  [
    ".C.......C.",
    ".CC.....CC.",
    ".CCC...CCC.",
    "CCCCC.CCCCC",
    ".CCCCCCCCC.",
    "..CC.C.CC..",
    ".C..C.C..C.",
    "C.........C",
  ],
  // Bee
  [
    "..C...C..",
    ".CCC.CCC.",
    "CCCCC.CCC",
    "CCC.CCC.C",
    ".CC.CCC..",
    "..C...C..",
    ".C.....C.",
  ],
];

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
  })[c]);
}

function hash(text) {
  let h = 2166136261;
  for (const char of text) {
    h ^= char.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shorten(name) {
  const clean = String(name).replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return clean.slice(0, 8) || "REPO";
}

function colorFor(lang) {
  return LANG_COLORS[lang] || "#8b949e";
}

async function fetchJson(url) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "galaga-profile-generator",
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${response.status} em ${url}`);
  return response.json();
}

async function getTargets() {
  try {
    const repos = await fetchJson(
      `https://api.github.com/users/${encodeURIComponent(OWNER)}/repos?per_page=12&sort=updated&type=owner`
    );
    const usable = repos
      .filter((repo) => !repo.fork && !repo.archived && !EXCLUDED.has(repo.name.toLowerCase()))
      .slice(0, 6);
    if (!usable.length) return FALLBACK;

    const targets = [];
    for (const repo of usable) {
      let lang = repo.language || "Code";
      try {
        const langs = await fetchJson(`${repo.url}/languages`);
        const entries = Object.entries(langs);
        if (entries.length) {
          entries.sort((a, b) => b[1] - a[1]);
          lang = entries[0][0];
        }
      } catch {
        // idioma do objeto repo já é suficiente
      }
      targets.push({ label: shorten(repo.name), lang });
    }
    // A formação tem 6 posições: complete com fallbacks se faltar repo.
    while (targets.length < 6) {
      const next = FALLBACK.find((item) => !targets.some((target) => target.label === item.label));
      if (!next) break;
      targets.push(next);
    }
    return targets;
  } catch (error) {
    console.warn(`API indisponível (${error.message}); usando fallback.`);
    return FALLBACK;
  }
}

function rectsFromGrid(grid, palette, ox, oy) {
  let out = "";
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    let x = 0;
    while (x < row.length) {
      const char = row[x];
      if (char === ".") {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < row.length && row[x + run] === char) run++;
      const fill = palette[char] || "#8b949e";
      out += `<rect x="${ox + x * PIXEL}" y="${oy + y * PIXEL}" width="${run * PIXEL}" height="${PIXEL}" fill="${fill}"/>`;
      x += run;
    }
  }
  return out;
}

function stars(seed) {
  const random = rng(seed);
  let out = "";
  for (let i = 0; i < 48; i++) {
    const x = Math.floor(random() * WIDTH);
    const y = Math.floor(random() * (HEIGHT - 40));
    const size = random() > 0.85 ? PIXEL : 2;
    const dur = (1.2 + random() * 2.8).toFixed(2);
    const begin = (random() * 3).toFixed(2);
    out += `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#8b949e" opacity="0.35"><animate attributeName="opacity" values="0.15;0.9;0.15" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></rect>`;
  }
  return out;
}

function enemies(targets) {
  const positions = [
    { x: 210, y: 40 }, { x: 470, y: 40 }, { x: 730, y: 40 },
    { x: 320, y: 104 }, { x: 590, y: 104 }, { x: 830, y: 104 },
  ];
  const dock = positions.map((pos, i) => {
    const type = i % 3;
    const sprite = SPRITES[type];
    const width = sprite[0].length * PIXEL;
    const height = sprite.length * PIXEL;
    const color = type === 0 ? "#e3b341" : colorFor(targets[i].lang);
    const palette = { C: color, W: "#f0f6fc", D: "#0d1117" };
    const cycle = (6 + i * 0.65).toFixed(2);
    const begin = (i * 0.32).toFixed(2);
    const x = Math.round(pos.x - width / 2);
    const y = pos.y;
    const label = esc(targets[i].label);

    return `  <g>
    <animateTransform attributeName="transform" type="translate" values="0 0; 0 8; 0 0" dur="3.2s" begin="${begin}s" repeatCount="indefinite"/>
    <g>
      <animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.55;0.58;0.88;1" dur="${cycle}s" begin="${begin}s" repeatCount="indefinite"/>
      ${rectsFromGrid(sprite, palette, x, y)}
      <text x="${pos.x}" y="${y + height + 14}" text-anchor="middle" fill="#8b949e" font-family="ui-monospace,monospace" font-size="10">${label}</text>
    </g>
    <g opacity="0">
      <animate attributeName="opacity" values="0;0;1;0;0" keyTimes="0;0.55;0.58;0.72;1" dur="${cycle}s" begin="${begin}s" repeatCount="indefinite"/>
      <rect x="${pos.x - 2}" y="${y - 8}" width="4" height="12" fill="#f0f6fc"/>
      <rect x="${pos.x - 2}" y="${y + height - 4}" width="4" height="12" fill="#f0f6fc"/>
      <rect x="${pos.x - 12}" y="${y + height / 2 - 2}" width="10" height="4" fill="#e3b341"/>
      <rect x="${pos.x + 2}" y="${y + height / 2 - 2}" width="10" height="4" fill="#e3b341"/>
    </g>
  </g>`;
  });
  return dock.join("\n");
}

function ship() {
  const palette = { W: "#f0f6fc", R: "#e5484d", B: "#3178c6" };
  const body = rectsFromGrid(SHIP, palette, 0, 256);
  const laser = (x, begin) => `    <g>
      <animateTransform attributeName="transform" type="translate" values="0 0; 0 -236" dur="1.4s" begin="${begin}s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.7;1" dur="1.4s" begin="${begin}s" repeatCount="indefinite"/>
      <rect x="${x}" y="256" width="4" height="18" fill="#7ee8d8"/>
      <rect x="${x}" y="248" width="4" height="8" fill="#f0f6fc"/>
    </g>`;

  return `  <g>
    <animateTransform attributeName="transform" type="translate" values="20 0; 888 0; 20 0" dur="7s" repeatCount="indefinite"/>
    ${laser(14, "0s")}
    ${laser(34, "0.7s")}
    ${body}
  </g>`;
}

function hud(targets) {
  const score = String(1420 + targets.length * 137).padStart(6, "0");
  return `  <text x="16" y="24" fill="#8b949e" font-family="ui-monospace,monospace" font-size="12">1UP  ${esc(OWNER.toUpperCase())}</text>
  <text x="${WIDTH - 16}" y="24" text-anchor="end" fill="#8b949e" font-family="ui-monospace,monospace" font-size="12">SCORE ${score}</text>
  <text x="${WIDTH / 2}" y="${HEIGHT - 8}" text-anchor="middle" fill="#85858b" font-family="ui-monospace,monospace" font-size="10">${esc(OWNER)} · GITHUB ACTIONS · DAILY BUILD</text>`;
}

const targets = await getTargets();
const seed = hash(new Date().toISOString().slice(0, 10) + OWNER);

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="title desc" shape-rendering="crispEdges">
  <title id="title">Galaga — perfil de ${esc(OWNER)}</title>
  <desc id="desc">Nave arcade atirando contra formações que representam repositórios e linguagens do perfil.</desc>
  <rect x="0" y="0" width="${WIDTH}" height="${HEIGHT}" fill="#0d1117"/>
${stars(seed)}
${hud(targets)}
${enemies(targets)}
${ship()}
</svg>
`;

writeFileSync(OUT, svg, "utf8");
console.log(`${OUT} gerado (${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB) · ${targets.length} alvos · ${OWNER}`);
