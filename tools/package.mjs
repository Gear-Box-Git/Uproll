// Builds the Windows game into dist/Uproll-win32-x64. node tools/package.mjs [platform] [arch]
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process'; import { packager } from '@electron/packager';
const [platform = 'win32', arch = 'x64'] = process.argv.slice(2), pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
if (!fs.readFileSync('src/main.js', 'utf8').includes(`version = '${pkg.version}'`)) throw new Error('src/main.js and package.json name different versions');
fs.rmSync('build', { recursive: true, force: true }); execFileSync(process.execPath, ['tools/build.mjs'], { stdio: 'inherit' });
// Only the finished game goes in: no source, tools or node_modules.
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'uproll-')); fs.cpSync('build', path.join(stage, 'build'), { recursive: true });
fs.mkdirSync(path.join(stage, 'electron')); for (const f of ['main.cjs', 'preload.cjs', 'icon.png']) fs.copyFileSync(path.join('electron', f), path.join(stage, 'electron', f));
fs.writeFileSync(path.join(stage, 'package.json'), JSON.stringify({ name: pkg.name, productName: pkg.productName, version: pkg.version, description: pkg.description, author: pkg.author, main: pkg.main }));
const [out] = await packager({ dir: stage, out: 'dist', overwrite: true, platform, arch, name: 'Uproll', executableName: 'Uproll', electronVersion: JSON.parse(fs.readFileSync('node_modules/electron/package.json', 'utf8')).version, asar: true, prune: false, icon: 'electron/icon.ico', appCopyright: 'Uproll', win32metadata: { CompanyName: pkg.author, FileDescription: 'Uproll', ProductName: 'Uproll' } });
const lic = ['three', '@fontsource/shrikhand', '@fontsource-variable/albert-sans'].map((n) => { const d = path.join('node_modules', n), f = fs.readdirSync(d).find((x) => /^licen[sc]e/i.test(x)); if (!f) throw new Error('No licence file in ' + n); return `==== ${n} ====\n\n${fs.readFileSync(path.join(d, f), 'utf8').trim()}\n`; }).join('\n\n');
fs.copyFileSync('electron/README.txt', path.join(out, 'How to run.txt')); fs.writeFileSync(path.join(out, 'THIRD-PARTY-LICENCES.txt'), lic); fs.rmSync(stage, { recursive: true }); console.log(out);
