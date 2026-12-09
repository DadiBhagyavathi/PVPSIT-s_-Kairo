import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const viteBin = path.resolve(__dirname, '../node_modules/vite/bin/vite.js');

const serverProc = spawn(process.execPath, ['server/index.mjs'], {
  stdio: 'inherit',
});

const viteProc = spawn(process.execPath, [viteBin], {
  stdio: 'inherit',
});

function shutdown(code = 0) {
  serverProc.kill();
  viteProc.kill();
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

serverProc.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});

viteProc.on('exit', (code) => {
  shutdown(code ?? 0);
});
