import { execSync } from 'child_process';
import { readFileSync, existsSync, mkdirSync } from 'fs';

const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));
const version = manifest.version;
const outDir = 'releases';

if (!existsSync(outDir)) mkdirSync(outDir);

const filename = `savechats-chrome-v${version}.zip`;
const outPath = `${outDir}/${filename}`;

execSync(`zip -r ${outPath} manifest.json popup.html popup.js content.js icons/`);
console.log(`Created ${outPath}`);
