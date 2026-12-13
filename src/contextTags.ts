// Injected TickTick tags for Abyss-style grouping (source note + project MOC).
// Stripped on pull so they are not duplicated as Obsidian #tags on the line.

export const NOTE_CTX_PREFIX = 'note/';
export const PROJ_CTX_PREFIX = 'proj/';

/** Slug safe for TickTick tags (lowercase, hyphens, letters/numbers). */
export function slugForContextTag(name: string): string {
	return name
		.replace(/\.md$/i, '')
		.trim()
		.toLowerCase()
		.replace(/\s+/g, '-')
		.replace(/[^\p{L}\p{N}_-]/gu, '-')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 80);
}

export function noteContextTagFromPath(filePath: string): string | undefined {
	if (!filePath?.trim()) return undefined;
	const base = filePath.split('/').pop() ?? '';
	const slug = slugForContextTag(base);
	return slug ? `${NOTE_CTX_PREFIX}${slug}` : undefined;
}

export function projectContextTagFromPath(projectNotePath: string): string | undefined {
	if (!projectNotePath?.trim()) return undefined;
	const base = projectNotePath.split('/').pop() ?? '';
	const slug = slugForContextTag(base);
	return slug ? `${PROJ_CTX_PREFIX}${slug}` : undefined;
}

export function isInjectedContextTag(tag: string): boolean {
	const t = tag.toLowerCase().replace(/^#/, '');
	return t.startsWith(NOTE_CTX_PREFIX) || t.startsWith(PROJ_CTX_PREFIX);
}

/** Vault line tags that mirror injected TT context tags (`#note/foo` or flattened `#note-foo`). */
export function isVaultContextTagMirror(raw: string): boolean {
	const t = raw.toLowerCase().replace(/^#/, '');
	if (isInjectedContextTag(t)) return true;
	const flat = t.replace(/\//g, '-');
	return flat.startsWith('note-') || flat.startsWith('proj-');
}

/**
 * BUG-TT-TAGFILTER-INBOX — context tag of a task created inside a TickTick filtered view
 * (e.g. `note/don-253`, `proj/work-x`), as stored on the TickTick task.
 * Returns the slug part (`don-253`) or null when the tag is not context-scoped.
 */
export function contextTagSlug(tag: string | null | undefined): string | null {
	const t = (tag ?? '').trim().toLowerCase();
	if (t.startsWith(NOTE_CTX_PREFIX)) {
		const slug = slugForContextTag(t.slice(NOTE_CTX_PREFIX.length));
		return slug || null;
	}
	if (t.startsWith(PROJ_CTX_PREFIX)) {
		const slug = slugForContextTag(t.slice(PROJ_CTX_PREFIX.length));
		return slug || null;
	}
	return null;
}

export function dedupeTags(tags: string[]): string[] {
	const out: string[] = [];
	for (const tag of tags) {
		const low = tag.toLowerCase();
		if (!out.some(x => x.toLowerCase() === low)) out.push(tag);
	}
	return out;
}

export function appendContextTags(
	tags: string[],
	opts: { filePath: string; projectNotePath?: string },
): string[] {
	const out = dedupeTags(stripInjectedContextTags(tags));
	const add = (tag: string | undefined) => {
		if (!tag) return;
		const low = tag.toLowerCase();
		if (!out.some(t => t.toLowerCase() === low)) out.push(tag);
	};
	const note = noteContextTagFromPath(opts.filePath);
	const proj = opts.projectNotePath ? projectContextTagFromPath(opts.projectNotePath) : undefined;
	const noteSlug = note?.slice(NOTE_CTX_PREFIX.length);
	const projSlug = proj?.slice(PROJ_CTX_PREFIX.length);
	// A task in the project note is linked by `project/<slug>`; the note mirror
	// would be the same object, so do not duplicate it.
	const sameProjectFile = !!proj && projSlug === noteSlug;
	if (!sameProjectFile) add(note);
	if (proj && projSlug !== noteSlug) add(proj);
	return out;
}

export function stripInjectedContextTags(tags: string[] | undefined): string[] {
	return (tags ?? []).filter(t => !isVaultContextTagMirror(t));
}

/** Remove injected `#note/…` / `#proj/…` mirrors (slash or flat) from a task line. */
export function stripContextMirrorsFromLine(line: string): string {
	return line
		.replace(/[ \t]*#(?:note|proj)[/-][^\s#]+/g, '')
		.replace(/ {2,}/g, ' ')
		.trimEnd();
}
