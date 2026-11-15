# Rimtone

A small, privacy-friendly workspace identity extension for VS Code.

## Why

Every window looks the same once you have five checkouts open. Rimtone gives each
workspace a colour and paints it on the three edges you see without looking for them: the
**title bar** across the top, the **activity bar** on the left, and the **status bar** along the
bottom.

The editor chrome is left alone — the point is a peripheral frame, not a repainted workbench.

## Install

Build the extension package and install it:

```bash
git clone https://github.com/yunuseysr/rimtone.git
cd rimtone
npm install
npm run package
code --install-extension rimtone-0.4.0.vsix
```

or in VS Code: Extensions view → `⋯` → **Install from VSIX…**. Requires VS Code 1.96+
(VS Code–based editors such as VSCodium work too).

## How it works

The colour is written into `workbench.colorCustomizations` in the workspace's
`.vscode/settings.json`, which is what VS Code actually reads to tint those surfaces. The
extension owns a fixed set of `titleBar.*`, `activityBar*`, and `statusBar*` keys: it rewrites
those on every apply and leaves any other customization in the file untouched.

### Modern UI

With `workbench.experimental.modernUI` enabled, two things follow from the title bar tint, both
by VS Code's own design rather than anything Rimtone forces:

- VS Code publishes `titleBar.activeBackground` as the `--modern-ui-shell-background` CSS
  variable, so the workspace colour also becomes the shell the floating panels sit on. The tint
  reaches the gutters between panels, not just the strip at the top.
- `titleBar.border` is dropped on the main window, so there is no seam to hide. Rimtone still
  writes it for auxiliary windows and the classic layout.

The command centre and the menu bar ride in the title bar, and most of their palette already
derives from `titleBar.activeForeground`. Rimtone leaves those keys unset so Modern UI keeps
deriving them, and writes only the three whose stock values are picked by theme kind rather than
by the tint — `commandCenter.background`, `commandCenter.activeBackground`, and
`menubar.selectionBackground`. Without those a light tint under a dark theme leaves the command
centre pill invisible.

Any other `commandCenter.*`, `menubar.*`, or `sash.hoverBorder` key is cleared, so a workspace
carried over from Peacock hands that chrome back to VS Code.

> **Native title bar:** tinting the top edge needs `window.titleBarStyle` set to `custom`, which
> is the default. Under `native` the window manager paints the title bar and the tint cannot
> reach it; Rimtone's tooltip says so when that is the case.

## Features

- Stable automatic colour derived from the workspace path
- 12-colour built-in palette, plus custom hex
- Foreground text shade picked by WCAG contrast ratio, not a fixed threshold
- Per-surface toggles for the title bar, activity bar, and status bar
- Optional workspace name in the status bar
- No network access, no telemetry

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `rimtone.color` | `""` | Hex colour, e.g. `#42B883`. Empty derives one from the workspace path. |
| `rimtone.applyToTitleBar` | `true` | Tint the top edge, and the Modern UI shell with it. |
| `rimtone.applyToActivityBar` | `true` | Tint the left edge. |
| `rimtone.applyToStatusBar` | `true` | Tint the bottom edge. |
| `rimtone.showName` | `true` | Show the workspace name next to the beacon. |
| `rimtone.alignment` | `left` | Which side of the status bar the beacon sits on. |
| `rimtone.priority` | `10000` | Ordering within that side. |

## Commands

Open the Command Palette and search for `Rimtone`:

- **Select Workspace Color**
- **Enter Custom Hex Color**
- **Use Automatic Workspace Color**
- **Toggle Workspace Name**
- **Reset Workspace Identity** — removes Rimtone's keys and its settings from the workspace

Clicking the beacon also opens the colour selector.

## Development

```bash
npm install
npm run compile
```

Press `F5` in VS Code to launch an Extension Development Host.

## Package a VSIX

```bash
npm run package
code --install-extension rimtone-0.4.0.vsix --force
```

## Security

Rimtone makes no network requests, executes no shell commands, reads no project files,
and collects no telemetry. Its only write is to `workbench.colorCustomizations` in the workspace
settings. Its complete behaviour is contained in `src/extension.ts`.
