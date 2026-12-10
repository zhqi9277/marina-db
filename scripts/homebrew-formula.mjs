// Generate a Homebrew formula for a published Marina npm tarball.
const VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SHA_RE = /^[a-fA-F0-9]{64}$/;

export function tarballUrl(version) {
  return `https://registry.npmjs.org/@zhqi9277/marina-db/-/marina-db-${version}.tgz`;
}

export function formula({ version, sha256, url = tarballUrl(version) }) {
  if (!VERSION_RE.test(version)) throw new Error(`invalid version "${version}"`);
  if (!SHA_RE.test(sha256)) throw new Error('sha256 must be 64 hex characters');
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:') throw new Error('formula URL must use https');

  return `class Marina < Formula
  desc "Install, switch and run local databases from one CLI"
  homepage "https://github.com/zhqi9277/marina-db"
  url "${url}"
  sha256 "${sha256.toLowerCase()}"
  license "MIT"

  depends_on "node"

  def install
    system "npm", "install", "-g", "--prefix", prefix, cached_tarball
  end

  test do
    assert_match "marina", shell_output("#{bin}/marina --version")
  end
end
`;
}

function argValue(name, argv) {
  const index = argv.indexOf(`--${name}`);
  return index >= 0 ? argv[index + 1] : null;
}

function main() {
  const argv = process.argv.slice(2);
  const version = argValue('version', argv);
  const sha256 = argValue('sha256', argv);
  const url = argValue('url', argv);
  process.stdout.write(formula({ version, sha256, ...(url ? { url } : {}) }));
}

if (process.argv[1] && process.argv[1].endsWith('homebrew-formula.mjs')) main();
