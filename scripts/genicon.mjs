// Генератор иконки Contelor: 1024×1024 PNG, чистый Node (zlib), без зависимостей.
// Знак «поток»: три ветки контекста (AGENTS.md, .agent/, docs/) сливаются в узле
// в одну линию со стрелкой. Тёмный «чернильный» тайл, синий градиент accent.
// Запуск: node scripts/genicon.mjs [--preview] — превью-лист строится тем же
// рендером в размерах 24…256 (build/appicon-preview.png, в git не идёт).
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = 1024; // базовая система координат знака

/* ---------- геометрия: SDF-примитивы ---------- */

// расстояние до отрезка
function segDist(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay;
    const wx = px - ax, wy = py - ay;
    const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (vx * vx + vy * vy)));
    const dx = px - (ax + t * vx), dy = py - (ay + t * vy);
    return Math.hypot(dx, dy);
}

// SDF скруглённого прямоугольника (0,0 — центр)
function rrDist(px, py, cx, cy, hx, hy, r) {
    const dx = Math.abs(px - cx) - (hx - r);
    const dy = Math.abs(py - cy) - (hy - r);
    const ox = Math.max(dx, 0), oy = Math.max(dy, 0);
    return Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - r;
}

// знак: отрезки с круглыми окончаниями
const STROKES = [
    [207, 312, 462, 312], // верхняя ветка
    [462, 312, 642, 512], // сход верхней в узел
    [207, 512, 802, 512], // средняя ветка — ось до стрелки
    [462, 712, 642, 512], // сход нижней в узел
    [207, 712, 462, 712], // нижняя ветка
    [756, 464, 816, 512], // крыло стрелки
    [756, 560, 816, 512], // крыло стрелки
];
const HALF = 26; // полутолщина линий

function glyphDist(px, py) {
    let d = Infinity;
    for (const [ax, ay, bx, by] of STROKES) {
        d = Math.min(d, segDist(px, py, ax, ay, bx, by));
    }
    return d;
}

/* ---------- палитра ---------- */

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
];
const C1 = [15, 23, 42];    // #0F172A чернильный (верх диагонали тайла)
const C2 = [30, 41, 59];    // #1E293B тёмный сланец (низ диагонали)
const G1 = [47, 111, 235];  // #2F6FEB accent светлой темы (у истоков)
const G2 = [88, 166, 255];  // #58A6FF accent тёмной темы (у стрелки)

/* ---------- рендер (размер не влияет на геометрию) ---------- */

function render(size) {
    const k = size / BASE;
    const n = size < 128 ? 3 : 2; // суперсэмплинг: плотнее на мелких размерах
    const rgba = Buffer.alloc(size * size * 4);

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let a = 0; // alpha знака (0..1)
            for (let sy = 0; sy < n; sy++) {
                for (let sx = 0; sx < n; sx++) {
                    const px = (x + (sx + 0.5) / n) / k;
                    const py = (y + (sy + 0.5) / n) / k;
                    a += Math.max(0, Math.min(1, HALF - glyphDist(px, py) + 0.5 / k));
                }
            }
            a /= n * n;

            // тайл: градиент по диагонали, снаружи скругления — прозрачно
            const t = (x / size + y / size) / 2;
            const [r, g, b] = mix(C1, C2, t);
            const dRR = rrDist(x + 0.5, y + 0.5, size / 2, size / 2,
                size / 2 - 2 * k, size / 2 - 2 * k, 208 * k);
            const bgA = Math.max(0, Math.min(1, -dRR + 0.5));

            const i = (y * size + x) * 4;
            rgba[i] = Math.round(lerp(0, r, bgA));
            rgba[i + 1] = Math.round(lerp(0, g, bgA));
            rgba[i + 2] = Math.round(lerp(0, b, bgA));
            rgba[i + 3] = Math.round(bgA * 255);

            // градиент знака по ходу потока: слева темнее, к стрелке светлее
            if (a > 0) {
                const gt = Math.max(0, Math.min(1, (x + 0.5) / size));
                const [gr, gg, gb] = mix(G1, G2, gt);
                rgba[i] = Math.round(lerp(rgba[i], gr, a));
                rgba[i + 1] = Math.round(lerp(rgba[i + 1], gg, a));
                rgba[i + 2] = Math.round(lerp(rgba[i + 2], gb, a));
            }
        }
    }
    return rgba;
}

/* ---------- кодировщик PNG ---------- */

const crcTable = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
    }
    return t;
})();

function crc32(buf) {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
}

function writePng(w, h, rgba, path) {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0);
    ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8;  // бит на канал
    ihdr[9] = 6;  // RGBA
    // 10,11,12 — compression, filter, interlace = 0

    const raw = Buffer.alloc(h * (w * 4 + 1));
    for (let y = 0; y < h; y++) {
        raw[y * (w * 4 + 1)] = 0; // фильтр None
        rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
    }

    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk("IHDR", ihdr),
        chunk("IDAT", deflateSync(raw, { level: 9 })),
        chunk("IEND", Buffer.alloc(0)),
    ]);
}

/* ---------- превью-лист: знак в мелких размерах на светлом и тёмном ---------- */

function composePreview(sizes) {
    const big = Math.max(...sizes);
    const pad = 24, gap = 16;
    const w = pad * 2 + sizes.reduce((s, z) => s + z + gap, 0) - gap;
    const rowH = big + pad * 2;
    const h = rowH * 2 + pad;
    const rows = [[238, 240, 243], [22, 24, 29]]; // светлая и тёмная подложки
    const out = Buffer.alloc(w * h * 4);
    for (let i = 0; i < w * h; i++) {
        const row = Math.floor(i / w) < rowH + pad / 2 ? rows[0] : rows[1];
        out[i * 4] = row[0]; out[i * 4 + 1] = row[1]; out[i * 4 + 2] = row[2];
        out[i * 4 + 3] = 255;
    }
    let cx = pad;
    for (const size of sizes) {
        const tile = render(size);
        for (const rowIdx of [0, 1]) {
            const ox = cx, oy = pad + rowIdx * (rowH + pad) + (big - size) / 2;
            for (let y = 0; y < size; y++) {
                for (let x = 0; x < size; x++) {
                    const ti = (y * size + x) * 4;
                    const a = tile[ti + 3] / 255;
                    const di = ((oy + y) * w + ox + x) * 4;
                    for (let c = 0; c < 3; c++) {
                        out[di + c] = Math.round(lerp(out[di + c], tile[ti + c], a));
                    }
                }
            }
        }
        cx += size + gap;
    }
    return { w, h, rgba: out };
}

/* ---------- запись ---------- */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const outIcon = join(root, "build", "appicon.png");
mkdirSync(dirname(outIcon), { recursive: true });
writeFileSync(outIcon, writePng(BASE, BASE, render(BASE), outIcon));
console.log(`OK: ${outIcon}`);

if (process.argv.includes("--preview")) {
    const { w, h, rgba } = composePreview([24, 32, 48, 64, 128, 256]);
    const outPrev = join(root, "build", "appicon-preview.png");
    writeFileSync(outPrev, writePng(w, h, rgba, outPrev));
    console.log(`OK: ${outPrev}`);
}
