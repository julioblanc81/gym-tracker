import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
const output = path.resolve('dist');
if (path.dirname(output) !== process.cwd() || path.basename(output) !== 'dist') throw new Error('Directorio de salida inesperado.');
await rm(output, { recursive: true, force: true });
await mkdir(output);
for (const file of ['index.html', 'css', 'js', 'icons', 'illustrations', 'manifest.webmanifest', 'sw.js']) await cp(file, path.join(output, file), { recursive: true });
await cp('.nojekyll', path.join(output, '.nojekyll'));
console.log('Aplicación estática preparada en dist/.');
