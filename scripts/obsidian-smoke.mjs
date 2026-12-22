#!/usr/bin/env node
/**
 * QA-6 (#380) — Obsidian runtime/pilot smoke harness.
 *
 * Drives a *pilot* Obsidian vault through `obsidian-cli eval` for runtime paths
 * that unit tests cannot cover (metadataCache/TFile.stat refresh, syncEnabled
 * disk reconcile, plugin state). Reactive editor/checkbox and modal paths print
 * an explicit manual checklist with exact steps and an evidence template.
 *
 * Safety:
 * - `--vault <path>` is required (no machine-local default).
 * - `--confirm-pilot` is required; the main `Thinkpad` vault is refused by name.
 * - Never prints secrets (only boolean hasToken / counts / flags).
 * - Probe note lives under `TTS-Smoke/` and is removed in `finally`.
 * - `data.json` changes are backed up to the OS temp dir and restored byte-for-byte.
 *
 * Usage:
 *   node scripts/obsidian-smoke.mjs --vault <pilot-vault-path> --confirm-pilot
 *   node scripts/obsidian-smoke.mjs --vault <pilot-vault-path> --confirm-pilot --mode run --groups plugin,metadata,sync-control --out <file>
 *   TTS_SMOKE_VAULT=<path> node scripts/obsidian-smoke.mjs --confirm-pilot
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
	copyFileSync,
	existsSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const PLUGIN_ID_DEFAULT = 'tickticksync-abyss';
const PROBE_FOLDER = 'TTS-Smoke';
const MAIN_VAULT_BASENAME = 'Thinkpad';

function usage(exitCode = 0) {
	console.log(`Usage:
  node scripts/obsidian-smoke.mjs --vault <pilot-vault-path> --confirm-pilot [options]

Options:
  --vault <path>        Pilot vault filesystem path (or TTS_SMOKE_VAULT env). Required.
  --confirm-pilot       Required acknowledgement: never run on the main vault.
  --vault-name <name>   Obsidian CLI vault name (default: basename of --vault).
  --plugin-id <id>      Plugin id (default: ${PLUGIN_ID_DEFAULT}).
  --mode <mode>         dry-run (default) or run. run enables the metadata probe note.
  --groups <list>       Comma-separated: plugin,metadata,sync-control,reactive,modals,reload,all
                        Default: plugin,metadata,sync-control.
  --out <file>          Write a markdown evidence report.
  --timeout-ms <ms>     Per-eval timeout (default 20000).
  --help                Show this help.

The harness never touches the main \`Thinkpad\` vault and never prints tokens/passwords.`);
	process.exit(exitCode);
}

function parseArgs(argv) {
	const out = { groups: null, mode: 'dry-run', timeoutMs: 20000 };
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		const next = () => {
			if (i + 1 >= argv.length) throw new Error(`Missing value for ${a}`);
			return argv[++i];
		};
		switch (a) {
			case '--help':
			case '-h':
				usage(0);
				break;
			case '--vault':
				out.vault = next();
				break;
			case '--vault-name':
				out.vaultName = next();
				break;
			case '--plugin-id':
				out.pluginId = next();
				break;
			case '--mode':
				out.mode = next();
				break;
			case '--groups':
				out.groups = next().split(',').map(s => s.trim()).filter(Boolean);
				break;
			case '--out':
				out.out = next();
				break;
			case '--timeout-ms':
				out.timeoutMs = Number(next());
				break;
			case '--confirm-pilot':
				out.confirmPilot = true;
				break;
			default:
				throw new Error(`Unknown argument: ${a}`);
		}
	}
	return out;
}

let opts;
try {
	opts = parseArgs(process.argv.slice(2));
} catch (e) {
	console.error(String(e.message ?? e));
	usage(2);
}

const vaultPath = resolve(opts.vault || process.env.TTS_SMOKE_VAULT || '');
if (!opts.vault && !process.env.TTS_SMOKE_VAULT) {
	console.error('Missing --vault <path> (or TTS_SMOKE_VAULT). No machine-local defaults.');
	usage(2);
}
if (!existsSync(vaultPath) || !statSync(vaultPath).isDirectory()) {
	console.error('Vault path is not a directory:', vaultPath);
	process.exit(2);
}
if (basename(vaultPath) === MAIN_VAULT_BASENAME) {
	console.error(`Refusing to run on the main vault "${MAIN_VAULT_BASENAME}". Use the pilot vault.`);
	process.exit(2);
}
if (!opts.confirmPilot) {
	console.error('Refusing to run without --confirm-pilot (acknowledge this is a pilot vault, never the main vault).');
	process.exit(2);
}
if (!['dry-run', 'run'].includes(opts.mode)) {
	console.error('--mode must be dry-run or run');
	process.exit(2);
}

const pluginId = opts.pluginId || PLUGIN_ID_DEFAULT;
const vaultName = opts.vaultName || basename(vaultPath);
const pluginDir = join(vaultPath, '.obsidian', 'plugins', pluginId);
const manifestPath = join(pluginDir, 'manifest.json');
const dataPath = join(pluginDir, 'data.json');
const mainJsPath = join(pluginDir, 'main.js');
if (!existsSync(manifestPath)) {
	console.error(`Plugin manifest not found: ${manifestPath}`);
	process.exit(2);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const buildVersion = manifest.version ?? 'unknown';
const mainSha = existsSync(mainJsPath)
	? createHash('sha256').update(readFileSync(mainJsPath)).digest('hex')
	: '';
const dataBefore = existsSync(dataPath) ? JSON.parse(readFileSync(dataPath, 'utf8')) : {};
const safeDataSummary = {
	version: dataBefore.version ?? null,
	syncEnabled: dataBefore.syncEnabled !== false,
	profile: {
		abyssTasksFormat: !!dataBefore.abyssTasksFormat,
		projectSchemeEnabled: !!dataBefore.projectSchemeEnabled,
	},
	pushScopeFolders: Array.isArray(dataBefore.syncScopeFolders) ? dataBefore.syncScopeFolders.length : 0,
	syncedLists: Array.isArray(dataBefore.syncedLists) ? dataBefore.syncedLists.length : 0,
	hasToken: !!dataBefore.token,
};

function cliEval(code) {
	const stdout = execFileSync('obsidian-cli', [`vault=${vaultName}`, 'eval', `code=${code}`], {
		encoding: 'utf8',
		timeout: opts.timeoutMs,
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	const raw = stdout.trim();
	const body = raw.startsWith('=>') ? raw.slice(2).trim() : raw;
	if (!body) return null;
	try {
		return JSON.parse(body);
	} catch {
		return body;
	}
}

function pluginSnapshot() {
	return cliEval(`(() => {
		const p = app.plugins.getPlugin(${JSON.stringify(pluginId)});
		if (!p) return JSON.stringify({ loaded: false });
		const snap = typeof p.getSmokeSnapshot === 'function'
			? p.getSmokeSnapshot()
			: {
				pluginId: p.manifest?.id ?? ${JSON.stringify(pluginId)},
				version: p.manifest?.version ?? null,
				settingsReady: !!p.settingsReady,
				syncRunning: !!p.syncRunning,
				eventHandlerRegistered: !!p.eventHandlerService,
				serviceInitialized: !!p.service?.initialized,
				activeFile: app.workspace.getActiveFile()?.path ?? null,
			};
		return JSON.stringify({ loaded: true, ...snap });
	})()`);
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const results = [];
function record(group, status, detail) {
	results.push({ group, status, detail });
	const icon = status === 'pass' ? 'PASS' : status === 'fail' ? 'FAIL' : status.toUpperCase();
	console.log(`[${icon}] ${group}: ${detail}`);
}

async function groupPlugin() {
	const snap = pluginSnapshot();
	const pass = !!snap?.loaded && snap.settingsReady === true && snap.version === buildVersion;
	record(
		'plugin',
		pass ? 'pass' : 'fail',
		JSON.stringify({
			loaded: !!snap?.loaded,
			version: snap?.version ?? null,
			buildVersion,
			settingsReady: snap?.settingsReady ?? null,
			eventHandlerRegistered: snap?.eventHandlerRegistered ?? null,
			serviceInitialized: snap?.serviceInitialized ?? null,
			syncEnabled: snap?.syncEnabled ?? null,
			profile: snap?.profile ?? null,
			hasSmokeSnapshot: 'profile' in (snap ?? {}),
			activeFile: snap?.activeFile ?? null,
		}),
	);
	return snap;
}

async function groupMetadata() {
	if (opts.mode !== 'run') {
		record('metadata-refresh', 'not-run', 'dry-run mode: pass --mode run to create the probe note');
		return;
	}
	const probeName = `smoke-${Date.now()}.md`;
	const probePath = `${PROBE_FOLDER}/${probeName}`;
	let createdFolder = false;
	try {
		const created = cliEval(`(async () => {
			const folder = ${JSON.stringify(PROBE_FOLDER)};
			const path = ${JSON.stringify(probePath)};
			let createdFolder = false;
			if (!app.vault.getAbstractFileByPath(folder)) {
				await app.vault.createFolder(folder);
				createdFolder = true;
			}
			const existing = app.vault.getAbstractFileByPath(path);
			if (existing) await app.vault.delete(existing, true);
			const file = await app.vault.create(path, '# Initial smoke\\n\\nplain text\\n');
			return JSON.stringify({ path: file.path, mtime: file.stat?.mtime ?? 0, createdFolder });
		})()`);
		createdFolder = !!created?.createdFolder;
		const initialMtime = Number(created?.mtime ?? 0);
		await sleep(50);
		const absPath = join(vaultPath, probePath);
		writeFileSync(absPath, '# Updated smoke\n\n- item one\n', 'utf8');

		const deadline = Date.now() + 6000;
		let state = null;
		while (Date.now() < deadline) {
			state = cliEval(`(async () => {
				const path = ${JSON.stringify(probePath)};
				const f = app.vault.getAbstractFileByPath(path);
				if (!f) return JSON.stringify({ exists: false });
				const cache = app.metadataCache.getFileCache(f);
				let text = '';
				try { text = await app.vault.read(f); } catch {}
				return JSON.stringify({
					exists: true,
					mtime: f.stat?.mtime ?? 0,
					headings: (cache?.headings ?? []).map(h => h.heading),
					listItems: (cache?.listItems ?? []).length,
					hasUpdatedText: text.includes('Updated smoke'),
				});
			})()`);
			if (
				state?.exists &&
				state.mtime > initialMtime &&
				Array.isArray(state.headings) &&
				state.headings.includes('Updated smoke') &&
				state.listItems >= 1 &&
				state.hasUpdatedText
			) {
				break;
			}
			await sleep(250);
		}
		const pass =
			!!state?.exists &&
			state.mtime > initialMtime &&
			state.headings?.includes('Updated smoke') &&
			state.listItems >= 1 &&
			state.hasUpdatedText;
		record(
			'metadata-refresh',
			pass ? 'pass' : 'fail',
			JSON.stringify({ probePath, initialMtime, state }),
		);
	} finally {
		try {
			cliEval(`(async () => {
				const path = ${JSON.stringify(probePath)};
				const f = app.vault.getAbstractFileByPath(path);
				if (f) await app.vault.delete(f, true);
				const folder = app.vault.getAbstractFileByPath(${JSON.stringify(PROBE_FOLDER)});
				if (folder && ${createdFolder ? 'true' : 'false'}) {
					try { await app.vault.delete(folder, true); } catch {}
				}
				return JSON.stringify({ cleaned: true });
			})()`);
		} catch (e) {
			console.error('Cleanup warning (probe note):', String(e.message ?? e));
		}
	}
}

async function groupSyncControl(snap) {
	if (typeof snap?.syncEnabled !== 'boolean') {
		record(
			'sync-control',
			'not-run',
			'installed build lacks getSmokeSnapshot(); disk summary: ' + JSON.stringify(safeDataSummary),
		);
		return;
	}
	if (!existsSync(dataPath)) {
		record('sync-control', 'not-run', 'data.json missing');
		return;
	}
	const backupDir = mkdtempSync(join(tmpdir(), 'tts-smoke-'));
	const backupPath = join(backupDir, 'data.json');
	copyFileSync(dataPath, backupPath);
	const original = readFileSync(dataPath, 'utf8');
	let modified = false;
	try {
		const disk = JSON.parse(original);
		const originalEnabled = disk.syncEnabled !== false;
		disk.syncEnabled = false;
		writeFileSync(dataPath, JSON.stringify(disk, null, 2) + '\n');
		modified = true;

		cliEval(`(async () => { const p = app.plugins.getPlugin(${JSON.stringify(pluginId)}); if (p?.onExternalSettingsChange) await p.onExternalSettingsChange(); return JSON.stringify({ ok: true }); })()`);
		await sleep(100);
		const afterOff = pluginSnapshot();
		const scheduled = cliEval(`(async () => {
			const p = app.plugins.getPlugin(${JSON.stringify(pluginId)});
			if (!p?.scheduledSynchronization) return JSON.stringify({ ok: false, error: 'missing scheduledSynchronization' });
			const r = await p.scheduledSynchronization(false, 'scheduled');
			return JSON.stringify(r);
		})()`);
		const offPass = afterOff?.syncEnabled === false && scheduled?.ok === true;
		record(
			'sync-control',
			offPass ? 'pass' : 'fail',
			JSON.stringify({
				diskToggledTo: false,
				memorySyncEnabled: afterOff?.syncEnabled ?? null,
				scheduledWhenOff: scheduled,
				originalEnabled,
			}),
		);
	} finally {
		if (modified) {
			try {
				writeFileSync(dataPath, original, 'utf8');
				cliEval(`(async () => { const p = app.plugins.getPlugin(${JSON.stringify(pluginId)}); if (p?.onExternalSettingsChange) await p.onExternalSettingsChange(); return JSON.stringify({ ok: true }); })()`);
				await sleep(100);
				// Restore exact bytes after the plugin's external-settings hydrate/save.
				writeFileSync(dataPath, original, 'utf8');
				const restored = pluginSnapshot();
				record(
					'sync-control-restore',
					restored?.syncEnabled === (JSON.parse(original).syncEnabled !== false) ? 'pass' : 'fail',
					JSON.stringify({ restoredSyncEnabled: restored?.syncEnabled ?? null }),
				);
			} catch (e) {
				record('sync-control-restore', 'fail', String(e.message ?? e));
			}
		}
		try {
			rmSync(backupDir, { recursive: true, force: true });
		} catch {}
	}
}

async function groupReload(snap) {
	if (opts.mode !== 'run') {
		record('reload', 'not-run', 'dry-run mode: pass --mode run to exercise plugin reload');
		return;
	}
	if (typeof snap?.syncEnabled !== 'boolean') {
		record('reload', 'not-run', 'installed build lacks getSmokeSnapshot()');
		return;
	}
	if (!existsSync(dataPath)) {
		record('reload', 'not-run', 'data.json missing');
		return;
	}
	const original = readFileSync(dataPath, 'utf8');
	let modified = false;
	try {
		const disk = JSON.parse(original);
		disk.syncEnabled = false;
		writeFileSync(dataPath, JSON.stringify(disk, null, 2) + '\n');
		modified = true;
		cliEval(`(async () => { const p = app.plugins.getPlugin(${JSON.stringify(pluginId)}); if (p?.onExternalSettingsChange) await p.onExternalSettingsChange(); return JSON.stringify({ ok: true }); })()`);
		execFileSync('obsidian-cli', [`vault=${vaultName}`, 'plugin:reload', `id=${pluginId}`], {
			encoding: 'utf8',
			timeout: opts.timeoutMs,
			stdio: ['ignore', 'pipe', 'pipe'],
		});
		const deadline = Date.now() + 15000;
		let after = null;
		while (Date.now() < deadline) {
			await sleep(300);
			try {
				after = pluginSnapshot();
				if (after?.loaded && after.settingsReady && after.eventHandlerRegistered) break;
			} catch {}
		}
		const pass =
			!!after?.loaded &&
			after.settingsReady === true &&
			after.version === buildVersion &&
			after.syncEnabled === false &&
			after.eventHandlerRegistered === true;
		record(
			'reload',
			pass ? 'pass' : 'fail',
			JSON.stringify({
				after: {
					loaded: !!after?.loaded,
					version: after?.version ?? null,
					settingsReady: after?.settingsReady ?? null,
					syncEnabled: after?.syncEnabled ?? null,
					eventHandlerRegistered: after?.eventHandlerRegistered ?? null,
				},
				startupSyncSkippedBySyncEnabledFalse: after?.syncEnabled === false,
			}),
		);
	} finally {
		if (modified) {
			try {
				writeFileSync(dataPath, original, 'utf8');
				cliEval(`(async () => { const p = app.plugins.getPlugin(${JSON.stringify(pluginId)}); if (p?.onExternalSettingsChange) await p.onExternalSettingsChange(); return JSON.stringify({ ok: true }); })()`);
				await sleep(100);
				writeFileSync(dataPath, original, 'utf8');
			} catch (e) {
				record('reload-restore', 'fail', String(e.message ?? e));
			}
		}
	}
}

function recordManual() {
	record(
		'reactive',
		'manual',
		'editor-change debounce, line-settle, vault.modify, checkbox click — follow runbook checklist',
	);
	record(
		'modals',
		'manual',
		'mass/delete confirm + orphan/rematch cancel paths — follow runbook checklist',
	);
}

const MANUAL_CHECKLIST = [
	{
		group: 'reactive create/update/complete/reopen',
		steps: [
			'Pilot vault only; confirm Sync Control master switch is ON and token is present.',
			'Create/open an in-scope note; add `- [ ] TTS smoke reactive create` and pause >5s (editor-change debounce).',
			'Confirm one TickTick task is created and a ticktick_id marker is written; no duplicate.',
			'Edit the title; pause >5s; confirm TickTick title updates (no duplicate).',
			'Click the checkbox in the editor; confirm TickTick task completes.',
			'Uncheck the checkbox; confirm TickTick task reopens.',
			'From an Abyss view (no editor-change), modify the line via vault.modify; confirm the 1.2s debounce pushes.',
			'Click a task-list checkbox DOM element while the editor has focus; confirm checkbox-click path runs; repeat without focus and confirm it does not.',
			'Delete the probe task line, then run manual Synchronize; confirm only then a delete confirmation appears.',
		],
	},
	{
		group: 'metadataCache / file.stat refresh',
		steps: [
			'Write a heading and list item into an Abyss Tasks/project note directly on disk (external editor).',
			'Wait for Obsidian watcher; confirm the Abyss Tasks view shows the new heading/list without restarting the plugin.',
			'Check `TFile.stat.mtime` and `metadataCache.getFileCache` reflect the external write (automated in --mode run).',
		],
	},
	{
		group: 'sync control',
		steps: [
			'Turn «Enable automatic and reactive sync» OFF in Settings; confirm data.json syncEnabled=false.',
			'Hand-edit data.json syncEnabled=false while memory is ON; trigger a reactive edit; confirm no TickTick write (disk reconcile).',
			'Reload the plugin/startup while syncEnabled=false; confirm no startup sync and settings remain intact.',
			'Turn syncEnabled back ON; confirm scheduled/reactive paths resume; manual Synchronize still works while OFF.',
		],
	},
	{
		group: 'modals / confirmations',
		steps: [
			'Create 11+ synced tasks, delete them in the vault, run Synchronize; confirm mass-delete guard modal shows count and reasons.',
			'Choose Cancel / Don’t delete; confirm TickTick tasks remain.',
			'Open Check sync cache; trigger orphan modal; choose Leave TickTick alone (Cancel); confirm no Add/Delete.',
			'Trigger Sync discrepancies Confirm with id+filePath rows; choose Rebind; confirm no TickTick delete; repeat with Cancel.',
			'Press Esc on each modal; confirm it behaves as Cancel and does not silently proceed.',
		],
	},
	{
		group: 'upgrade/reload isolation (optional)',
		steps: [
			'Back up pilot data.json; run `obsidian-cli vault=<pilot> plugin:reload id=<plugin-id>` (or --groups reload in --mode run).',
			'Confirm manifest version matches build, settingsReady=true, syncedLists/statusListMappings/tagListMappings intact, syncEnabled unchanged.',
			'Confirm no startup sync while syncEnabled=false; restore backup if needed.',
		],
	},
];

async function main() {
	console.log(
		JSON.stringify(
			{
				vault: vaultName,
				pluginId,
				buildVersion,
				mainJsSha256: mainSha,
				mode: opts.mode,
				groups: opts.groups ?? ['plugin', 'metadata', 'sync-control'],
				dataSummary: safeDataSummary,
			},
			null,
			2,
		),
	);

	const requested = opts.groups ?? ['plugin', 'metadata', 'sync-control'];
	const groups = requested.includes('all')
		? ['plugin', 'metadata', 'sync-control', 'reactive', 'modals', 'reload']
		: requested;
	const has = (g) => groups.includes(g);

	let snap = null;
	if (has('plugin')) snap = await groupPlugin();
	else snap = pluginSnapshot();
	if (has('metadata')) await groupMetadata();
	if (has('sync-control')) await groupSyncControl(snap);
	if (has('reactive') || has('modals')) recordManual();
	if (has('reload')) await groupReload(snap);

	const failed = results.some(r => r.status === 'fail');
	const outcome = failed ? 'fail' : results.some(r => r.status === 'manual' || r.status === 'not-run') ? 'partial' : 'pass';

	const evidence = buildEvidence(outcome);
	if (opts.out) {
		writeFileSync(opts.out, evidence, 'utf8');
		console.log('Evidence written:', opts.out);
	}
	console.log(JSON.stringify({ outcome, results }, null, 2));
	process.exit(failed ? 1 : 0);
}

function buildEvidence(outcome) {
	const lines = [
		`# Obsidian runtime smoke — ${new Date().toISOString().slice(0, 10)} (${opts.mode})`,
		'',
		'| Field | Value |',
		'|-------|-------|',
		`| Vault | \`${vaultName}\` (pilot) |`,
		`| Plugin | \`${pluginId}\` manifest **${buildVersion}** |`,
		`| main.js sha256 | \`${mainSha.slice(0, 12)}…\` |`,
		`| Mode | \`${opts.mode}\` |`,
		`| Outcome | **${outcome}** |`,
		`| Date | ${new Date().toISOString()} |`,
		'',
		'## Data summary (no secrets)',
		'',
		'```json',
		JSON.stringify(safeDataSummary, null, 2),
		'```',
		'',
		'## Automated groups',
		'',
		'| Group | Status | Detail |',
		'|-------|--------|--------|',
		...results.map(r => `| ${r.group} | **${r.status}** | ${String(r.detail).replace(/\|/g, '\\|')} |`),
		'',
		'## Manual checklist (exact steps)',
		'',
		...MANUAL_CHECKLIST.flatMap(section => [
			`### ${section.group}`,
			'',
			...section.steps.map((s, i) => `${i + 1}. [ ] ${s}`),
			'',
		]),
		'## Cleanup / rollback',
		'',
		'- Probe note under `TTS-Smoke/` is deleted in `finally`; folder removed if the harness created it.',
		'- `data.json` is backed up to the OS temp dir and restored byte-for-byte after sync-control/reload checks.',
		'- If interrupted: delete `TTS-Smoke/smoke-*.md`, restore `data.json` from the temp backup (or vault backup), reload the plugin.',
		'- Never run this harness on the main vault; the script refuses `Thinkpad` by name.',
		'',
	];
	return lines.join('\n');
}

main().catch(e => {
	console.error(e?.stack ?? e);
	process.exit(1);
});
