// 使い方: node pack.mjs 素材フォルダ 出力.html (three と esbuild が入った場所の node_modules を NM で渡す)
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), [gen, out] = process.argv.slice(2), nm = process.env.NM, esbuild = createRequire(nm + '/x.js')('esbuild');
const r = await esbuild.build({ entryPoints: [here + '/main.js'], bundle: true, minify: true, format: 'iife', write: false, nodePaths: [nm], target: 'es2022' });
const img = f => 'data:image/webp;base64,' + fs.readFileSync(`${gen}/${f}.webp`).toString('base64'), models = Object.assign({}, ...['cat', 'mini', 'props'].map(k => JSON.parse(fs.readFileSync(`${gen}/models_${k}.json`))));
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
fs.writeFileSync(out, fs.readFileSync(here + '/page.html', 'utf8').replace('/*ASSETS*/', () => JSON.stringify({ genga: img('genga'), tone: img('tone'), eye: img('eye'), models })).replace('/*JS*/', () => js)); console.log(out, (fs.statSync(out).size / 1e6).toFixed(1) + 'MB');
