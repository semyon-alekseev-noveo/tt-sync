// IO side of the pilot project scheme (see src/projectScheme.ts).
import { TFile, type App } from 'obsidian';
import type { PluginContext } from '@/pluginContext';
import type { ITask } from '@/api/types/Task';
import { obsidianSettingsPort, type SettingsPort } from '@/ports/settings';
import { obsidianNotifier, type NotifierPort } from '@/ports/notifier';
import { defaultStorePorts } from '@/repositories/defaults';
import type { ProjectRepositoryPort } from '@/repositories/ports';
import { isListAllowed, normalizeSyncTag, resolveProjectsList, resolveSyncedListIds, type TaskSyncLimitOptions, taskMatchesSyncLimit } from '@/syncScope';
import log from '@/utils/logger';
import { commitFrontMatter, commitVaultText, readNoteForWrite, syncRead } from '@/sync/vault-io';
import { traceWrite } from '@/services/writeTrace';
import {
	isProjectNote, isSchemeParentTask, isProjectParentDuplicateLine, isDoneStatus, planProjects, renderProjectNote, renderProjectTemplate, sanitizeTitle, planTitle, fmTags,
	STATUS_ACTIVE, STATUS_DONE, repairProjectNoteTasks, type NoteSide, type ParentSide, type Snap, stripFileLinks,
	projectTagsByPath, projectTagForPath, planProjectMarker, orphanMarkerIds, PROJECT_TAG_ROOT, isProjectTag,
} from '@/projectScheme';
import { compileProjectQuery, projectQueryRequirements, type ProjectQueryEvaluator } from '@/projectQuery';
import { parseFrontMatterText } from '@/frontMatterText';
import { readAbyssPluginData } from '@/abyssPluginData';
import { checkboxChar } from '@/statusMapping';
import type { MigrationLine, MigrationNote } from '@/projectAsTagMigration';
import { formatTaskCreateSkippedNotice, formatTaskReattachedNotice } from '@/ui/notices/taskLifecycleNotices';

export class ProjectSchemeService {
	/** parent task id -> project note path */
	private parents = new Map<string, string>();
	/** project note path -> `project/<slug>` tag (collision-safe). */
	private pathToTag = new Map<string, string>();
	/** `project/<slug>` slug -> project note path. */
	private tagToPath = new Map<string, string>();
	listId = '';
	/** Projects list is not in syncedLists: the scheme does nothing (no pull, no push). */
	private blocked = false;
	private parentLimit: TaskSyncLimitOptions = {};
	/** Abyss `projects.membershipQuery`; undefined = legacy folder+tag rule. */
	private projectQuery?: ProjectQueryEvaluator;
	private projectQuerySource?: string;
	/** Frontmatter read from disk for notes Obsidian has not indexed yet (BUG-PROJ-DESC-CACHE). */
	private diskFm = new Map<string, Record<string, unknown>>();

	constructor(
		private app: App,
		private plugin: PluginContext,
		private readonly projects: ProjectRepositoryPort = defaultStorePorts.projects,
		private readonly settings: SettingsPort = obsidianSettingsPort,
		private readonly notifier: NotifierPort = obsidianNotifier,
	) {}

	enabled(): boolean { return !!this.settings.snapshot().projectSchemeEnabled; }

	/**
	 * Hydrate projects-list id and parent map from settings + note frontmatter.
	 * `run()` does this only on a full TickTick pull. File-save pushes call
	 * `resolveForFile` earlier; without this they see an empty `listId` and
	 * create Active Zone lines on the inbox list.
	 */
	async ensurePushContext(): Promise<void> {
		if (!this.enabled()) return;
		await this.hydrateProjectQuery();
		const lists = await this.projects.getAllProjects();
		const pl = resolveProjectsList(lists, this.settings.snapshot().projectsListName, this.settings.snapshot().projectsListId);
		this.listId = pl?.id ?? '';
		this.blocked = !pl || !isListAllowed(this.settings.snapshot().syncedLists, pl);
		if (this.blocked || !this.listId) return;
		await this.warmFrontMatter();
		const notes = this.projectNotes();
		const next = new Map<string, string>();
		for (const n of notes) {
			if (n.id) next.set(n.id, n.path);
		}
		this.parents = next;
		this.hydrateProjectTags(notes);
	}
	private folder() { return (this.settings.snapshot().projectsFolder ?? '10 Projects').replace(/^\/+|\/+$/g, ''); }

	/** Read Abyss project membership once per sync; fall back to folder+tag when absent. */
	private async hydrateProjectQuery(): Promise<void> {
		const data = await readAbyssPluginData(this.app);
		const q = data?.membershipQuery?.trim();
		this.projectQuerySource = q;
		this.projectQuery = q ? compileProjectQuery(q) : undefined;
	}

	/**
	 * `metadataCache` has no entry for a note written directly to disk; parse
	 * those from disk once so frontmatter (description/status/ticktick_id) is not
	 * read as empty and does not get overwritten on the next sync.
	 */
	private async warmFrontMatter(): Promise<void> {
		const req = projectQueryRequirements(this.projectQuerySource);
		const prefixes = (req?.prefixes.length ? req.prefixes : [this.folder()])
			.map(p => p.replace(/^\/+|\/+$/g, ''))
			.filter(Boolean);
		for (const f of this.app.vault.getMarkdownFiles()) {
			if (prefixes.length && !prefixes.some(p => f.path.startsWith(`${p}/`))) continue;
			if (this.app.metadataCache.getFileCache(f)) {
				this.diskFm.delete(f.path);
				continue;
			}
			try {
				const fm = parseFrontMatterText(await readNoteForWrite(this.app, f));
				if (fm) this.diskFm.set(f.path, fm);
				else this.diskFm.delete(f.path);
			} catch (e) { log.debug(`ProjectScheme: disk frontmatter read failed for ${f.path}`, e); }
		}
	}

	/** All tags Abyss would see: frontmatter + inline tags from the metadata cache. */
	private noteTags(path: string, fm: Record<string, unknown> | undefined): string[] {
		const out = new Set(fmTags(fm));
		const f = this.app.vault.getAbstractFileByPath(path);
		if (f instanceof TFile) {
			const cache = this.app.metadataCache.getFileCache(f);
			for (const t of cache?.tags ?? []) out.add(t.tag.replace(/^#/, '').trim().toLowerCase());
		}
		return [...out];
	}

	/** Project membership: Abyss query when available, else the legacy folder+`system/project` rule. */
	private isProjectPath(path: string, fm: Record<string, unknown> | undefined): boolean {
		if (this.projectQuery) {
			return this.projectQuery({ path, tags: this.noteTags(path, fm), frontmatter: fm });
		}
		return isProjectNote(path, fm, this.folder());
	}

	/** Folder for new project notes: a single path prefix from the query, else `projectsFolder`. */
	private creationFolder(): string {
		const req = projectQueryRequirements(this.projectQuerySource);
		const prefix = req?.prefixes.length === 1 ? req.prefixes[0] : undefined;
		return (prefix ?? this.folder()).replace(/^\/+|\/+$/g, '');
	}

	/** Best effort: make a TTS-created/adopted note satisfy the Abyss query. */
	private async ensureNoteMatchesQuery(path: string): Promise<void> {
		if (!this.projectQuery) return;
		const fm = this.fm(path);
		if (this.isProjectPath(path, fm)) return;
		const req = projectQueryRequirements(this.projectQuerySource);
		const f = this.app.vault.getAbstractFileByPath(path);
		if (!(f instanceof TFile) || !req?.guaranteed) {
			log.warn(`ProjectScheme: «${path}» does not satisfy Abyss membershipQuery; adjust the query or the note`);
			this.notifier.info(`Project note «${path}» does not match the Abyss project query.`, 10000);
			return;
		}
		await commitFrontMatter(this.app, f, front => {
			const cur = Array.isArray(front.tags) ? front.tags.map(String) : [];
			const add = req.tags.filter(t => !cur.includes(t));
			if (add.length) front.tags = [...cur, ...add];
			for (const [k, v] of Object.entries(req.frontmatter)) if (front[k] === undefined) front[k] = v;
		});
		const merged = { ...(fm ?? {}) } as Record<string, unknown>;
		for (const [k, v] of Object.entries(req.frontmatter)) if (merged[k] === undefined) merged[k] = v;
		const tags = new Set(fmTags(merged));
		for (const t of req.tags) tags.add(t.replace(/^#/, '').toLowerCase());
		const ok = this.projectQuery({ path, tags: [...tags], frontmatter: merged });
		if (!ok) {
			log.warn(`ProjectScheme: «${path}» still does not satisfy Abyss membershipQuery after tagging`);
			this.notifier.info(`Project note «${path}» still does not match the Abyss project query.`, 10000);
		}
	}
	private tags() { return this.settings.snapshot().projectTaskTags?.length ? this.settings.snapshot().projectTaskTags : ['project', 'obsidian']; }

	isParentId(id: string | undefined | null): boolean { return !!id && this.parents.has(id); }
	noteForParent(id: string | undefined | null): string | undefined { return id ? this.parents.get(id) : undefined; }

	private hydrateProjectTags(notes: NoteSide[]) {
		this.pathToTag = projectTagsByPath(notes.map(n => n.path));
		this.tagToPath = new Map([...this.pathToTag].map(([path, tag]) => [tag.slice(PROJECT_TAG_ROOT.length + 1), path]));
	}

	/** `project/<slug>` for a project note path (collision suffix when needed). */
	tagForPath(path: string): string { return this.pathToTag.get(path) ?? projectTagForPath(path); }

	/** Project note path for a `project/<slug>` tag (or a bare slug). */
	noteForTag(tag: string | undefined | null): string | undefined {
		if (!tag) return undefined;
		const t = tag.replace(/^#/, '').trim().toLowerCase();
		const slug = t.startsWith('project/') ? t.slice('project/'.length) : t;
		return this.tagToPath.get(slug);
	}

	/** Context tags: the legacy parent id first, then `project/<slug>`. */
	noteForContext(task: { parentId?: string; tags?: string[] | null }): string | undefined {
		if (task.parentId && this.isParentId(task.parentId)) return this.noteForParent(task.parentId);
		const tag = (task.tags ?? []).find(t => isProjectTag(t));
		return tag ? this.noteForTag(tag) : undefined;
	}

	/** Pull routing: project tag first, then the legacy parent id. With `byId`, walk the
	 * `parentId` chain so a TickTick-born subtask of a project task reaches the project
	 * note (only the parent task carries `project/<slug>`). */
	noteForTask(
		task: { tags?: string[] | null; parentId?: string | null },
		byId?: ReadonlyMap<string, { tags?: string[] | null; parentId?: string | null }>,
	): string | undefined {
		let cur: { tags?: string[] | null; parentId?: string | null } | undefined = task;
		const seen = new Set<string>();
		while (cur) {
			for (const t of cur.tags ?? []) {
				const note = this.noteForTag(t);
				if (note) return note;
			}
			const marker = this.noteForParent(cur.parentId);
			if (marker) return marker;
			const pid = cur.parentId;
			if (!pid || !byId || seen.has(pid)) return undefined;
			seen.add(pid);
			cur = byId.get(pid);
		}
		return undefined;
	}
	/** Checkbox line that reuses the note's `ticktick_id` (invalid; parent is not a line). */
	lineDuplicatesProjectParent(path: string, lineTaskId: string): boolean {
		return isProjectParentDuplicateLine(path, this.fm(path), this.folder(), lineTaskId, (p, f) => this.isProjectPath(p, f));
	}
	/** A TickTick task that represents a project (never written as a line). */
	isParentTask(t: ITask): boolean {
		if (!this.enabled() || this.blocked || !this.listId) return false;
		if (this.parents.has(t.id)) return true;
		return isSchemeParentTask(t, this.listId, this.parentLimit);
	}

	private fm(path: string): Record<string, unknown> | undefined {
		const f = this.app.vault.getAbstractFileByPath(path);
		const cached = f instanceof TFile
			? this.app.metadataCache.getFileCache(f)?.frontmatter as Record<string, unknown> | undefined
			: undefined;
		return cached ?? this.diskFm.get(path);
	}

	/** Project of a file: the note itself, or the note its `project:` frontmatter links to. */
	resolveForFile(path: string): { parentId: string; listId: string; tag: string; notePath: string } | undefined {
		if (!this.enabled() || !this.listId || this.blocked) return undefined;
		const fm = this.fm(path);
		// Detached project note: its TickTick marker was deleted; keep the note/user text
		// but do not route file changes as a live TickTick project.
		if (fm?.ticktick_detached === true) return undefined;
		// Option (a): project membership is the note itself (Abyss containment), not a `project:` link.
		if (!this.isProjectPath(path, fm)) return undefined;
		const id = fm?.ticktick_id ? String(fm.ticktick_id) : '';
		return { parentId: id, listId: this.listId, tag: this.tagForPath(path), notePath: path };
	}

	/** One source tag on a project note: `ticktick` if the plugin created it, else `obsidian`. */
	private async stampSourceTags(notes: NoteSide[]) {
		for (const n of notes) {
			const f = this.app.vault.getAbstractFileByPath(n.path);
			if (!(f instanceof TFile)) continue;
			const fm = this.fm(n.path);
			const tags = Array.isArray(fm?.tags) ? (fm!.tags as unknown[]).map(String) : [];
			if (tags.includes('ticktick') || tags.includes('obsidian')) continue;
			const body = await syncRead(this.app.vault, f);
			const source = body.includes('Source:: TickTick') ? 'ticktick' : 'obsidian';
			await commitFrontMatter(this.app, f, front => {
				const cur = Array.isArray(front.tags) ? front.tags.map(String) : [];
				if (!cur.includes('ticktick') && !cur.includes('obsidian')) front.tags = [...cur, source];
			});
		}
	}

	private projectNotes(): NoteSide[] {
		return this.app.vault.getMarkdownFiles()
			.filter(f => this.isProjectPath(f.path, this.fm(f.path)))
			.map(f => {
				const fm = this.fm(f.path);
				return {
					path: f.path,
					title: f.basename,
					id: fm?.ticktick_id ? String(fm.ticktick_id) : undefined,
					done: isDoneStatus(fm?.status),
					detached: fm?.ticktick_detached === true,
				};
			});
	}

	/** Project notes, marker ids and task-line checkbox chars for the one-time migration. */
	async migrationNotes(): Promise<MigrationNote[]> {
		await this.hydrateProjectQuery();
		await this.warmFrontMatter();
		const out: MigrationNote[] = [];
		for (const n of this.projectNotes()) {
			if (!n.id) continue;
			const f = this.app.vault.getAbstractFileByPath(n.path);
			if (!(f instanceof TFile)) continue;
			const text = await readNoteForWrite(this.app, f);
			const lines: MigrationLine[] = [];
			for (const line of text.split('\n')) {
				if (!this.plugin.taskParser?.isMarkdownTask?.(line)) continue;
				const id = this.plugin.taskParser?.getTickTickId?.(line);
				if (id) lines.push({ id, char: checkboxChar(line) });
			}
			out.push({ path: n.path, markerId: n.id, tag: this.tagForPath(n.path), lines });
		}
		return out;
	}

	/** New project note text: user template (projectTemplatePath) if readable, else the built-in one. */
	private async renderNote(o: Parameters<typeof renderProjectNote>[0]): Promise<string> {
		const tp = this.settings.snapshot().projectTemplatePath?.trim().replace(/^\/+/, '');
		if (tp) {
			try {
				const f = this.app.vault.getAbstractFileByPath(tp);
				if (f instanceof TFile) return renderProjectTemplate(await syncRead(this.app.vault, f), o);
				log.warn(`ProjectScheme: template not found: ${tp}; using built-in template`);
			} catch (e) { log.warn('ProjectScheme: template failed; using built-in template', e); }
		}
		return renderProjectNote(o);
	}

	/** Run before upstream processes `updated` (TickTick tasks changed since checkpoint). */
	async run(updated: ITask[]): Promise<void> {
		if (!this.enabled()) return;
		await this.hydrateProjectQuery();
		await this.warmFrontMatter();
		const lists = await this.projects.getAllProjects();
		const pl = resolveProjectsList(lists, this.settings.snapshot().projectsListName, this.settings.snapshot().projectsListId);
		this.listId = pl?.id ?? '';
		if (!this.listId) { log.warn('ProjectScheme: list not found'); return; }
		this.blocked = !pl || !isListAllowed(this.settings.snapshot().syncedLists, pl);
		if (this.blocked) { log.warn(`ProjectScheme: list "${pl?.name}" is not in syncedLists; project sync skipped`); return; }
		const syncedEntries = this.settings.snapshot().syncedLists ?? [];
		this.parentLimit = {
			syncTag: normalizeSyncTag(this.settings.snapshot().SyncTag),
			syncProject: this.settings.snapshot().SyncProject?.trim() || undefined,
			andOr: this.settings.snapshot().tagAndOr,
			allowedListIds: resolveSyncedListIds(syncedEntries, lists),
		};
		const api = this.plugin.tickTickRestAPI;
		const allNotes = this.projectNotes();
		this.parents = new Map();
		this.hydrateProjectTags(allNotes);
		const notes: NoteSide[] = [];
		const parents: ParentSide[] = [];
		const titles = new Map<string, string>();
		const descById = new Map<string, string>();
		// TP-IDLE-BYID-ZERO: prefer Dexie/`updated` batch — quiet vaultReconcile already
		// passes every local task. GET only when the parent id is missing from that batch.
		const localById = new Map<string, ITask>();
		for (const t of updated) {
			if (t?.id) localById.set(t.id, t);
		}
		for (const n of allNotes) {
			if (n.detached) continue;
			if (!n.id) { notes.push(n); continue; }
			let t: ITask | null | undefined = localById.get(n.id);
			if (!t) {
				t = await api?.getTaskById(n.id, this.listId);
			}
			// TickTick keeps soft-deleted tasks queryable (`deleted:1`); a deleted
			// marker is not a live project parent anymore. Detach the note from
			// TickTick (remove the stale ticktick_id, mark it detached so it is not
			// re-created as a marker), but never delete the user's note content.
			if (t && Number((t as { deleted?: number }).deleted ?? 0) > 0) {
				const f = this.app.vault.getAbstractFileByPath(n.path);
				if (f instanceof TFile) {
					await commitFrontMatter(this.app, f, fm => {
						delete fm.ticktick_id;
						fm.ticktick_detached = true;
					});
					log.info(`ProjectScheme: marker ${n.id} deleted in TickTick; detached project note ${n.path}`);
				}
				continue;
			}
			if (!t || t.projectId !== this.listId || !isSchemeParentTask(t, this.listId, this.parentLimit)) {
				log.debug(`ProjectScheme: skip linked note ${n.path} (parent missing or out of sync scope)`);
				continue;
			}
			notes.push(n);
			this.parents.set(t.id, n.path);
			if (t && stripFileLinks(t.title) !== t.title) {
				// repair titles polluted by a file link (parent once tracked as an inbox line)
				t.title = stripFileLinks(t.title);
				try { await api?.updateTask(t); } catch (e) { log.error('ProjectScheme: title repair failed', e); }
			}
			if (t) {
				const snap0 = (this.settings.snapshot().projectSnapshot ?? {})[t.id];
				const plan = planTitle(n.title, sanitizeTitle(t.title), snap0?.title);
				try {
					if (plan?.to === 'tt') { t.title = plan.title; await api?.updateTask(t); }
					else if (plan?.to === 'note') {
						const f = this.app.vault.getAbstractFileByPath(n.path);
						const dest = `${n.path.slice(0, n.path.lastIndexOf('/') + 1)}${plan.title}.md`;
						if (f instanceof TFile && !this.app.vault.getAbstractFileByPath(dest)) {
							traceWrite(this.app, 'ProjectSchemeService', n.path, 'renameFile', { to: dest, reason: 'title' });
							await this.app.fileManager.renameFile(f, dest);
							n.path = dest; n.title = plan.title; this.parents.set(t.id, dest);
						}
					}
				} catch (e) { log.error('ProjectScheme: title sync failed', e); }
				try {
					const fm = this.fm(n.path);
					const plan = planProjectMarker({
						path: n.path,
						tag: this.tagForPath(n.path),
						tags: Array.isArray(t.tags) ? t.tags.map(String) : [],
						desc: t.desc,
						status: typeof fm?.status === 'string' ? fm.status : undefined,
						description: typeof fm?.description === 'string' ? fm.description : undefined,
						lastDescription: snap0?.description,
					});
					t.tags = plan.tags;
					if (plan.desc !== (t.desc ?? '')) t.desc = plan.desc;
					if (plan.writeDescription !== undefined) {
						const f = this.app.vault.getAbstractFileByPath(n.path);
						if (f instanceof TFile) await commitFrontMatter(this.app, f, front => { front.description = plan.writeDescription; });
					}
					descById.set(t.id, plan.description);
					if (plan.changed) await api?.updateTask(t);
				} catch (e) { log.error('ProjectScheme: marker metadata sync failed', e); }
				titles.set(t.id, n.title);
				parents.push({ id: t.id, title: t.title, done: (t.status ?? 0) > 0, content: t.content });
			}
		}
		for (const t of updated) {
			if (!this.parents.has(t.id) && isSchemeParentTask(t, this.listId, this.parentLimit) && !parents.some(p => p.id === t.id))
				parents.push({ id: t.id, title: t.title, done: (t.status ?? 0) > 0, content: t.content || t.desc });
		}
		await this.stampSourceTags(notes);
		const noteIds = new Set(notes.map(n => n.id).filter((x): x is string => !!x));
		for (const id of orphanMarkerIds(parents, noteIds, this.settings.snapshot().projectSnapshot)) {
			log.warn(`ProjectScheme: marker ${id} has no project note (orphan); leaving it`);
		}
		const snap: Record<string, Snap> = { ...(this.settings.snapshot().projectSnapshot ?? {}) };
		for (const a of planProjects(notes, parents, snap)) {
			try {
				if (a.type === 'skipCreateParent') {
					log.warn(
						`ProjectScheme: skipped createParent for «${a.note.title}» (${a.reason})`,
					);
					this.notifier.info(formatTaskCreateSkippedNotice(a.note.title, 'ambiguous-orphans'), 10000);
				} else if (a.type === 'reattachParent') {
					// BUG-TT-CREATE-PATH-BYPASS: note lost frontmatter id but same-title parent lives.
					const f = this.app.vault.getAbstractFileByPath(a.note.path);
					if (f instanceof TFile) await commitFrontMatter(this.app, f, fm => {
						fm.ticktick_id = a.parentId;
						const tags = Array.isArray(fm.tags) ? fm.tags.map(String) : [];
						if (!tags.includes('obsidian') && !tags.includes('ticktick')) fm.tags = [...tags, 'obsidian'];
					});
					this.parents.set(a.parentId, a.note.path);
					snap[a.parentId] = { noteDone: a.note.done, ttDone: a.note.done };
					log.warn(`ProjectScheme: reattached note «${a.note.title}» to existing parent ${a.parentId}`);
					this.notifier.info(formatTaskReattachedNotice(a.note.title, a.parentId));
				} else if (a.type === 'createParent') {
					const created = await api?.createTask({
						title: a.note.title, projectId: this.listId, tags: this.tags(), content: '', desc: '',
						items: [], status: 0, priority: 0, parentId: '', childIds: [],
					} as unknown as ITask);
					if (!created) continue;
					const f = this.app.vault.getAbstractFileByPath(a.note.path);
					if (f instanceof TFile) await commitFrontMatter(this.app, f, fm => {
						fm.ticktick_id = created.id;
						const tags = Array.isArray(fm.tags) ? fm.tags.map(String) : [];
						if (!tags.includes('obsidian') && !tags.includes('ticktick')) fm.tags = [...tags, 'obsidian'];
					});
					// AF-PROJ-MARKER-ONEPASS: the note already carries status/description, so
					// write the full marker metadata now instead of on the next sync.
					const noteFm = this.fm(a.note.path);
					const mark = planProjectMarker({
						path: a.note.path,
						tag: this.tagForPath(a.note.path),
						tags: Array.isArray(created.tags) ? created.tags.map(String) : this.tags(),
						desc: created.desc ?? '',
						status: typeof noteFm?.status === 'string' ? noteFm.status : undefined,
						description: typeof noteFm?.description === 'string' ? noteFm.description : undefined,
						lastDescription: undefined,
					});
					created.tags = mark.tags;
					if (mark.desc !== (created.desc ?? '')) created.desc = mark.desc;
					if (mark.changed) {
						try { await api?.updateTask(created); } catch (e) { log.error('ProjectScheme: marker metadata write failed', e); }
					}
					if (mark.writeDescription !== undefined && f instanceof TFile) {
						await commitFrontMatter(this.app, f, front => { front.description = mark.writeDescription; });
					}
					if (a.note.done) await api?.CloseTask(created.id, this.listId);
					this.parents.set(created.id, a.note.path);
					snap[created.id] = { noteDone: a.note.done, ttDone: a.note.done, description: mark.description };
					titles.set(created.id, a.note.title);
				} else if (a.type === 'createNote') {
					const title = sanitizeTitle(a.parent.title) || a.parent.id;
					const folder = this.creationFolder();
					const path = `${folder}/${title}.md`;
					// note already exists elsewhere (e.g. projects folder changed mid-run): adopt and move it, never duplicate
					const existing = this.app.vault.getMarkdownFiles().find(f => String(this.fm(f.path)?.ticktick_id ?? '') === a.parent.id);
					if (existing) {
						if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
						let at = existing.path;
						if (!this.app.vault.getAbstractFileByPath(path)) {
							traceWrite(this.app, 'ProjectSchemeService', existing.path, 'vault.rename', { to: path, reason: 'adopt' });
							await this.app.vault.rename(existing, path);
							at = path;
						}
						await this.ensureNoteMatchesQuery(at);
						log.info(`ProjectScheme: adopted existing project note ${existing.path} -> ${at}`);
						this.parents.set(a.parent.id, at);
						continue;
					}
					if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
					if (!this.app.vault.getAbstractFileByPath(path))
						await this.app.vault.create(path, await this.renderNote({ title, ticktickId: a.parent.id, note: a.parent.content, done: a.parent.done, now: new Date() }));
					await this.ensureNoteMatchesQuery(path);
					this.parents.set(a.parent.id, path);
					snap[a.parent.id] = { noteDone: a.parent.done, ttDone: a.parent.done };
				} else if (a.type === 'setParentDone') {
					if (a.done) await api?.CloseTask(a.id, this.listId); else await api?.OpenTask(a.id, this.listId);
					snap[a.id] = { noteDone: a.done, ttDone: a.done };
				} else if (a.type === 'setNoteDone') {
					const f = this.app.vault.getAbstractFileByPath(a.path);
					if (f instanceof TFile) await commitFrontMatter(this.app, f, fm => { fm.status = a.done ? STATUS_DONE : STATUS_ACTIVE; });
					const id = [...this.parents].find(([, p]) => p === a.path)?.[0];
					if (id) snap[id] = { noteDone: a.done, ttDone: a.done };
				}
			} catch (e) { log.error('ProjectScheme action failed', a, e); }
		}
		// record steady state for unchanged pairs
		for (const p of parents) {
			const n = notes.find(x => x.id === p.id);
			if (n && n.done === p.done) snap[p.id] = { noteDone: n.done, ttDone: p.done };
			if (snap[p.id] && titles.has(p.id)) snap[p.id].title = titles.get(p.id);
		}
		for (const [id, description] of descById) {
			if (snap[id]) snap[id].description = description;
			else snap[id] = { noteDone: false, ttDone: false, description };
		}
		for (const n of notes) {
			if (n.id) await this.repairNote(n.path, n.id);
		}
		this.settings.patch({ projectSnapshot: snap });
		await this.plugin.saveSettings();
	}

	/** Vault repair: Active Zone layout + no parent-id lines (safe before reset / on scheme run). */
	async repairAllProjectNotes(): Promise<void> {
		if (!this.enabled()) return;
		for (const n of this.projectNotes()) {
			if (n.id) await this.repairNote(n.path, n.id);
		}
	}

	private async repairNote(path: string, parentId: string) {
		const f = this.app.vault.getAbstractFileByPath(path);
		if (!(f instanceof TFile)) return;
		const text = await readNoteForWrite(this.app, f);
		const lines = text.split('\n');
		const tp = this.plugin.taskParser;
		const next = repairProjectNoteTasks(
			lines,
			parentId,
			l => tp.isMarkdownTask(l),
			l => tp.getTickTickId(l),
		);
		const out = next.join('\n');
		if (out !== text) {
			log.info(`ProjectScheme: repaired project task layout in ${path}`);
			await commitVaultText(this.app, f, text, out);
		}
	}
}
