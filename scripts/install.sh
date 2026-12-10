#!/bin/sh
# One-line installer for the published Marina CLI.
#
#   curl -fsSL https://raw.githubusercontent.com/zhqi9277/marina-db/main/scripts/install.sh | sh
#   MARINA_VERSION=0.6.0 sh scripts/install.sh
#
# Installs into $HOME/.local by default so no sudo is needed.
set -eu

PACKAGE='@zhqi9277/marina-db'
VERSION=${MARINA_VERSION:-latest}
PREFIX=${MARINA_INSTALL_PREFIX:-$HOME/.local}
BIN_DIR="$PREFIX/bin"

case "$VERSION" in
  ''|*[!A-Za-z0-9._-]*)
    echo "error: invalid MARINA_VERSION '$VERSION'" >&2
    exit 1
    ;;
esac

NODE_BIN=$(command -v node || true)
NPM_BIN=$(command -v npm || true)
if [ -z "$NODE_BIN" ] || [ -z "$NPM_BIN" ]; then
  echo "error: Node.js 18.17+ and npm are required" >&2
  exit 1
fi

if ! "$NODE_BIN" -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major > 18 || (major === 18 && minor >= 17) ? 0 : 1)'; then
  echo "error: Marina needs Node.js >= 18.17, found $("$NODE_BIN" --version)" >&2
  exit 1
fi

mkdir -p "$BIN_DIR"
"$NPM_BIN" install -g --prefix "$PREFIX" "$PACKAGE@$VERSION"

if [ ! -x "$BIN_DIR/marina" ]; then
  echo "error: npm install finished without $BIN_DIR/marina" >&2
  exit 1
fi

echo
"$BIN_DIR/marina" --version
echo
echo "installed: $BIN_DIR/marina"

case ":$PATH:" in
  *":$BIN_DIR:"*)
    echo "ok: $BIN_DIR is already on PATH"
    ;;
  *)
    echo "note: add $BIN_DIR to PATH:"
    echo "  export PATH=\"$BIN_DIR:\$PATH\""
    ;;
esac
