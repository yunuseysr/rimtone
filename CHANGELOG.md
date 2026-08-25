# Changelog

## 0.4.0

- Renamed the extension from Workspace Beacon to Rimtone; settings and commands now live under
  `rimtone.*` instead of `workspaceBeacon.*`
- No functional changes

## 0.3.0

- Tint the title bar (top) as well, so the workspace colour now frames all three edges
- Add `workspaceBeacon.applyToTitleBar`, on by default
- Write only `commandCenter.background`, `commandCenter.activeBackground` and
  `menubar.selectionBackground` from the title bar chrome — the remaining command centre and menu
  bar colours already derive from `titleBar.activeForeground`, and staying out of them leaves VS
  Code's Modern UI derivation intact
- Keep clearing those unwritten `commandCenter.*`, `menubar.*` and `sash.hoverBorder` keys, so a
  workspace carried over from Peacock still hands that chrome back to VS Code
- Note in the beacon tooltip when `window.titleBarStyle` is `native`, where the top edge cannot be
  tinted

## 0.2.0

- Tint the activity bar (left) and status bar (bottom) via `workbench.colorCustomizations`,
  instead of only colouring a single status bar item
- Clear inherited Peacock `titleBar.*`, `commandCenter.*`, and `sash.hoverBorder` keys so the
  top edge stays untinted
- Pick foreground text by WCAG contrast ratio so both bars agree on their text shade
- Move the chosen colour from workspace state to the `workspaceBeacon.color` setting
- Add `workspaceBeacon.applyToActivityBar` and `workspaceBeacon.applyToStatusBar`

## 0.1.0

- Initial release
- Automatic per-workspace color
- Palette and custom hex selection
- Workspace name toggle
- Modern UI compatible Status Bar beacon
