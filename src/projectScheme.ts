// Pilot project scheme (pure helpers).
import { type TaskSyncLimitOptions, taskMatchesSyncLimit } from '@/syncScope';
// Obsidian project = note with frontmatter tag `system/project` (default folder `10 Projects/`),
// frontmatter `ticktick_id` = id of its TickTick parent task (list `Projects`, tags project+obsidian).
// Project tasks = inline tasks in the project note + in notes whose frontmatter `project:` links to it.
export const PROJECT_NOTE_TAG = 'system/project';
export const ACTIVE_ZONE = 'Active Zone';
export const STATUS_ACTIVE = '🟢 In Progress';
export const STATUS_DONE = '✅ Done';

/** Project membership tag root. A project note owns `project/<slug>` (Abyss GTD model). */
export const PROJECT_TAG_ROOT = 'project';
export const PROJECT_STATUS_PREFIX = 'project-status/';

/** Stable, tag-safe slug for a project note: basename, lowercased, separators flattened. */
export function projectSlug(path: string): string {
	const base = (path.split('/').pop() ?? path).replace(/\.md$/i, '').trim().toLowerCase();
	return base
		.replace(/[\\/:*?"<>|#]/g, '-')
		.replace(/\s+/g, '-')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '');
}

export const projectTagForPath = (path: string) => `${PROJECT_TAG_ROOT}/${projectSlug(path)}`;

/** Deterministic short suffix for duplicate basenames (collision only). */
export function projectSlugSuffix(path: string): string {
	let h = 5381;
	for (let i = 0; i < path.length; i++) h = ((h << 5) + h + path.charCodeAt(i)) >>> 0;
	return h.toString(36).slice(0, 6);
}

/** Map every project note path to a unique `project/<slug>` tag (collisions get `-<hash>`). */
export function projectTagsByPath(paths: string[]): Map<string, string> {
	const byBase = new Map<string, string[]>();
	for (const p of paths) {
		const base = projectSlug(p);
		const list = byBase.get(base);
		if (list) list.push(p); else byBase.set(base, [p]);
	}
	const out = new Map<string, string>();
	for (const [base, list] of byBase) {
		for (const p of list) {
			const suffix = list.length > 1 ? `-${projectSlugSuffix(p)}` : '';
			out.set(p, `${PROJECT_TAG_ROOT}/${base}${suffix}`);
		}
	}
	return out;
}

/** Tag-safe project-status name; `done` and empty are not status tags. */
export function statusSlug(status: string | undefined | null): string | undefined {
	const s = (status ?? '').trim().toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '');
	return !s || s === 'done' ? undefined : s;
}

/** Previously-paired markers whose project note disappeared (warn only, never delete). */
export function orphanMarkerIds(
	parents: { id: string }[],
	noteIds: Set<string>,
	snapshot: Record<string, unknown> | undefined,
): string[] {
	return parents.filter(p => !noteIds.has(p.id) && !!snapshot?.[p.id]).map(p => p.id);
}

export const isProjectTag = (tag: string | undefined | null): boolean =>
	!!tag && tag.replace(/^#/, '').trim().toLowerCase().startsWith(`${PROJECT_TAG_ROOT}/`);

/**
 * Marker metadata plan (pure): `project/<slug>` + `project-status/<name>` tags,
 * and a 3-way `description:` ↔ `desc` decision (Obsidian wins unless only TickTick changed).
 */
export function planProjectMarker(args: {
	path: string;
	tag?: string;
	tags?: string[] | null;
	desc?: string | null;
	status?: string | null;
	description?: string | null;
	lastDescription?: string;
}): { tags: string[]; desc: string; changed: boolean; writeDescription?: string; description: string } {
	const tag = args.tag ?? projectTagForPath(args.path);
	const status = statusSlug(args.status);
	const statusTag = status ? `${PROJECT_STATUS_PREFIX}${status}` : undefined;
	const tags = (args.tags ?? []).filter(t => !t.toLowerCase().startsWith(PROJECT_STATUS_PREFIX));
	if (!tags.some(t => t.toLowerCase() === tag.toLowerCase())) tags.push(tag);
	if (statusTag && !tags.some(t => t.toLowerCase() === statusTag.toLowerCase())) tags.push(statusTag);

	const noteDesc = args.description ?? '';
	const ttDesc = args.desc ?? '';
	let nextDesc = ttDesc;
	if (noteDesc !== ttDesc) {
		if (args.lastDescription === undefined || noteDesc !== args.lastDescription) nextDesc = noteDesc;
		else if (ttDesc !== args.lastDescription) nextDesc = ttDesc;
	}

	const original = args.tags ?? [];
	// TickTick may return tags in a different order than we send them; compare as sets
	// so marker metadata does not re-push on every sync just because of ordering.
	const norm = (t: string) => t.replace(/^#/, '').trim().toLowerCase();
	const sameTags = tags.length === original.length && (() => {
		const a = tags.map(norm).sort();
		const b = original.map(norm).sort();
		return a.every((x, i) => x === b[i]);
	})();
	const changed = !sameTags || nextDesc !== ttDesc;
	return {
		tags,
		desc: nextDesc,
		changed,
		writeDescription: nextDesc !== noteDesc ? nextDesc : undefined,
		description: nextDesc,
	};
}

export function fmTags(fm: Record<string, unknown> | undefined): string[] {
	const t = fm?.tags;
	const arr = Array.isArray(t) ? t : typeof t === 'string' ? t.split(/[,\s]+/) : [];
	return arr.map(x => String(x).replace(/^#/, '').trim().toLowerCase()).filter(Boolean);
}

export function isProjectNote(path: string, fm: Record<string, unknown> | undefined, folder: string): boolean {
	const f = folder.replace(/^\/+/, '');
	if (f && !path.startsWith(f.endsWith('/') ? f : f + '/')) return false;
	return fmTags(fm).includes(PROJECT_NOTE_TAG);
}

/** CASE-P6: a task line must not reuse the project parent's TickTick id (parent lives in frontmatter). */
export function isProjectParentDuplicateLine(
	path: string,
	fm: Record<string, unknown> | undefined,
	folder: string,
	lineTaskId: string,
	isProject: (path: string, fm: Record<string, unknown> | undefined) => boolean = (p, f) => isProjectNote(p, f, folder),
): boolean {
	if (!lineTaskId?.trim() || !fm?.ticktick_id) return false;
	if (!isProject(path, fm)) return false;
	return String(fm.ticktick_id).trim() === lineTaskId.trim();
}

/** Remove checkbox lines that duplicate the project parent id (in-place filter). */
export function stripProjectParentDuplicateLines(
	lines: string[],
	parentTaskId: string,
	isTaskLine: (line: string) => boolean,
	lineTaskId: (line: string) => string | null,
): string[] {
	if (!parentTaskId) return lines;
	return lines.filter(line => {
		if (!isTaskLine(line)) return true;
		const id = lineTaskId(line);
		return id !== parentTaskId;
	});
}

/** Leading indent depth: tabs, or 4 spaces as one tab (matches subtaskOrder). */
function lineIndentTabs(line: string): number {
	return (line.match(/^[\t ]*/)?.[0] ?? '').replace(/ {4}/g, '\t').length;
}

/**
 * Hoist all synced child task lines into `## Active Zone` (flat), drop parent-id duplicate lines.
 * Fixes P6 + tasks parked under Metadata / wrong list nesting after legacy sync or reset.
 * BUG-ACTIVEZONE-COMMENT-SHUFFLE: each task keeps its deeper Abyss comment / description lines.
 */
export function repairProjectNoteTasks(
	lines: string[],
	parentTaskId: string,
	isTaskLine: (line: string) => boolean,
	lineTaskId: (line: string) => string | null,
): string[] {
	if (!parentTaskId) return lines;
	const seen = new Set<string>();
	const childBlocks: string[][] = [];
	const body: string[] = [];
	for (let i = 0; i < lines.length; ) {
		const line = lines[i];
		if (!isTaskLine(line)) {
			body.push(line);
			i++;
			continue;
		}
		const id = lineTaskId(line);
		const taskTabs = lineIndentTabs(line);
		/** Skip a task line and its deeper trailing children (comments / nested lines). */
		const skipBlock = () => {
			i++;
			while (i < lines.length) {
				const next = lines[i];
				if (next.trim() && lineIndentTabs(next) <= taskTabs) break;
				i++;
			}
		};
		if (!id) {
			body.push(line);
			i++;
			continue;
		}
		// Parent lives in frontmatter — drop only that checkbox; nested children still hoist.
		if (id === parentTaskId) {
			i++;
			continue;
		}
		if (seen.has(id)) {
			skipBlock();
			continue;
		}
		seen.add(id);
		const block: string[] = [line.replace(/^\t+/, '')];
		i++;
		while (i < lines.length) {
			const next = lines[i];
			if (next.trim() && lineIndentTabs(next) <= taskTabs) break;
			if (!next.trim()) {
				// AF-PROJ-FLAT-NO-PARENT: a trailing blank line (or the final newline)
				// is not a child. Keeping it in the block turned it into `\t` on every
				// repair pass, and a flat task appended after such a line could be read
				// as a child by list parsers. Stop unless a deeper line follows.
				let k = i + 1;
				while (k < lines.length && !lines[k].trim()) k++;
				if (k >= lines.length || lineIndentTabs(lines[k]) <= taskTabs) break;
				block.push(next);
				i++;
				continue;
			}
			// Flatten: task at 0 tabs; keep relative deeper indent as at least one tab.
			const deeper = Math.max(1, lineIndentTabs(next) - taskTabs);
			const rest = next.replace(/^[\t ]*/, '');
			block.push('\t'.repeat(deeper) + rest);
			i++;
		}
		childBlocks.push(block);
	}
	const childLines = childBlocks.flat();
	if (!childLines.length) {
		return stripProjectParentDuplicateLines(lines, parentTaskId, isTaskLine, lineTaskId);
	}
	let out = body;
	if (activeZoneInsertLine(out) < 0) {
		while (out.length && out[out.length - 1].trim() === '') out.pop();
		out = [...out, '', `## ${ACTIVE_ZONE}`, ''];
	}
	const ins = activeZoneInsertLine(out);
	out = [...out];
	out.splice(ins, 0, ...childLines);
	return out;
}

/** `"[[10 Projects/Foo|Foo]]"` / `[[Foo]]` / `Foo` -> `10 Projects/Foo` / `Foo`. */
export function linkTarget(v: unknown): string | undefined {
	const s = Array.isArray(v) ? v[0] : v;
	if (typeof s !== 'string' || !s.trim()) return undefined;
	const m = s.match(/\[\[([^\]|#]+)/);
	return (m ? m[1] : s).trim();
}

/** Pick the project note a `project:` link means when Obsidian resolves it to a non-project note
 * (e.g. a same-named note elsewhere). Matches by basename / path suffix among project notes. */
export function pickProjectNote(target: string, projectPaths: string[]): string | undefined {
	const t = target.replace(/\.md$/i, '').toLowerCase();
	const hits = projectPaths.filter(p => {
		const x = p.replace(/\.md$/i, '').toLowerCase();
		return x === t || x.endsWith('/' + t);
	});
	return hits.length === 1 ? hits[0] : undefined;
}

/** Root task of the Projects list (structural only — no tag gate). */
export function isListRoot(t: { projectId?: string; parentId?: string | null }, listId: string): boolean {
	if (!listId || t.projectId !== listId) return false;
	return !t.parentId;
}

/**
 * BUG-LISTROOT-NOTE-PROMOTE: a list-root that mirrors a vault note (`note/<slug>` / `note-…`)
 * without an explicit `project` tag must not become a `#system/project` note via createNote.
 * True project roots keep `project` (and/or have no note-context tag, e.g. PKM with only `obsidian`).
 */
export function isNoteContextWithoutProjectTag(tags: string[] | null | undefined): boolean {
	const normalized = (tags ?? []).map(t => String(t).toLowerCase().replace(/^#/, '').trim()).filter(Boolean);
	if (normalized.some(t => t === 'project')) return false;
	return normalized.some(t => t.startsWith('note/') || t.startsWith('note-'));
}

/** Root parent in the scheme Projects list that passes syncedLists + SyncTag/SyncProject limits. */
export function isSchemeParentTask(
	t: { projectId?: string; parentId?: string | null; tags?: string[] | null },
	listId: string,
	limit: TaskSyncLimitOptions,
): boolean {
	return isListRoot(t, listId) && !isNoteContextWithoutProjectTag(t.tags) && taskMatchesSyncLimit(t, limit);
}

const PLACEHOLDER_ACTIVE_ZONE = /^- \[[ xX]\] \d+\s*$/;

/** Drop template filler checkboxes (`- [ ] 1` …) under ## Active Zone. */
export function stripActiveZonePlaceholders(lines: string[], heading = ACTIVE_ZONE): string[] {
	const h = lines.findIndex(l => /^#{1,6}\s/.test(l) && l.replace(/^#+\s*/, '').trim().toLowerCase() === heading.toLowerCase());
	if (h < 0) return lines;
	let end = lines.length;
	for (let i = h + 1; i < lines.length; i++) if (/^#{1,6}\s/.test(lines[i])) { end = i; break; }
	return [
		...lines.slice(0, h + 1),
		...lines.slice(h + 1, end).filter(l => !PLACEHOLDER_ACTIVE_ZONE.test(l.trim())),
		...lines.slice(end),
	];
}

/** A task line whose title is empty after stripping tags/markers must not be sent to TickTick. */
export const isBlankTitle = (title: string | undefined | null) => !stripFileLinks(title ?? '').replace(/#[^\s#]+/g, '').trim();

/** A line the user is still typing: bare `%` / `%%`, or an unclosed `%%` comment. */
export function isUnfinishedCapture(title: string | undefined | null, rawLine?: string): boolean {
	if (isBlankTitle(title)) return true;
	const t = stripFileLinks(title ?? '').replace(/#[^\s#]+/g, '').trim();
	if (/^%+$/.test(t)) return true;
	const markers = rawLine ? (rawLine.match(/%%/g)?.length ?? 0) : 0;
	return markers % 2 === 1;
}

export function isDoneStatus(s: unknown): boolean {
	return typeof s === 'string' && /done|✅|заверш|выполн/i.test(s);
}

/** Remove Obsidian file links ([file](obsidian://open?...)) the plugin appends to TickTick titles. */
export function stripFileLinks(t: string): string {
	return t.replace(/\s*\[[^\]]*\]\(obsidian:\/\/[^)]*\)/g, '').trim();
}

export function sanitizeTitle(t: string): string {
	return t.replace(/\[[^\]]*\]\(obsidian:\/\/[^)]*\)/g, '').replace(/[\\/:*?"<>|#^[\]]/g, '-').replace(/\s+/g, ' ').trim();
}

const pad = (n: number) => String(n).padStart(2, '0');
export function noteId(d: Date) {
	return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}`;
}

/** Built-in project MOC template (no Templater). */
export function renderProjectNote(o: { title: string; ticktickId: string; note?: string; done?: boolean; now: Date }): string {
	const d = o.now;
	const created = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
	return [
		'---',
		`id: "${noteId(d)}"`,
		`created: ${created}`,
		`status: ${o.done ? STATUS_DONE : STATUS_ACTIVE}`,
		'kind: system',
		'type: Note',
		'areas: []',
		'topic: ',
		'meta: ',
		'tags:',
		'  - system/moc',
		'  - system/project',
		'  - ticktick',
		`ticktick_id: ${o.ticktickId}`,
		'---',
		`# ${o.title}`,
		'',
		'## Overview',
		(o.note ?? '').trim(),
		'',
		'## Основные разделы',
		'',
		`## ${ACTIVE_ZONE}`,
		'',
		'## Источники и связанные заметки',
		'',
		'> [!info] Metadata',
		'> Source:: TickTick',
		'',
	].join('\n');
}

/** Minimal Templater date format (YYYY MM DD HH mm ss) for `tp.date.now("...")`. */
function fmtDate(fmt: string, d: Date): string {
	return fmt.replace(/YYYY|MM|DD|HH|mm|ss/g, t => ({
		YYYY: String(d.getFullYear()), MM: pad(d.getMonth() + 1), DD: pad(d.getDate()),
		HH: pad(d.getHours()), mm: pad(d.getMinutes()), ss: pad(d.getSeconds()),
	}[t] as string));
}

/**
 * Render a user project-note template without Templater: `<%* ... %>` code blocks (prompts, ifs)
 * are dropped, `<% expr %>` is filled for title / id / dates / status and left empty otherwise,
 * `{{title}}` / `{{ticktick_id}}` are substituted. The result is then forced to be a valid project
 * note (tags system/project + ticktick, ticktick_id, status, `## Active Zone`).
 */
export function renderProjectTemplate(tpl: string, o: { title: string; ticktickId: string; note?: string; done?: boolean; now: Date }): string {
	const status = o.done ? STATUS_DONE : STATUS_ACTIVE;
	let t = tpl.replace(/\r\n/g, '\n');
	// conditional blocks: condition unknown without Templater -> skip the whole block
	t = t.replace(/<%\*\s*if\b[^%]*?\{\s*-?%>[\s\S]*?<%\*\s*\}\s*-?%>/g, '');
	// remaining code blocks (prompts, assignments); `-%>` also eats the following newline
	t = t.replace(/<%\*[\s\S]*?(-%>\n?|%>)/g, '');
	t = t.replace(/<%[-_]?\s*([\s\S]*?)\s*[-_]?%>/g, (_m, expr: string) => {
		const e = expr.trim();
		const d = e.match(/tp\.(?:date\.now|file\.creation_date)\(\s*["']([^"']*)["']/);
		if (d) return fmtDate(d[1], o.now);
		if (/tp\.date\.now\(\s*\)|tp\.file\.creation_date\(\s*\)/.test(e)) return fmtDate('YYYY-MM-DD', o.now);
		if (/^tp\.file\.title$|^newTitle$|^title$/.test(e)) return o.title;
		if (e === 'id') return noteId(o.now);
		if (e === 'status') return status;
		return '';
	});
	t = t.replace(/\{\{\s*title\s*\}\}/g, o.title).replace(/\{\{\s*ticktick_id\s*\}\}/g, o.ticktickId);
	return ensureProjectNote(t, o);
}

/** Make sure `text` is a project note: frontmatter keys/tags, `## Active Zone`, TickTick note in Overview. */
export function ensureProjectNote(text: string, o: { title: string; ticktickId: string; note?: string; done?: boolean; now: Date }): string {
	let lines = text.replace(/^\s+/, '').split('\n');
	let end = -1;
	if (lines[0]?.trim() === '---') end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
	if (end < 0) { lines = ['---', '---', ...lines]; end = 1; }
	// stripped template blocks leave blank lines / empty `[[]]` links behind
	const fm = lines.slice(1, end).filter(l => l.trim()).map(l => l.replace(/:\s*\[\[\]\]\s*$/, ': []'));
	const keyAt = (k: string) => fm.findIndex(l => new RegExp(`^${k}\\s*:`).test(l));
	// ticktick_id
	const idAt = keyAt('ticktick_id');
	if (idAt >= 0) fm[idAt] = `ticktick_id: ${o.ticktickId}`; else fm.push(`ticktick_id: ${o.ticktickId}`);
	// status
	const stAt = keyAt('status');
	const stVal = stAt >= 0 ? fm[stAt].replace(/^status\s*:/, '').trim() : '';
	if (stAt < 0) fm.push(`status: ${o.done ? STATUS_DONE : STATUS_ACTIVE}`);
	else if (!stVal || (o.done && !isDoneStatus(stVal))) fm[stAt] = `status: ${o.done ? STATUS_DONE : STATUS_ACTIVE}`;
	// tags
	const need = [PROJECT_NOTE_TAG, 'ticktick'];
	const tgAt = keyAt('tags');
	if (tgAt < 0) {
		fm.push('tags:', ...need.map(x => `  - ${x}`));
	} else {
		const inline = fm[tgAt].replace(/^tags\s*:/, '').trim();
		if (inline) {
			const cur = inline.replace(/^\[|\]$/g, '').split(',').map(x => x.trim().replace(/^#/, '')).filter(Boolean);
			fm.splice(tgAt, 1, 'tags:', ...[...cur, ...need.filter(x => !cur.includes(x))].map(x => `  - ${x}`));
		} else {
			let last = tgAt;
			const cur: string[] = [];
			for (let i = tgAt + 1; i < fm.length && (/^\s*-\s/.test(fm[i]) || fm[i].trim() === ''); i++) {
				if (/^\s*-\s/.test(fm[i])) { last = i; cur.push(fm[i].replace(/^\s*-\s*/, '').trim().replace(/^#/, '')); }
			}
			fm.splice(last + 1, 0, ...need.filter(x => !cur.includes(x)).map(x => `  - ${x}`));
		}
	}
	let body = lines.slice(end + 1);
	if (!body.some(l => l.trim())) body = [`# ${o.title}`, ''];
	const note = (o.note ?? '').trim();
	if (note) {
		const ov = body.findIndex(l => /^#{1,6}\s+overview\s*$/i.test(l.trim()));
		if (ov >= 0) body.splice(ov + 1, 0, note);
	}
	if (activeZoneInsertLine(body) < 0) {
		while (body.length && body[body.length - 1].trim() === '') body.pop();
		body.push('', `## ${ACTIVE_ZONE}`, '');
	}
	body = stripActiveZonePlaceholders(body);
	return ['---', ...fm, '---', ...body].join('\n');
}

/** Line index at which to insert a new task inside `## Active Zone` (end of section). -1 if no section. */
export function activeZoneInsertLine(lines: string[], heading = ACTIVE_ZONE): number {
	const h = lines.findIndex(l => /^#{1,6}\s/.test(l) && l.replace(/^#+\s*/, '').trim().toLowerCase() === heading.toLowerCase());
	if (h < 0) return -1;
	let end = lines.length;
	for (let i = h + 1; i < lines.length; i++) if (/^#{1,6}\s/.test(lines[i])) { end = i; break; }
	let ins = end;
	while (ins - 1 > h && lines[ins - 1].trim() === '') ins--;
	return ins;
}

export interface NoteSide { path: string; title: string; id?: string; done: boolean; detached?: boolean }
export interface ParentSide { id: string; title: string; done: boolean; content?: string }
export interface Snap { noteDone: boolean; ttDone: boolean; title?: string; description?: string }

/** Title sync for a linked project: who renamed since the last snapshot? Obsidian wins a tie. */
export function planTitle(noteTitle: string, ttTitle: string, last: string | undefined): { to: 'tt' | 'note'; title: string } | undefined {
	if (noteTitle === ttTitle) return undefined;
	if (last !== undefined && noteTitle === last) return { to: 'note', title: ttTitle }; // renamed in TickTick
	return { to: 'tt', title: noteTitle }; // renamed in Obsidian (or unknown history)
}
export type Action =
	| { type: 'createParent'; note: NoteSide }
	| { type: 'reattachParent'; note: NoteSide; parentId: string }
	| { type: 'skipCreateParent'; note: NoteSide; reason: 'ambiguous-same-title-parents' }
	| { type: 'createNote'; parent: ParentSide }
	| { type: 'setParentDone'; id: string; done: boolean }
	| { type: 'setNoteDone'; path: string; done: boolean };

/** Normalize project / parent titles for same-title create prevention. */
export function normalizeProjectTitle(title: string | undefined | null): string {
	return stripFileLinks(title ?? '').trim().toLowerCase();
}

/**
 * BUG-TT-CREATE-PATH-BYPASS — project note without `ticktick_id` must not
 * `createParent` when an open unclaimed same-title parent already exists.
 * Unique → reattach; multi → skip (fail-closed); zero → create.
 */
export function decideCreateOrReattachParent(
	note: NoteSide,
	openUnclaimedParents: readonly ParentSide[],
):
	| { action: 'create' }
	| { action: 'reattach'; parentId: string }
	| { action: 'skip'; reason: 'ambiguous-same-title-parents'; peerIds: string[] } {
	const want = normalizeProjectTitle(note.title);
	if (!want) return { action: 'create' };
	const peers = openUnclaimedParents.filter(p => normalizeProjectTitle(p.title) === want);
	if (peers.length === 1) return { action: 'reattach', parentId: peers[0]!.id };
	if (peers.length > 1) {
		return {
			action: 'skip',
			reason: 'ambiguous-same-title-parents',
			peerIds: peers.map(p => p.id),
		};
	}
	return { action: 'create' };
}

/** Decide project-level sync actions. Status: side that changed since snapshot wins; note wins ties. */
export function planProjects(notes: NoteSide[], parents: ParentSide[], snap: Record<string, Snap>): Action[] {
	const acts: Action[] = [];
	const byId = new Map(parents.map(p => [p.id, p]));
	const claimed = new Set(notes.filter(n => n.id).map(n => n.id as string));
	for (const n of notes) {
		if (!n.id) {
			const openUnclaimed = parents.filter(p => !p.done && !claimed.has(p.id));
			const decision = decideCreateOrReattachParent(n, openUnclaimed);
			if (decision.action === 'reattach') {
				acts.push({ type: 'reattachParent', note: n, parentId: decision.parentId });
				claimed.add(decision.parentId);
			} else if (decision.action === 'create') {
				acts.push({ type: 'createParent', note: n });
			} else {
				acts.push({ type: 'skipCreateParent', note: n, reason: decision.reason });
				// Hold peers so createNote does not also spawn same-title vault twins.
				for (const id of decision.peerIds) claimed.add(id);
			}
			continue;
		}
		const p = byId.get(n.id);
		if (!p || n.done === p.done) continue;
		const s = snap[n.id];
		const noteChanged = !s || s.noteDone !== n.done;
		const ttChanged = !!s && s.ttDone !== p.done;
		if (noteChanged || !ttChanged) acts.push({ type: 'setParentDone', id: n.id, done: n.done });
		else acts.push({ type: 'setNoteDone', path: n.path, done: p.done });
	}
	for (const p of parents) if (!claimed.has(p.id) && !p.done) acts.push({ type: 'createNote', parent: p });
	return acts;
}
