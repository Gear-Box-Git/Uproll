// Draws the app icon from electron/art/icon.svg into icon.png and icon.ico. node tools/icon.mjs
import fs from 'node:fs'; import { chromium } from 'playwright-core';
const svg = fs.readFileSync('electron/art/icon.svg', 'utf8'), sizes = [16, 24, 32, 48, 64, 128, 256, 512], png = {};
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' }), p = await b.newPage();
for (const s of sizes) { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${s}px;height:${s}px}</style>${svg}`); png[s] = await p.screenshot({ omitBackground: true }); }
await b.close(); fs.writeFileSync('electron/icon.png', png[512]);
const list = sizes.filter((s) => s <= 256), head = Buffer.alloc(6 + 16 * list.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(list.length, 4); let at = head.length;
list.forEach((s, i) => { const o = 6 + i * 16; head[o] = head[o + 1] = s % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(png[s].length, o + 8); head.writeUInt32LE(at, o + 12); at += png[s].length; });
fs.writeFileSync('electron/icon.ico', Buffer.concat([head, ...list.map((s) => png[s])]));
