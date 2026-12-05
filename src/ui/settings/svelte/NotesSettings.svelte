<script lang="ts">
	import { parseTagMappingText, tagMappingToText } from '@/tagMapping';
	import { parseStatusMappingText, statusMappingToText } from '@/statusMapping';
	import { parseStatusListText, statusListToText } from '@/statusListMapping';
	import { parseProjectMappingText, projectMappingToText } from '@/projectMapping';
	import { getSettings } from '@/settings';
	import type TickTickSync from '@/main';
	import './SettingsStyles.css';
	import { onMount } from 'svelte';
	import { settingsStore } from '@/ui/settings/settingsstore';
	import {
		NOTEBOOK_FOLDER_HELP,
		NOTEBOOK_FOLDER_LABEL,
		NOTEBOOK_INBOX_WARN,
		STATUS_LIST_MAPPING_HELP,
		STATUS_LIST_MAPPING_LABEL,
		STATUS_LIST_WINS_BANNER,
		STATUS_TAG_MAPPING_HELP,
		STATUS_TAG_MAPPING_LABEL,
		SYNC_TASK_DESCRIPTIONS_HELP,
		SYNC_TASK_DESCRIPTIONS_LABEL,
		notebookFolderLooksLikeInboxOrCapture,
	} from '@/ui/settings/settingsUxNames';
	import {
		STATUS_LIST_OFF_RO_BANNER,
		STATUS_LIST_OFF_RO_LABEL,
		statusListTableInactive,
		statusListTableVisible,
	} from '@/ui/settings/settingsUxVisibility';

	export let plugin: TickTickSync;

	let syncNotes: boolean = false;
	let syncNotebook: boolean = false;
	let notebookFolder: string = 'TickTick Notebook';
	let abyssTasksFormat: boolean = false;
	let abyssIndent: 'tab' | 'spaces' = 'tab';
	let syncNoteContextTags: boolean = true;
	let syncAbyssCommentsViaApi: boolean = true;
	let scheduledAsStartDate: boolean = false;
	let tagMappingText = '';
	let statusMappingText = '';
	let statusListMappingText = '';
	let projectMappingText = '';
	let onTickTickDeletion: 'ask' | 'cancel' = 'ask';
	let autoCleanupDatabase = false;
	let notesHydrated = false;

	$: schemeEnabled = $settingsStore.projectSchemeEnabled ?? getSettings().projectSchemeEnabled ?? false;
	// R3 (#332): status → list table is read-only while the flag is OFF with the Abyss config.
	$: statusListSlice = {
		projectSchemeEnabled: schemeEnabled,
		abyssTasksFormat,
		statusListMappings:
			($settingsStore.statusListMappings?.length ?? 0) > 0
				? $settingsStore.statusListMappings
				: (getSettings().statusListMappings ?? []),
		syncScopeFolders:
			($settingsStore.syncScopeFolders?.length ?? 0) > 0
				? $settingsStore.syncScopeFolders
				: (getSettings().syncScopeFolders ?? []),
	};
	$: statusListInactive = statusListTableInactive(statusListSlice);
	$: statusListVisible = statusListTableVisible(statusListSlice);

	async function saveFormat() {
		if (!notesHydrated || !plugin.settingsReady) return;
		settingsStore.update(s => ({
			...s,
			abyssTasksFormat,
			abyssIndent,
			syncNoteContextTags,
			syncAbyssCommentsViaApi,
			scheduledAsStartDate,
			tagMappings: parseTagMappingText(tagMappingText),
			statusMappings: parseStatusMappingText(statusMappingText),
			statusListMappings: parseStatusListText(statusListMappingText),
			projectMappings: parseProjectMappingText(projectMappingText),
			onTickTickDeletion,
			autoCleanupDatabase,
		}));
		await plugin.saveSettings();
	}

	let delimiterOption: 'none' | 'custom' = 'none';
	let customDelimiter: string = '';
	let previewExample = '';

	onMount(() => {
		syncNotes = $settingsStore.syncNotes;
		syncNotebook = $settingsStore.syncNotebook ?? false;
		notebookFolder = $settingsStore.notebookFolder || 'TickTick Notebook';
		abyssTasksFormat = $settingsStore.abyssTasksFormat ?? false;
		abyssIndent = $settingsStore.abyssIndent ?? 'tab';
		syncNoteContextTags = $settingsStore.syncNoteContextTags ?? true;
		syncAbyssCommentsViaApi = $settingsStore.syncAbyssCommentsViaApi ?? true;
		scheduledAsStartDate = $settingsStore.scheduledAsStartDate ?? false;
		tagMappingText = tagMappingToText($settingsStore.tagMappings);
		statusMappingText = statusMappingToText($settingsStore.statusMappings);
		statusListMappingText = statusListToText($settingsStore.statusListMappings);
		projectMappingText = projectMappingToText($settingsStore.projectMappings);
		onTickTickDeletion = $settingsStore.onTickTickDeletion ?? 'ask';
		autoCleanupDatabase = $settingsStore.autoCleanupDatabase ?? false;
		if ($settingsStore.noteDelimiter === '' || $settingsStore.noteDelimiter == null) {
			delimiterOption = 'none';
			customDelimiter = '';
		} else {
			delimiterOption = 'custom';
			customDelimiter = $settingsStore.noteDelimiter;
		}
		updatePreview();
		notesHydrated = true;
	});

	$: if (!notesHydrated && plugin.settingsReady) {
		syncNotes = $settingsStore.syncNotes;
		syncNotebook = $settingsStore.syncNotebook ?? false;
		notebookFolder = $settingsStore.notebookFolder || 'TickTick Notebook';
		abyssTasksFormat = $settingsStore.abyssTasksFormat ?? false;
		abyssIndent = $settingsStore.abyssIndent ?? 'tab';
		syncNoteContextTags = $settingsStore.syncNoteContextTags ?? true;
		syncAbyssCommentsViaApi = $settingsStore.syncAbyssCommentsViaApi ?? true;
		scheduledAsStartDate = $settingsStore.scheduledAsStartDate ?? false;
		tagMappingText = tagMappingToText($settingsStore.tagMappings);
		statusMappingText = statusMappingToText($settingsStore.statusMappings);
		statusListMappingText = statusListToText($settingsStore.statusListMappings);
		projectMappingText = projectMappingToText($settingsStore.projectMappings);
		onTickTickDeletion = $settingsStore.onTickTickDeletion ?? 'ask';
		autoCleanupDatabase = $settingsStore.autoCleanupDatabase ?? false;
		notesHydrated = true;
	}

	async function saveNotebook() {
		if (!notesHydrated || !plugin.settingsReady) return;
		settingsStore.update(s => ({
			...s,
			syncNotebook,
			notebookFolder: notebookFolder.trim() || 'TickTick Notebook',
		}));
		await plugin.saveSettings();
	}

	function handleOptionChange(option: 'none' | 'custom') {
		delimiterOption = option;
		if (option === 'none') {
			customDelimiter = '';
			saveDelimiter('');
		} else if (!customDelimiter) {
			customDelimiter = '---';
			saveDelimiter(customDelimiter);
		}
		updatePreview();
	}

	async function saveDelimiter(value: string) {
		settingsStore.update(s => ({ ...s, noteDelimiter: value }));
		await plugin.saveSettings();
	}

	function handleCustomChange(e: Event) {
		const input = e.target as HTMLInputElement;
		customDelimiter = input.value;
		saveDelimiter(customDelimiter);
		updatePreview();
	}

	function updatePreview() {
		previewExample =
			delimiterOption === 'none'
				? '☐ Task Title \n   Note 1\n   Note 2'
				: `☐ Task Title \n   ${customDelimiter}\n   Note 1\n   Note 2\n   ${customDelimiter}`;
	}
</script>
<div class="default-cursor">
	<div class="notes-settings">
		<p class="setting-item-description" style="margin-bottom: 1em;">
			How task lines and note bodies look in Obsidian. List allow-list, tag → list routing, and project scheme are
			in <strong>Sync Control → GTD and projects</strong>.
		</p>

		<div class="setting-item">
			<div class="setting-item-info">
				<div class="setting-item-name">{SYNC_TASK_DESCRIPTIONS_LABEL}</div>
				<div class="setting-item-description">{SYNC_TASK_DESCRIPTIONS_HELP}</div>
			</div>
			<div class="setting-item-control">
				<label class="checkbox-container" class:is-enabled={syncNotes}>
					<input
						type="checkbox"
						bind:checked={syncNotes}
						on:change={async () => {
							settingsStore.update(s => ({ ...s, syncNotes: syncNotes }));
							await plugin.saveSettings();
						}}
					/>
				</label>
			</div>
		</div>

		<div class="setting-item">
			<div class="setting-item-info">
				<div class="setting-item-name">Sync TickTick Notebook</div>
				<div class="setting-item-description">
					Opt-in. Write TickTick Notebook items (<code>kind: NOTE</code>) as markdown under a vault folder
					(TT→vault only). Not the same as <strong>{SYNC_TASK_DESCRIPTIONS_LABEL}</strong> above. Default off.
				</div>
			</div>
			<div class="setting-item-control">
				<label class="checkbox-container" class:is-enabled={syncNotebook}>
					<input type="checkbox" bind:checked={syncNotebook} on:change={saveNotebook} />
				</label>
			</div>
		</div>
		{#if syncNotebook}
			<div class="setting-item">
				<div class="setting-item-info">
					<div class="setting-item-name">{NOTEBOOK_FOLDER_LABEL}</div>
					<div class="setting-item-description">{NOTEBOOK_FOLDER_HELP}</div>
					{#if notebookFolderLooksLikeInboxOrCapture(notebookFolder)}
						<div class="setting-item-description tts-ux-warn">{NOTEBOOK_INBOX_WARN}</div>
					{/if}
				</div>
				<div class="setting-item-control">
					<input
						type="text"
						bind:value={notebookFolder}
						on:change={saveNotebook}
						placeholder="TickTick Notebook"
						style="width: 14em"
					/>
				</div>
			</div>
		{/if}

		<div class="setting-item">
			<div class="setting-item-info">
				<div class="setting-item-name">On TickTick deletion</div>
				<div class="setting-item-description">
					Ask (confirmation dialog) or mark the line cancelled <code>[-]</code> and detach it from sync.
				</div>
			</div>
			<div class="setting-item-control">
				<select class="dropdown" bind:value={onTickTickDeletion} on:change={saveFormat}>
					<option value="ask">Ask</option>
					<option value="cancel">Mark cancelled &amp; detach</option>
				</select>
			</div>
		</div>

		<div class="setting-item">
			<div class="setting-item-info">
				<div class="setting-item-name">Auto clean up database</div>
				<div class="setting-item-description">Forget files deleted from the vault without asking.</div>
			</div>
			<div class="setting-item-control">
				<label class="checkbox-container" class:is-enabled={autoCleanupDatabase}>
					<input type="checkbox" bind:checked={autoCleanupDatabase} on:change={saveFormat} />
				</label>
			</div>
		</div>

		<div class="setting-item">
			<div class="setting-item-info">
				<div class="setting-item-name">Sync ⏳ scheduled as TickTick start date</div>
				<div class="setting-item-description">
					When a task has ⏳ and no 🛫, ⏳ is sent as TickTick start date and comes back as ⏳.
				</div>
			</div>
			<div class="setting-item-control">
				<label class="checkbox-container" class:is-enabled={scheduledAsStartDate}>
					<input type="checkbox" bind:checked={scheduledAsStartDate} on:change={saveFormat} />
				</label>
			</div>
		</div>

		<div class="setting-item">
			<div class="setting-item-info">
				<div class="setting-item-name">Abyss Tasks format — turning this off changes how lists and symbols sync</div>
				<div class="setting-item-description">
					Store notes as <code>- &gt; </code> description lines and <code>- </code> comment lines. Overrides
					note delimiter when enabled.
				</div>
				<div class="setting-item-description">
					While OFF with the Abyss config present: checkbox symbols follow the status → list map (kept lossless),
					bodies under checkboxes may detach from the task line, tags rewrite in classic style, and list stubs
					can reappear. A manual Synchronize in that state asks for confirmation once per session
					(see «Leaving Abyss mode» in Settings docs).
				</div>
			</div>
			<div class="setting-item-control">
				<label class="checkbox-container" class:is-enabled={abyssTasksFormat}>
					<input type="checkbox" bind:checked={abyssTasksFormat} on:change={saveFormat} />
				</label>
			</div>
		</div>

		{#if abyssTasksFormat}
			<div class="setting-item">
				<div class="setting-item-info">
					<div class="setting-item-name">Note / project context tags</div>
					<div class="setting-item-description">
						Push <code>note/&lt;file&gt;</code> and <code>proj/&lt;moc&gt;</code> to TickTick for filter views (like Abyss source note). Not written on the Obsidian line.
					</div>
				</div>
				<div class="setting-item-control">
					<label class="checkbox-container" class:is-enabled={syncNoteContextTags}>
						<input type="checkbox" bind:checked={syncNoteContextTags} on:change={saveFormat} />
					</label>
				</div>
			</div>
			<div class="setting-item">
				<div class="setting-item-info">
					<div class="setting-item-name">TickTick Comments API</div>
					<div class="setting-item-description">
						Sync Abyss comment lines to TickTick <strong>Comments</strong> (activity panel), not into task description <code>Comments:</code> text.
					</div>
				</div>
				<div class="setting-item-control">
					<label class="checkbox-container" class:is-enabled={syncAbyssCommentsViaApi}>
						<input type="checkbox" bind:checked={syncAbyssCommentsViaApi} on:change={saveFormat} />
					</label>
				</div>
			</div>
			<div class="setting-item">
				<div class="setting-item-info">
					<div class="setting-item-name">Abyss child indent</div>
					<div class="setting-item-description">
						Indent for <code>- &gt;</code>/comment lines (match Obsidian "Use tabs").
					</div>
				</div>
				<div class="setting-item-control">
					<select class="dropdown" bind:value={abyssIndent} on:change={saveFormat}>
						<option value="tab">Tab</option>
						<option value="spaces">4 spaces</option>
					</select>
				</div>
			</div>
			<div class="setting-item">
				<div class="setting-item-info">
					<div class="setting-item-name">{STATUS_TAG_MAPPING_LABEL}</div>
					<div class="setting-item-description">{STATUS_TAG_MAPPING_HELP}</div>
				</div>
				<div class="setting-item-control">
					<textarea rows="4" bind:value={statusMappingText} on:change={saveFormat}></textarea>
				</div>
			</div>
		{/if}

		{#if statusListVisible}
			{#if statusListInactive}
				<div class="setting-item tts-ux-inactive-banner">
					<div class="setting-item-info">
						<div class="setting-item-description tts-ux-warn">{STATUS_LIST_OFF_RO_BANNER}</div>
					</div>
				</div>
			{:else if (statusListMappingText.trim().length > 0) || (($settingsStore.statusListMappings?.length ?? 0) > 0)}
				<div class="setting-item tts-ux-inactive-banner">
					<div class="setting-item-info">
						<div class="setting-item-description tts-ux-warn">{STATUS_LIST_WINS_BANNER}</div>
					</div>
				</div>
			{/if}
			<div class="setting-item">
				<div class="setting-item-info">
					<div class="setting-item-name">{statusListInactive ? STATUS_LIST_OFF_RO_LABEL : STATUS_LIST_MAPPING_LABEL}</div>
					<div class="setting-item-description">
						{STATUS_LIST_MAPPING_HELP}
						{#if !statusListInactive}
							Stage tags <code>gtd/*</code> no longer move the list; they are stripped on sync rewrite.
							<code>[x]</code>/<code>[-]</code> complete/cancel (list unchanged).
						{/if}
					</div>
				</div>
				<div class="setting-item-control">
					<textarea rows="6" bind:value={statusListMappingText} on:change={saveFormat}
						readonly={statusListInactive}
						aria-disabled={statusListInactive}
						class:tts-readonly={statusListInactive}
						placeholder={" = TTS-Inbox\n/ = TTS-WIP\n! = TTS-nextAction\n? = TTS-waitingFor\n= = TTS-Planned\n~ = TTS-someDay"}></textarea>
				</div>
			</div>
		{/if}

		<div class="setting-item">
			<div class="setting-item-info">
				<div class="setting-item-name">Tag mapping</div>
				<div class="setting-item-description">Obsidian tag → TickTick tag name, one per line.</div>
			</div>
			<div class="setting-item-control">
				<textarea
					rows="5"
					bind:value={tagMappingText}
					on:change={saveFormat}
					placeholder="obsidian/tag = ticktick-tag"
				></textarea>
			</div>
		</div>

		{#if !schemeEnabled}
			<div class="setting-item">
				<div class="setting-item-info">
					<div class="setting-item-name">Project mapping (legacy)</div>
					<div class="setting-item-description">
						Note or folder → TickTick list. Not used when <strong>project scheme</strong> is on (configure in
						GTD and projects).
					</div>
				</div>
				<div class="setting-item-control">
					<textarea rows="4" bind:value={projectMappingText} on:change={saveFormat}></textarea>
				</div>
			</div>
		{/if}

		{#if syncNotes && !abyssTasksFormat}
			<div class="setting-item delimiter-settings">
				<div class="setting-item-info">
					<div class="setting-item-name">Note delimiter</div>
					<div class="setting-item-description">
						Separator between task title and note lines (next TickTick update).
					</div>
				</div>
			</div>
			<div class="setting-item delimiter-settings">
				<div class="setting-item-info">
					<select
						class="dropdown"
						bind:value={delimiterOption}
						on:change={() => handleOptionChange(delimiterOption)}
					>
						<option value="none">No delimiter</option>
						<option value="custom">Custom</option>
					</select>
					{#if delimiterOption === 'custom'}
						<input
							type="text"
							placeholder="e.g. ---"
							bind:value={customDelimiter}
							on:input={handleCustomChange}
							maxlength={61}
							style="margin-left:0.5em; width:10em"
						/>
					{/if}
					<div class="delimiter-preview">
						<p>Preview:</p>
						<span><pre>{previewExample}</pre></span>
					</div>
				</div>
			</div>
		{/if}

	</div>
</div>
