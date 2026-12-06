import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const publicAssetsDir = path.join(rootDir, 'public', 'assets');
const distAssetsDir = path.join(distDir, 'assets');
const PORT = Number(process.env.PORT || 5173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.map': 'application/json'
};

function syncStatic() {
  fs.mkdirSync(distAssetsDir, { recursive: true });
  if (fs.existsSync(publicAssetsDir)) {
    for (const file of fs.readdirSync(publicAssetsDir)) {
      fs.copyFileSync(path.join(publicAssetsDir, file), path.join(distAssetsDir, file));
    }
  }
  let html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  html = html.replace('</head>', '    <link rel="stylesheet" href="./bundle.css" />\n  </head>');
  html = html.replace(
    '<script type="module" src="/src/main.js"></script>',
    '<script type="module" src="./bundle.js"></script>'
  );
  fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');
}

async function start() {
  syncStatic();

  const ctx = await esbuild.context({
    entryPoints: [path.join(rootDir, 'src', 'main.js')],
    bundle: true,
    format: 'esm',
    sourcemap: true,
    outfile: path.join(distDir, 'bundle.js'),
    target: ['es2020'],
    logLevel: 'info'
  });

  await ctx.watch();

  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    let filePath = path.join(distDir, cleanUrl === '/' ? 'index.html' : cleanUrl);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });

  server.listen(PORT, () => {
    console.log(`\n  AEGIS STARFIGHTER 3D dev server running at:`);
    console.log(`  http://localhost:${PORT}\n`);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
