// Opens and closes the finished Windows game the way a player would. Windows only, with no other Uproll running.
// node tools/smoke.mjs <Uproll.exe from the zip> [single-file Uproll.exe]
import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { chromium } from 'playwright-core';
const [folderExe, singleExe] = process.argv.slice(2).map((f) => path.resolve(f)), port = 9333, slow = 5, limit = 30; let bad = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ps = (code) => execFileSync('powershell', ['-NoProfile', '-Command', code], { encoding: 'utf8' }).trim();
// The kind of each running part: "main" for the game itself, otherwise gpu-process, renderer and so on.
const parts = () => { const out = ps(`@(Get-CimInstance Win32_Process -Filter "Name='Uproll.exe'" | ForEach-Object { "$($_.ProcessId) $($_.CommandLine)" }) -join [char]10`); return out ? out.split('\n').map((l) => `${/--type=([\w-]+)/.exec(l)?.[1] ?? 'main'} ${l.split(' ')[0]}`) : []; };
const start = (exe, args = []) => spawn(exe, args, { stdio: 'ignore' }).on('error', (e) => { throw e; });
const until = async (what, sec, f) => { const t = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t > sec * 1000) throw new Error(`${what}: gave up after ${sec} s`); await wait(250); } };
const askToClose = () => ps(`$w = @(Get-Process Uproll -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }); $w | ForEach-Object { [void]$_.CloseMainWindow() }; $w.Count`) !== '0';
async function gone(how) { const t = Date.now(); let left, last = ''; for (;;) { left = parts(); const s = ((Date.now() - t) / 1000).toFixed(1); if (left.join() !== last) console.log(`  ${s} s: ${left.join(', ') || 'nothing left running'}`); last = left.join(); if (!left.length) { console.log(`${+s > slow ? 'SLOW' : 'ok'}: ${how}, closed in ${s} s`); return; } if (s > limit) break; await wait(250); } bad++; console.log(`FAIL: ${how}, still running after ${limit} s: ${left.join(', ')}`); ps('Stop-Process -Name Uproll -Force -ErrorAction SilentlyContinue'); await wait(2000); }
async function attach() {
  start(folderExe, [`--remote-debugging-port=${port}`]);
  const b = await until('the game to answer', 60, () => chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => null)), p = await until('the page', 30, () => b.contexts()[0]?.pages()[0]);
  p.on('pageerror', (e) => errs.push(e.message)); await p.waitForFunction('window.game', null, { timeout: 60000 }); return { b, p };
}
if (parts().length) throw new Error('Uproll is already running');
fs.mkdirSync('shots', { recursive: true });

// 1. The menu and the first voyage draw without errors, then the window is closed in the middle of it.
const errs = []; let { b, p } = await attach();
await p.locator('[data-a=new]').waitFor(); await p.screenshot({ path: 'shots/windows-menu.png', timeout: 90000 }); console.log('ok: menu,', await p.locator('.ver').innerText());
await p.locator('[data-a=new]').click(); await wait(8000); await p.screenshot({ path: 'shots/windows-voyage.png', timeout: 90000 });
if (!(await p.evaluate(() => !!game.voyage?.world))) { bad++; console.log('FAIL: the first voyage did not start'); } else console.log('ok: first voyage');
await b.close(); if (!askToClose()) { bad++; console.log('FAIL: the window vanished'); } await gone('in a voyage, window closed');

// 2. The Quit button.
({ b, p } = await attach()); await p.locator('[data-a=quit]').click({ timeout: 60000 }); await gone('Quit button');
if (errs.length) { bad++; console.log('FAIL: errors in the page:', errs.join(' | ')); }

// 3. Closing the window, with nothing attached to the game: in the menu, for the folder and for the single file.
for (const [name, exe] of [['folder', folderExe], ['single file', singleExe]]) {
  if (!exe) continue; start(exe); await until(`the ${name} window`, 120, () => ps(`@(Get-Process Uproll -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }).Count`) !== '0'); await wait(6000);
  console.log(`ok: ${name} opens, running: ${parts().join(', ')}`); if (!askToClose()) { bad++; console.log(`FAIL: ${name} window vanished`); } await gone(`${name}, window closed`);
}
console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
