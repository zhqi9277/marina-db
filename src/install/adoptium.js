// Eclipse Temurin is where a JVM comes from when the published catalog has no
// entry for it yet. The archive is still checksum-verified: the digest is read
// from the same API answer as the download link.
import { fetchJson } from './download.js';
import { PLATFORM } from '../core/platform.js';

const OS = { darwin: 'mac', linux: 'linux', win32: 'windows' };
const ARCH = { x64: 'x64', arm64: 'aarch64' };

export function adoptiumTarget(platform = PLATFORM, arch = process.arch) {
  const os = OS[platform];
  const target = ARCH[arch];
  if (!os || !target) throw new Error(`no eclipse temurin build for ${platform}/${arch}`);
  return { os, arch: target };
}

/** `jdk-21.0.13.1+2` -> `21.0.13`: the catalog carries at most three numbers. */
export function releaseVersion(name) {
  const match = /(\d+(?:\.\d+)+)/.exec(String(name || ''));
  if (!match) throw new Error(`unexpected temurin release name: ${name}`);
  return match[1].split('.').slice(0, 3).join('.');
}

export async function resolveTemurin(kind, major, { platform = PLATFORM, arch = process.arch } = {}) {
  const target = adoptiumTarget(platform, arch);
  const query = new URLSearchParams({
    architecture: target.arch,
    image_type: kind,
    os: target.os,
    vendor: 'eclipse',
  });
  const data = await fetchJson(`https://api.adoptium.net/v3/assets/latest/${major}/hotspot?${query}`);
  const asset = Array.isArray(data) ? data[0] : null;
  const pkg = asset?.binary?.package;
  if (!pkg?.link || !pkg.checksum) {
    throw new Error(`no eclipse temurin ${kind} ${major} build for ${platform}/${arch}`);
  }
  const version = releaseVersion(asset.release_name);
  if (version.split('.')[0] !== String(major)) {
    throw new Error(`eclipse temurin returned ${kind} ${version} for a request of ${major}`);
  }
  return { version, url: pkg.link, size: pkg.size, sha256: String(pkg.checksum).toLowerCase() };
}
