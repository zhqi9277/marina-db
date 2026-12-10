# Mirrors

The default catalog is:

```text
https://raw.githubusercontent.com/zhqi9277/marina-db/engine-catalog/manifest.json
```

If that host is slow or blocked, use the Gitee manifest mirror:

```sh
export MARINA_CATALOG_URL=https://gitee.com/zhqi9277/marina/raw/engine-catalog/manifest.json
marina remote
```

This mirror serves the catalog only. Artifact URLs inside the manifest still point to GitHub Releases.

## Offline installs

Download a verified archive, then install it directly:

```sh
marina install redis@7.4.11 --file ./redis-7.4.11-linux-x64.tar.gz
```

## Self-hosted mirrors

Keep each file name, size and SHA-256 identical to the official manifest, then point `MARINA_CATALOG_URL` at your manifest or use `MARINA_CATALOG_FILE` with a local copy.
