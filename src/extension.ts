import * as vscode from 'vscode';
import { createHash } from 'node:crypto';

const SECTION = 'rimtone';
const CUSTOMIZATIONS = 'workbench.colorCustomizations';

const PALETTE = [
    { label: 'Ocean Blue', color: '#4C9AFF' },
    { label: 'Azure', color: '#1F6FD0' },
    { label: 'Cyan', color: '#22B8CF' },
    { label: 'Emerald', color: '#42B883' },
    { label: 'Green', color: '#2DA44E' },
    { label: 'Lime', color: '#8BC34A' },
    { label: 'Amber', color: '#E3A008' },
    { label: 'Orange', color: '#F97316' },
    { label: 'Red', color: '#E5484D' },
    { label: 'Rose', color: '#E85AAD' },
    { label: 'Purple', color: '#945BC4' },
    { label: 'Indigo', color: '#6366F1' }
] as const;

/** Keys Rimtone owns on the left edge (activity bar, both classic and Modern UI top layout). */
const ACTIVITY_BAR_KEYS = [
    'activityBar.background',
    'activityBar.foreground',
    'activityBar.inactiveForeground',
    'activityBar.activeBackground',
    'activityBar.activeBorder',
    'activityBar.border',
    'activityBarBadge.background',
    'activityBarBadge.foreground',
    'activityBarTop.background',
    'activityBarTop.foreground',
    'activityBarTop.inactiveForeground',
    'activityBarTop.activeBorder'
];

/** Keys Rimtone owns on the bottom edge (status bar). */
const STATUS_BAR_KEYS = [
    'statusBar.background',
    'statusBar.foreground',
    'statusBar.border',
    'statusBar.noFolderBackground',
    'statusBar.noFolderForeground',
    'statusBar.debuggingBackground',
    'statusBar.debuggingForeground',
    'statusBarItem.hoverBackground',
    'statusBarItem.remoteBackground',
    'statusBarItem.remoteForeground',
    'statusBarItem.prominentBackground',
    'statusBarItem.prominentForeground'
];

/**
 * Keys Rimtone owns on the top edge (title bar).
 *
 * Under Modern UI the title bar background is also published as the `--modern-ui-shell-background`
 * CSS variable, so this colour becomes the canvas the floating panels sit on — the tint reaches the
 * gutters as well as the strip. That is VS Code's own wiring, not something Rimtone works around.
 *
 * Only `commandCenter.background`, `commandCenter.activeBackground` and `menubar.selectionBackground`
 * are listed from the chrome that rides in the title bar. The rest of the command centre and menu bar
 * palette already derives from `titleBar.activeForeground`, and leaving those keys unset keeps VS
 * Code's own Modern UI derivation in charge.
 */
const TITLE_BAR_KEYS = [
    'titleBar.activeBackground',
    'titleBar.activeForeground',
    'titleBar.inactiveBackground',
    'titleBar.inactiveForeground',
    'titleBar.border',
    'commandCenter.background',
    'commandCenter.activeBackground',
    'menubar.selectionBackground'
];

/**
 * Peacock-era keys Rimtone never writes. Clearing them hands the command centre and menu bar
 * back to VS Code, which tints them from the title bar foreground on its own, and stops an
 * inherited workspace from painting the sashes.
 */
const FOREIGN_KEYS = [
    'commandCenter.foreground',
    'commandCenter.border',
    'commandCenter.activeForeground',
    'commandCenter.activeBorder',
    'commandCenter.inactiveForeground',
    'commandCenter.inactiveBorder',
    'menubar.selectionForeground',
    'menubar.selectionBorder',
    'sash.hoverBorder'
];

const LIGHT_TEXT = '#E7E7E7';
const DARK_TEXT = '#15202B';

let statusBarItem: vscode.StatusBarItem | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
    statusBarItem = createStatusBarItem();
    context.subscriptions.push(statusBarItem);

    context.subscriptions.push(
        vscode.commands.registerCommand(`${SECTION}.selectColor`, selectColor),
        vscode.commands.registerCommand(`${SECTION}.enterColor`, enterCustomColor),
        vscode.commands.registerCommand(`${SECTION}.useAutomaticColor`, useAutomaticColor),
        vscode.commands.registerCommand(`${SECTION}.toggleLabel`, toggleLabel),
        vscode.commands.registerCommand(`${SECTION}.reset`, reset),
        vscode.workspace.onDidChangeWorkspaceFolders(() => void apply()),
        vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration(SECTION) || event.affectsConfiguration('window.titleBarStyle')) {
                void apply();
            }
        })
    );

    await apply();
}

function createStatusBarItem(): vscode.StatusBarItem {
    const config = vscode.workspace.getConfiguration(SECTION);
    const alignment = config.get<string>('alignment', 'left') === 'right'
        ? vscode.StatusBarAlignment.Right
        : vscode.StatusBarAlignment.Left;

    const item = vscode.window.createStatusBarItem(
        `${SECTION}.identity`,
        alignment,
        config.get<number>('priority', 10000)
    );
    item.name = 'Rimtone';
    item.command = `${SECTION}.selectColor`;
    return item;
}

async function selectColor(): Promise<void> {
    const items: vscode.QuickPickItem[] = [
        { label: '$(symbol-color) Automatic', description: 'Stable colour derived from the workspace path' },
        ...PALETTE.map(entry => ({ label: `$(circle-filled) ${entry.label}`, description: entry.color })),
        { label: '$(edit) Custom hex colour', description: 'Enter a colour such as #42B883' }
    ];

    const selected = await vscode.window.showQuickPick(items, {
        title: 'Rimtone: Select Colour',
        placeHolder: 'Choose a workspace identity colour'
    });

    if (!selected) {
        return;
    }

    if (selected.label.includes('Automatic')) {
        await useAutomaticColor();
        return;
    }

    if (selected.label.includes('Custom hex')) {
        await enterCustomColor();
        return;
    }

    const match = PALETTE.find(entry => selected.description === entry.color);
    if (match) {
        await setColor(match.color);
    }
}

async function enterCustomColor(): Promise<void> {
    const value = await vscode.window.showInputBox({
        title: 'Rimtone: Custom Colour',
        prompt: 'Enter a 6-digit hexadecimal colour',
        value: resolveColor(),
        placeHolder: '#42B883',
        validateInput: input => normalizeHex(input) ? undefined : 'Use a value such as #42B883.'
    });

    const normalized = value === undefined ? undefined : normalizeHex(value);
    if (normalized) {
        await setColor(normalized);
    }
}

async function useAutomaticColor(): Promise<void> {
    await setColor('');
}

async function toggleLabel(): Promise<void> {
    const config = vscode.workspace.getConfiguration(SECTION);
    await config.update('showName', !config.get<boolean>('showName', true), target());
    await apply();
}

async function reset(): Promise<void> {
    if (!hasWorkspace()) {
        return;
    }

    const config = vscode.workspace.getConfiguration(SECTION);
    await config.update('color', undefined, target());
    await config.update('showName', undefined, target());
    await writeCustomizations(strip(readCustomizations()));

    statusBarItem?.hide();
}

/** Writes the workspace colour into `workbench.colorCustomizations` and refreshes the beacon. */
async function apply(): Promise<void> {
    if (!statusBarItem) {
        return;
    }

    const config = vscode.workspace.getConfiguration(SECTION);
    const color = resolveColor();
    const name = getWorkspaceName();

    statusBarItem.text = config.get<boolean>('showName', true)
        ? `$(circle-filled) ${name}`
        : '$(circle-filled)';
    statusBarItem.tooltip = new vscode.MarkdownString(
        `**Rimtone**\n\n` +
        `Workspace: \`${name}\`  \n` +
        `Colour: \`${color}\`  \n\n` +
        (config.get<boolean>('applyToTitleBar', true) && hasNativeTitleBar()
            ? `The title bar is drawn by the OS, so it stays untinted. ` +
              `Set \`window.titleBarStyle\` to \`custom\` to include the top edge.\n\n`
            : '') +
        `Click to change the colour.`
    );
    statusBarItem.accessibilityInformation = {
        label: `Workspace ${name}, identity colour ${color}`
    };
    statusBarItem.show();

    if (!hasWorkspace()) {
        // Nowhere to persist colour customizations — Rimtone stays a plain indicator.
        return;
    }

    // Derived once from the base colour so both edges agree on their text shade, even though
    // the activity bar sits a step lighter than the status bar.
    const foreground = contrastText(color);

    const desired = {
        ...strip(readCustomizations()),
        ...(config.get<boolean>('applyToTitleBar', true) ? titleBarColors(color, foreground) : {}),
        ...(config.get<boolean>('applyToActivityBar', true) ? activityBarColors(color, foreground) : {}),
        ...(config.get<boolean>('applyToStatusBar', true) ? statusBarColors(color, foreground) : {})
    };

    if (!sameCustomizations(readCustomizations(), desired)) {
        await writeCustomizations(desired);
    }
}

function titleBarColors(color: string, foreground: string): Record<string, string> {
    return {
        'titleBar.activeBackground': color,
        'titleBar.activeForeground': foreground,
        // VS Code composites these over the window background, which is how an unfocused window
        // reads as dimmed without picking a second colour.
        'titleBar.inactiveBackground': `${color}99`,
        'titleBar.inactiveForeground': `${foreground}99`,
        // Modern UI drops the title bar border on the main window; auxiliary windows and the
        // classic layout still draw it, and matching the tint keeps that seam invisible.
        'titleBar.border': color,
        // The stock values are white or black at low alpha chosen by theme kind, so a light tint
        // under a dark theme leaves the command centre pill invisible. Deriving the overlay from
        // the beacon's own foreground keeps it legible whichever way the contrast falls.
        'commandCenter.background': `${foreground}14`,
        'commandCenter.activeBackground': `${foreground}26`,
        'menubar.selectionBackground': `${foreground}26`
    };
}

function activityBarColors(color: string, foreground: string): Record<string, string> {
    const background = lighten(color, 0.12);

    return {
        'activityBar.background': background,
        'activityBar.foreground': foreground,
        'activityBar.inactiveForeground': `${foreground}99`,
        'activityBar.activeBackground': background,
        'activityBar.activeBorder': foreground,
        'activityBar.border': background,
        'activityBarBadge.background': foreground,
        'activityBarBadge.foreground': background,
        'activityBarTop.background': background,
        'activityBarTop.foreground': foreground,
        'activityBarTop.inactiveForeground': `${foreground}99`,
        'activityBarTop.activeBorder': foreground
    };
}

function statusBarColors(color: string, foreground: string): Record<string, string> {
    const debugging = darken(color, 0.15);

    return {
        'statusBar.background': color,
        'statusBar.foreground': foreground,
        'statusBar.border': color,
        'statusBar.noFolderBackground': color,
        'statusBar.noFolderForeground': foreground,
        'statusBar.debuggingBackground': debugging,
        'statusBar.debuggingForeground': foreground,
        'statusBarItem.hoverBackground': lighten(color, 0.12),
        'statusBarItem.remoteBackground': darken(color, 0.1),
        'statusBarItem.remoteForeground': foreground,
        'statusBarItem.prominentBackground': darken(color, 0.1),
        'statusBarItem.prominentForeground': foreground
    };
}

/**
 * Only the workspace layer. Reading the merged value would fold the user's global
 * customizations into `.vscode/settings.json` the first time the beacon writes.
 */
function readCustomizations(): Record<string, unknown> {
    const inspected = vscode.workspace
        .getConfiguration()
        .inspect<Record<string, unknown>>(CUSTOMIZATIONS);

    return inspected?.workspaceValue ?? {};
}

async function writeCustomizations(value: Record<string, unknown>): Promise<void> {
    await vscode.workspace.getConfiguration().update(
        CUSTOMIZATIONS,
        Object.keys(value).length > 0 ? value : undefined,
        target()
    );
}

/** Drops every key the beacon manages, plus the chrome keys it deliberately leaves untouched. */
function strip(customizations: Record<string, unknown>): Record<string, unknown> {
    const owned = new Set([...TITLE_BAR_KEYS, ...ACTIVITY_BAR_KEYS, ...STATUS_BAR_KEYS, ...FOREIGN_KEYS]);
    return Object.fromEntries(
        Object.entries(customizations).filter(([key]) => !owned.has(key))
    );
}

function sameCustomizations(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(key => a[key] === b[key]);
}

function target(): vscode.ConfigurationTarget {
    return vscode.ConfigurationTarget.Workspace;
}

function hasWorkspace(): boolean {
    return (vscode.workspace.workspaceFolders?.length ?? 0) > 0;
}

/** A native title bar is painted by the window manager, so `titleBar.*` never reaches it. */
function hasNativeTitleBar(): boolean {
    return vscode.workspace.getConfiguration('window').get<string>('titleBarStyle') === 'native';
}

function resolveColor(): string {
    const configured = vscode.workspace.getConfiguration(SECTION).get<string>('color', '');
    return normalizeHex(configured ?? '') ?? automaticColor(getWorkspaceIdentity());
}

async function setColor(color: string): Promise<void> {
    await vscode.workspace.getConfiguration(SECTION).update('color', color || undefined, target());
    await apply();
}

function getWorkspaceName(): string {
    return vscode.workspace.name
        ?? vscode.workspace.workspaceFolders?.[0]?.name
        ?? 'No Workspace';
}

function getWorkspaceIdentity(): string {
    const workspaceFile = vscode.workspace.workspaceFile?.fsPath;
    if (workspaceFile) {
        return workspaceFile;
    }

    const folders = vscode.workspace.workspaceFolders;
    if (folders && folders.length > 0) {
        return folders.map(folder => folder.uri.toString()).sort().join('|');
    }

    return 'empty-window';
}

function automaticColor(identity: string): string {
    const digest = createHash('sha256').update(identity).digest();
    return PALETTE[digest[0] % PALETTE.length].color;
}

function normalizeHex(value: string): string | undefined {
    const trimmed = value.trim();
    if (!trimmed) {
        return undefined;
    }

    const prefixed = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    return /^#[0-9A-Fa-f]{6}$/.test(prefixed) ? prefixed.toUpperCase() : undefined;
}

function toRgb(hex: string): [number, number, number] {
    const value = parseInt(hex.slice(1), 16);
    return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function toHex(rgb: [number, number, number]): string {
    return `#${rgb.map(channel => clamp(channel).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function clamp(channel: number): number {
    return Math.max(0, Math.min(255, Math.round(channel)));
}

function lighten(hex: string, amount: number): string {
    const rgb = toRgb(hex);
    return toHex(rgb.map(channel => channel + (255 - channel) * amount) as [number, number, number]);
}

function darken(hex: string, amount: number): string {
    const rgb = toRgb(hex);
    return toHex(rgb.map(channel => channel * (1 - amount)) as [number, number, number]);
}

/** WCAG relative luminance. */
function luminance(hex: string): number {
    const [r, g, b] = toRgb(hex).map(channel => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
    const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Picks whichever text shade reads better over the beacon colour. A fixed luminance threshold
 * puts mid-tones such as amber right on the boundary, where the two bars can disagree.
 */
function contrastText(background: string): string {
    return contrastRatio(background, DARK_TEXT) >= contrastRatio(background, LIGHT_TEXT)
        ? DARK_TEXT
        : LIGHT_TEXT;
}

export function deactivate(): void {
    statusBarItem?.dispose();
}
