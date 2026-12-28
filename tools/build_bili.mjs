// 打 B 站 Toy 包：核心玩法用 project/ 的，平台层换成 bili/platform.js。
// 用法：npm i --no-save esbuild && node tools/build_bili.mjs [输出.zip]，需要 python3 压缩。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'dist/bili');
const zip = path.resolve(process.argv[2] || path.join(root, 'dist/tail-coffee-truck-bili.zip'));
const ALLOWED = ['.html', '.js', '.png', '.jpg', '.ttf', '.mp3', '.txt'];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
await build({
  entryPoints: [path.join(root, 'project/main.js')],
  outfile: path.join(out, 'game.js'),
  bundle: true, minify: true, format: 'iife', target: 'es2019', charset: 'utf8',
  define: { 'dy.deferFeedReady': 'deferFeedReady' },
  inject: [path.join(root, 'bili/ready.js')],
  plugins: [{
    name: 'platform',
    setup(b) { b.onResolve({ filter: /\/platform\.js$/ }, () => ({ path: path.join(root, 'bili/platform.js') })); },
  }],
});
fs.copyFileSync(path.join(root, 'bili/index.html'), path.join(out, 'index.html'));
for (const dir of ['assets', 'fonts']) fs.cpSync(path.join(root, 'project', dir), path.join(out, dir), { recursive: true });

const files = fs.readdirSync(out, { recursive: true }).filter((file) => fs.statSync(path.join(out, file)).isFile());
const odd = files.filter((file) => !ALLOWED.includes(path.extname(file)));
if (odd.length) throw new Error(`B 站不收这些文件：${odd.join('、')}`);
const code = fs.readFileSync(path.join(out, 'game.js'), 'utf8');
if (/\bdy\./.test(code)) throw new Error('包里混进了抖音的接口');

fs.rmSync(zip, { force: true });
execFileSync('python3', ['-m', 'zipfile', '-c', zip, 'index.html', 'game.js', 'assets', 'fonts'], { cwd: out });
console.log(`${zip}  ${files.length} 个文件，${(fs.statSync(zip).size / 1048576).toFixed(2)} MB`);
