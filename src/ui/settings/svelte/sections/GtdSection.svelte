<script lang="ts">
	import CollapsibleSection from '@/ui/settings/svelte/sections/CollapsibleSection.svelte';
	import { createEventDispatcher, onMount } from 'svelte';
	import { Notice } from 'obsidian';
	import { refreshSettingsStore, settingsStore } from '@/ui/settings/settingsstore';
	import { getSettings } from '@/settings';
	import { wouldWipeGtdFromDisk } from '@/settingsMerge';
	import { isListAllowed, lineListToText, parseLineList } from '@/syncScope';
	import { projectsVersion } from '@/projectsVersion';
	import { parseTagListText, tagListToText } from '@/listMapping';
	import {
		PULL_FILTER_EMPTY_BADGE,
		PULL_FILTER_EMPTY_TOOLTIP,
		PULL_FILTER_TAG_HELP,
		PULL_FILTER_TAG_LABEL,
		SYNCED_LISTS_HELP,
		SYNCED_LISTS_LABEL,
		SYNCED_LISTS_REMOVE_STALE,
		SYNCED_LISTS_STALE_HELP,
		syncTagEmptyBadgeVisible,
	} from '@/ui/settings/settingsUxCopy';
	import {
		GTD_STAGE_INACTIVE_BANNER,
		GTD_TAG_LIST_INACTIVE_LABEL,
		GTD_TAG_LIST_MAPPING_LABEL,
		HUB_HIDDEN_NOTE,
		TASKS_FOLDER_LABEL,
		hideHubSingleTasksFile,
		hideOrInactiveGtdStageMapping,
		tasksFolderHelp,
	} from '@/ui/settings/settingsUxVisibility';
	import {
		GTD_STAGE_HEADING,
		GTD_STAGE_HELP,
		LEAN_PROJECT_TEMPLATE_WARN,
		PROJECT_SCHEME_HELP,
		PROJECT_SCHEME_LABEL,
		PROJECT_TEMPLATE_HELP,
		PROJECT_TEMPLATE_LABEL,
		projectTemplateLooksHeavyMoc,
	} from '@/ui/settings/settingsUxNames';

	export let open = false;
	export let plugin;

	const dispatch = createEventDispatcher();
	function handleHeaderClick() {
		dispatch('toggle');
	}

	let lists: Array<{ id: string; name: string }> = [];
	let listsError = '';
	let listsLoading = false;
	let reloadAgain = false;
	let mounted = false;
	/** True after plugin loadSettings finished and fields were filled from the store (blocks empty UI saves). */
	let gtdHydrated = false;
	let tasksFolder = '';
	let scopeText = '';
	let projectsFolder = '';
	let projectsListName = '';
	let newTasksFile = '';
	let projectTemplatePath = '';
	let tagListText = '';
	let gtdStageVia: 'list' | 'tag' = 'list';
	let syncTag = '';
	let syncTagDebounce: ReturnType<typeof setTimeout> | undefined;

	/** Prefer module settings (post–loadSettings) when the Svelte store is still on defaults. */
	$: syncedLists =
		($settingsStore.syncedLists?.length ?? 0) > 0
			? $settingsStore.syncedLists
			: (getSettings().syncedLists ?? []);
	$: schemeEnabled = $settingsStore.projectSchemeEnabled ?? getSettings().projectSchemeEnabled ?? false;
	$: abyssGtdSlice = {
		projectSchemeEnabled: schemeEnabled,
		abyssTasksFormat: $settingsStore.abyssTasksFormat ?? getSettings().abyssTasksFormat,
		syncScopeFolders:
			($settingsStore.syncScopeFolders?.length ?? 0) > 0
				? $settingsStore.syncScopeFolders
				: (getSettings().syncScopeFolders ?? []),
		statusListMappings:
			($settingsStore.statusListMappings?.length ?? 0) > 0
				? $settingsStore.statusListMappings
				: (getSettings().statusListMappings ?? []),
	};
	$: hubHidden = hideHubSingleTasksFile(abyssGtdSlice);
	$: stageMappingInactive = hideOrInactiveGtdStageMapping(abyssGtdSlice);
	$: settingsListCount = syncedLists.length;
	$: checkboxLists = buildCheckboxLists(lists, syncedLists);
	// entries that match no known list (typo / renamed list): shown so they can be fixed in data.json
	$: unknownEntries = lists.length ? syncedLists.filter(e => !lists.some(l => isListAllowed([e], l))) : [];
	// the checkbox list is built from the TickTick project cache, which is filled by a login: reload when the token changes
	$: token = $settingsStore.token;
	$: if (mounted && token) void refreshLists();
	// plugin start / login finished filling the list cache
	$: if (mounted && $projectsVersion) void refreshLists();

	function buildCheckboxLists(
		apiLists: Array<{ id: string; name: string }>,
		synced: string[],
	): Array<{ id: string; name: string }> {
		const out = new Map<string, { id: string; name: string }>();
		for (const l of apiLists) out.set(l.name.toLowerCase(), l);
		for (const entry of synced) {
			if (apiLists.some(l => isListAllowed([entry], l))) continue;
			const byId = apiLists.find(l => l.id === entry);
			if (byId) {
				out.set(byId.name.toLowerCase(), byId);
				continue;
			}
			const key = String(entry).toLowerCase();
			if (!out.has(key)) out.set(key, { id: '', name: String(entry) });
		}
		return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
	}

	/** Fill inputs from disk-backed getSettings() first (store may lag behind loadSettings). */
	function loadFields() {
		const s = getSettings();
		tasksFolder = s.TickTickTasksFilePath ?? '/';
		scopeText = lineListToText(s.syncScopeFolders);
		projectsFolder = s.projectsFolder ?? '';
		projectsListName = s.projectsListName ?? '';
		newTasksFile = s.newTasksFile ?? '';
		projectTemplatePath = s.projectTemplatePath ?? '';
		tagListText = tagListToText(s.tagListMappings);
		gtdStageVia = s.gtdStageVia === 'tag' ? 'tag' : 'list';
		syncTag = s.SyncTag ?? '';
		if (($settingsStore.syncedLists?.length ?? 0) === 0 && (s.syncedLists?.length ?? 0) > 0) {
			refreshSettingsStore();
		}
	}

	async function refreshLists() {
		if (listsLoading) { reloadAgain = true; return; } // cache refilled while loading: run once more after
		listsLoading = true;
		reloadAgain = false;
		listsError = '';
		try {
			const projects = await plugin?.service?.getProjects?.();
			if (!projects) throw new Error('TickTick is not connected yet (login at plugin start did not finish or failed).');
			lists = projects.slice().sort((a, b) => a.name.localeCompare(b.name));
		} catch (e) {
			// keep the previous lists and never touch the saved selection
			listsError = e instanceof Error ? e.message : String(e);
		} finally {
			listsLoading = false;
			if (reloadAgain) void refreshLists();
		}
	}

	onMount(() => {
		loadFields();
		mounted = true; // triggers the first refreshLists() when logged in
		if (plugin.settingsReady) {
			gtdHydrated = true;
		} else if ((getSettings().syncedLists?.length ?? 0) > 0 || (getSettings().tagListMappings?.length ?? 0) > 0) {
			gtdHydrated = true;
		}
		if (!$settingsStore.token) void refreshLists();
	});

	$: if (mounted && plugin.settingsReady && !gtdHydrated) {
		loadFields();
		gtdHydrated = true;
	}

	$: if (mounted && gtdHydrated && !tagListText.trim() && (getSettings().tagListMappings?.length ?? 0) > 0) {
		loadFields();
	}

	async function save(patch: Record<string, unknown>) {
		if (!mounted || !gtdHydrated || !plugin.settingsReady) return;
		const preview = { ...getSettings(), ...patch };
		let onDisk: Record<string, unknown> | null = null;
		try {
			onDisk = (await plugin.loadData()) as Record<string, unknown> | null;
		} catch {
			/* loadData failed — saveSettings will re-read */
		}
		if (wouldWipeGtdFromDisk(preview, onDisk)) {
			console.error('TickTickSync: blocked GTD UI save that would wipe data.json', patch);
			new Notice('GTD save blocked — settings on disk were kept. Reload the plugin, then use Import GTD if needed.');
			loadFields();
			refreshSettingsStore();
			return;
		}
		settingsStore.update(s => ({ ...s, ...patch }));
		await plugin.saveSettings();
	}

	async function toggleList(list: { id: string; name: string }, checked: boolean) {
		const rest = syncedLists.filter(e => !isListAllowed([e], list));
		await save({ syncedLists: checked ? [...rest, list.name] : rest });
	}

	async function removeStaleEntry(entry: string) {
		await save({ syncedLists: syncedLists.filter(e => e !== entry) });
	}

	async function removeAllStaleEntries() {
		if (!unknownEntries.length) return;
		const stale = new Set(unknownEntries);
		await save({ syncedLists: syncedLists.filter(e => !stale.has(e)) });
	}

	// one field per save: editing one input must never rewrite the others
	const saveTasksFolder = () => save({ TickTickTasksFilePath: tasksFolder.trim() || '/' });
	const saveScope = () => save({ syncScopeFolders: parseLineList(scopeText) });
	const saveProjectsFolder = () => save({ projectsFolder: projectsFolder.trim() });
	const saveProjectsListName = () => save({ projectsListName: projectsListName.trim() || 'Projects' });
	const saveNewTasksFile = () => save({ newTasksFile: newTasksFile.trim() });
	const saveProjectTemplate = () => save({ projectTemplatePath: projectTemplatePath.trim() });
	const saveTagList = () => save({ tagListMappings: parseTagListText(tagListText) });
	const saveStageVia = () => save({ gtdStageVia });

	function handleSyncTagInput(value: string) {
		syncTag = value;
		if (syncTagDebounce) clearTimeout(syncTagDebounce);
		syncTagDebounce = setTimeout(() => {
			void save({ SyncTag: value.trim() });
		}, 600);
	}

	async function toggleScheme(e: Event) {
		await save({ projectSchemeEnabled: (e.target as HTMLInputElement).checked });
	}

	async function applySafeDefaults() {
		await save({
			automaticSynchronizationInterval: 0,
			enableFullVaultSync: false,
			fileLinksInTickTick: 'noLink',
			taskLinksInObsidian: 'noLink',
			stopInjectingTickTickTag: true,
		});
		plugin.reloadInterval?.();
		new Notice('Safe GTD defaults applied: no auto sync, no links in titles, no ticktick tag pushed.');
	}

	const GTD_EXPORT_KEYS = [
		'TickTickTasksFilePath',
		'syncedLists',
		'syncScopeFolders',
		'projectsFolder',
		'projectsListName',
		'projectSchemeEnabled',
		'tagListMappings',
		'gtdStageVia',
		'newTasksFile',
		'projectTemplatePath',
		'SyncTag',
		'projectsListId',
		'defaultProjectId',
		'defaultProjectName',
		'abyssTasksFormat',
	] as const;

	function gtdExportPayload(s: typeof $settingsStore) {
		const cfg: Record<string, unknown> = {};
		for (const k of GTD_EXPORT_KEYS) cfg[k] = s[k];
		return cfg;
	}

	async function copyConfig() {
		await navigator.clipboard.writeText(JSON.stringify(gtdExportPayload($settingsStore), null, 2));
		new Notice('GTD settings copied as JSON.');
	}

	async function importConfig() {
		let raw: string;
		try {
			raw = await navigator.clipboard.readText();
		} catch {
			new Notice('Could not read clipboard.');
			return;
		}
		let parsed: Record<string, unknown>;
		try {
			parsed = JSON.parse(raw) as Record<string, unknown>;
		} catch {
			new Notice('Clipboard is not valid JSON.');
			return;
		}
		const patch: Record<string, unknown> = {};
		for (const k of GTD_EXPORT_KEYS) {
			if (k in parsed) patch[k] = parsed[k];
		}
		if (!Object.keys(patch).length) {
			new Notice('No GTD keys found in JSON.');
			return;
		}
		loadFields();
		await save(patch);
		loadFields();
		new Notice('GTD settings imported from clipboard JSON.');
	}
</script>

<CollapsibleSection
	title="GTD and projects"
	shortDesc="Which lists and folders sync, project notes, tag → list"
	open={open}
	on:headerClick={handleHeaderClick}
>
	<div class="setting-item-description">
		{SYNCED_LISTS_HELP}
	</div>

	<div class="setting-item tts-synced-lists-block">
		<div class="setting-item-info" style="width: 100%;">
			<div class="setting-item-name">{SYNCED_LISTS_LABEL}</div>
			<div class="setting-item-description">
				{SYNCED_LISTS_HELP}
				Matched by list name. If you rename a list in TickTick, tick the new name. With project scheme on, tick
				<strong>Projects</strong> too.
			</div>
			<div class="tts-synced-lists-panel">
				<div class="setting-item-description" style="margin-bottom: 0.5em;">
					{#if settingsListCount > 0}
						Allow-list has {settingsListCount} saved entr{settingsListCount === 1 ? 'y' : 'ies'}
						{#if !lists.length && listsError}
							(TickTick API unavailable — checkboxes use live lists when available).
						{/if}
					{:else}
						No lists saved — use <strong>Import GTD from clipboard</strong> or merge a preset into plugin data
						while Obsidian is closed.
					{/if}
				</div>
				<div class="tts-synced-lists-checks">
					{#each checkboxLists as list}
						<label class="tts-synced-list-row">
							<input
								type="checkbox"
								checked={syncedLists.some(e => isListAllowed([e], list))}
								on:change={(e) => toggleList(list, (e.target as HTMLInputElement).checked)}
							/>
							<span>{list.name}</span>
						</label>
					{/each}
				</div>
				{#if listsError}
					<div class="setting-item-description" style="color: var(--text-error)">
						Could not load TickTick lists: {listsError} Your saved selection is unchanged.
					</div>
				{:else if !lists.length && !listsLoading}
					<div class="setting-item-description">
						No lists yet. Lists load after login (Access Control). Saved selection is kept.
					</div>
				{/if}
				<button class="tts-maint-secondary" type="button" on:click={refreshLists} disabled={listsLoading}>
					Reload lists
				</button>
				{#if unknownEntries.length}
					<div class="tts-synced-lists-stale">
						<div class="setting-item-description">{SYNCED_LISTS_STALE_HELP}</div>
						<ul class="tts-synced-lists-stale-ul">
							{#each unknownEntries as entry}
								<li class="tts-synced-list-row">
									<code>{entry}</code>
									<button
										type="button"
										class="tts-maint-secondary"
										on:click={() => removeStaleEntry(entry)}
									>
										{SYNCED_LISTS_REMOVE_STALE}
									</button>
								</li>
							{/each}
						</ul>
						{#if unknownEntries.length > 1}
							<button type="button" class="tts-maint-secondary" on:click={removeAllStaleEntries}>
								Remove all stale entries
							</button>
						{/if}
					</div>
				{/if}
			</div>
		</div>
	</div>

	<div class="setting-item">
		<div class="setting-item-info">
			<div class="setting-item-name">
				{PULL_FILTER_TAG_LABEL}
				{#if syncTagEmptyBadgeVisible(syncTag)}
					<span class="tts-pull-all-badge" title={PULL_FILTER_EMPTY_TOOLTIP}>{PULL_FILTER_EMPTY_BADGE}</span>
				{/if}
			</div>
			<div class="setting-item-description">
				{PULL_FILTER_TAG_HELP}
				Pilot example: <code>tts-test</code>. Subject to extra filters below when set.
			</div>
		</div>
		<div class="setting-item-control">
			<input
				type="text"
				value={syncTag}
				placeholder="e.g. tts-test (empty = pull ALL)"
				title={syncTagEmptyBadgeVisible(syncTag) ? PULL_FILTER_EMPTY_TOOLTIP : undefined}
				on:input={(e) => handleSyncTagInput((e.target as HTMLInputElement).value)}
			/>
		</div>
	</div>

	<div class="setting-item">
		<div class="setting-item-info">
			<div class="setting-item-name">{TASKS_FOLDER_LABEL}</div>
			<div class="setting-item-description">
				{tasksFolderHelp(abyssGtdSlice)}
			</div>
		</div>
		<div class="setting-item-control">
			<input type="text" bind:value={tasksFolder} on:change={saveTasksFolder} placeholder="30 Tasks/TickTick" />
		</div>
	</div>

	<div class="setting-item">
		<div class="setting-item-info">
			<div class="setting-item-name">Push scope folders</div>
			<div class="setting-item-description">
				One folder per line (prefix match, e.g. <code>00 Inbox/</code>). Lines outside these folders are never
				sent to TickTick. Empty = no restriction. The tasks folder and projects folder always count.
			</div>
		</div>
		<div class="setting-item-control">
			<textarea rows="4" bind:value={scopeText} on:change={saveScope} placeholder="00 Inbox/&#10;10 Projects/"></textarea>
		</div>
	</div>

	<div class="setting-item">
		<div class="setting-item-info">
			<div class="setting-item-name">{PROJECT_SCHEME_LABEL}</div>
			<div class="setting-item-description">{PROJECT_SCHEME_HELP}</div>
		</div>
		<div class="setting-item-control">
			<label class="checkbox-container" class:is-enabled={schemeEnabled}>
				<input type="checkbox" checked={schemeEnabled} on:change={toggleScheme} />
			</label>
		</div>
	</div>

	<div class="setting-item">
		<div class="setting-item-info">
			<div class="setting-item-name">Projects folder</div>
			<div class="setting-item-description">Where project notes live, e.g. <code>10 Projects</code>.</div>
		</div>
		<div class="setting-item-control">
			<input type="text" bind:value={projectsFolder} on:change={saveProjectsFolder} placeholder="10 Projects" />
		</div>
	</div>

	<div class="setting-item">
		<div class="setting-item-info">
			<div class="setting-item-name">Projects list name</div>
			<div class="setting-item-description">TickTick list whose root tasks are projects.</div>
		</div>
		<div class="setting-item-control">
			<input type="text" bind:value={projectsListName} on:change={saveProjectsListName} placeholder="Projects" />
		</div>
	</div>

	<div class="setting-item">
		<div class="setting-item-info">
			<div class="setting-item-name">{PROJECT_TEMPLATE_LABEL}</div>
			<div class="setting-item-description">{PROJECT_TEMPLATE_HELP}</div>
			{#if projectTemplateLooksHeavyMoc(projectTemplatePath)}
				<div class="setting-item-description tts-ux-warn">{LEAN_PROJECT_TEMPLATE_WARN}</div>
			{/if}
		</div>
		<div class="setting-item-control">
			<input type="text" bind:value={projectTemplatePath} on:change={saveProjectTemplate} placeholder="60 templates/lean-project.md" />
		</div>
	</div>

	<div class="setting-item tts-gtd-stage-heading">
		<div class="setting-item-info">
			<div class="setting-item-name">{GTD_STAGE_HEADING}</div>
			<div class="setting-item-description">{GTD_STAGE_HELP}</div>
		</div>
	</div>

	{#if stageMappingInactive}
		<div class="setting-item tts-ux-inactive-banner">
			<div class="setting-item-info">
				<div class="setting-item-name">{GTD_TAG_LIST_INACTIVE_LABEL}</div>
				<div class="setting-item-description">{GTD_STAGE_INACTIVE_BANNER}</div>
			</div>
		</div>
	{:else}
		<div class="setting-item">
			<div class="setting-item-info">
				<div class="setting-item-name">{GTD_TAG_LIST_MAPPING_LABEL}</div>
				<div class="setting-item-description">
					{#if gtdStageVia === 'tag'}
						One per line: <code>gtd/next = gtd/next</code>. The Obsidian tag is a TickTick tag. A TickTick filter on that tag is the view. Changing the tag on either side rewrites the other. The task stays on its list.
					{:else}
						One per line: <code>gtd/next = nextAction</code>. The Obsidian tag selects the TickTick list and is not sent as a tag. Moving the task to another mapped list rewrites the tag.
					{/if}
				</div>
			</div>
			<div class="setting-item-control">
				<select bind:value={gtdStageVia} on:change={saveStageVia}>
					<option value="list">Tag → list</option>
					<option value="tag">Tag → tag</option>
				</select>
				<textarea rows="4" bind:value={tagListText} on:change={saveTagList} placeholder={gtdStageVia === 'tag' ? 'gtd/next = gtd/next' : 'gtd/next = nextAction'}></textarea>
			</div>
		</div>
	{/if}

	{#if hubHidden}
		<div class="setting-item-description tts-ux-merged-note">{HUB_HIDDEN_NOTE}</div>
	{:else}
		<div class="setting-item">
			<div class="setting-item-info">
				<div class="setting-item-name">Single tasks file (hub mode)</div>
				<div class="setting-item-description">
					Optional. Every list is written to this one file, e.g. <code>30 Tasks/TickTick/Tasks.md</code>; no
					per-list files. Empty = one file per list.
				</div>
			</div>
			<div class="setting-item-control">
				<input type="text" bind:value={newTasksFile} on:change={saveNewTasksFile} placeholder="" />
			</div>
		</div>
	{/if}

	<div class="setting-item tts-gtd-presets-block">
		<div class="setting-item-info" style="width: 100%;">
			<div class="setting-item-name">GTD presets / backup</div>
			<div class="setting-item-description">
				Tools for this tab only. They do not run Synchronize and do not change TickTick.
			</div>
			<div class="tts-gtd-presets-panel">
				<div class="tts-gtd-preset-row">
					<button type="button" class="tts-maint-secondary" on:click={applySafeDefaults}>
						Apply safe defaults
					</button>
					<div class="setting-item-description">
						Sets: auto-sync off, full-vault sync off, no file links in titles, stop injecting
						<code>#ticktick</code>. Does <strong>not</strong> change Synced lists or folders.
					</div>
				</div>
				<div class="tts-gtd-preset-row">
					<button type="button" class="tts-maint-secondary" on:click={copyConfig}>
						Copy GTD settings (JSON)
					</button>
					<div class="setting-item-description">
						Copies allow-list / folders / maps / SyncTag to the clipboard for backup or another vault.
					</div>
				</div>
				<div class="tts-gtd-preset-row">
					<button type="button" class="tts-maint-secondary" on:click={importConfig}>
						Import GTD from clipboard
					</button>
					<div class="setting-item-description">
						Pastes that JSON back into settings. Overwrites GTD fields — undo via vault backup if wrong.
					</div>
				</div>
			</div>
		</div>
	</div>
</CollapsibleSection>
