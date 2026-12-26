// Bundles the game into build/. Pass --dev for the test page as well.
import { build } from 'esbuild'; import fs from 'node:fs';
fs.mkdirSync('build', { recursive: true });
const o = { bundle: true, format: 'iife', target: 'chrome120', legalComments: 'none', loader: { '.woff2': 'file' }, assetNames: '[name]', logLevel: 'warning' };
if (fs.existsSync('src/main.js')) await build({ ...o, entryPoints: ['src/main.js'], outfile: 'build/game.js', minify: !process.argv.includes('--dev') });
if (fs.existsSync('src/ui/style.css')) await build({ ...o, entryPoints: ['src/ui/style.css'], outfile: 'build/style.css', minify: true });
if (fs.existsSync('src/index.html')) fs.copyFileSync('src/index.html', 'build/index.html');
if (process.argv.includes('--dev')) { await build({ ...o, entryPoints: ['tools/auto.js'], outfile: 'build/auto.js', define: { 'import.meta.url': '""' } }); await build({ ...o, entryPoints: ['tools/listen.js'], outfile: 'build/listen.js' }); await build({ ...o, entryPoints: ['tools/lab.js'], outfile: 'build/lab.js' }); fs.writeFileSync('build/lab.html', '<!doctype html><body style="margin:0"><canvas id=c width=1280 height=720></canvas><script>window.__shots=1</script><script src=lab.js></script>'); }
