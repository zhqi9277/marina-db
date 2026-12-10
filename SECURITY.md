# Security Policy

Marina runs local development databases and stores connection settings in the runtime directory. Reports about authentication, path handling, archive extraction, process spawning, and desktop IPC are welcome. 中文：安全报告请使用下方私有渠道，不要先发公开 Issue。

## Supported versions

| Version | Supported |
| --- | --- |
| Latest published CLI / desktop release | Yes |
| Older releases | Fixes land in the latest release |

## Reporting a vulnerability

Use GitHub's private vulnerability reporting: **Security → Report a vulnerability** on <https://github.com/zhqi9277/marina-db/security/advisories/new>.

Please include:

- The affected component: CLI, core, engine packaging, or desktop app.
- Version output from `marina about`, plus OS, architecture, and Node.js version.
- Steps to reproduce and the observed impact.
- A proof of concept when available; attach logs instead of large archives.

You should receive an acknowledgement within three working days. We will keep the report private while a fix is prepared, then publish an advisory with credit if you want it.

## Local data notes

- `state.json` holds local development credentials in plain text. Use throwaway credentials and keep the runtime directory in a user-owned location.
- Services bind to loopback by default. Changing a port or configuration can expose a service; review the effective config after edits.
- Install engine archives from the published catalog. When using `--file`, verify the source and checksum before installation.
- The desktop app uses IPC instead of a network port. Keep `nodeIntegration` off and the preload API allowlist small when changing the shell.
