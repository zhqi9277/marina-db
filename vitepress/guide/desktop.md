# Desktop app

The desktop app is an Electron shell around the same core used by the CLI. It communicates through IPC and opens no network port.

## Install

Download a `desktop-v*` release from GitHub:

- macOS: `.dmg` for Apple Silicon or Intel
- Windows: `.exe` installer with program and data directory pages
- Linux: `.AppImage`

Installers are not code-signed. On macOS, right-click and choose Open the first time; on Windows, choose **More info → Run anyway**.

## Workflow

- Install several engines at once and follow download progress in the task drawer.
- Cancel or retry a failed download.
- Start and stop instances, inspect logs and connection details.
- Copy equivalent CLI commands from detail pages.
- Check for updates in **About → Online update**.

## Data directory

The app never stores databases inside its own installation folder. macOS and Linux ask for a data directory on first launch; Windows takes it from the installer. **About → Data directory** can copy or change the path.

**About → Global command** installs a terminal launcher that uses the bundled CLI and the same data directory.
