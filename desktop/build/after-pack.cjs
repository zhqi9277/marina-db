// macOS ad-hoc 签名。
//
// 没有 Developer ID 时 electron-builder 会跳过签名，app 里只剩下 Electron 上游
// 的 linker ad-hoc 签名（Sealed Resources=none）。这种包被 Gatekeeper 验证时会报
// "code has no resources but signature indicates they must be present"，
// 用户看到的是「已损坏，无法打开」。这里补一次整包 ad-hoc 签名，
// 让系统只会提示「无法验证开发者」，可以右键打开。
//
// 有真实证书（CSC_LINK）时 electron-builder 会在本钩子之后用证书重签，跳过即可。
const { execFileSync } = require('node:child_process');

module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'darwin') return;
  if (process.env.CSC_LINK) return;
  const app = `${context.appOutDir}/${context.packager.appInfo.productFilename}.app`;
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
};
