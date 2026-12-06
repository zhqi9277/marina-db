// 版本号的唯一来源：随包发布的 package.json。
// 发布流程只改 package.json 的 version，CLI、TUI 与 --json 输出都读这里。
import fs from 'node:fs';

const pkg = JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

export const VERSION = pkg.version;
