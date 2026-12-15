/**
 * Minimal YAML frontmatter reader for files Obsidian has not indexed yet.
 *
 * `metadataCache.getFileCache()` is `null` for a note written to disk by
 * another process (CLI, script). Reading such a note's frontmatter through the
 * cache yields `undefined`, and callers that treat that as "empty" can erase
 * real values. This parser covers the subset TickTickSync cares about:
 * scalars, inline lists, block lists and `|`/`>` block scalars.
 */

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

function scalar(raw: string): unknown {
	const s = raw.trim();
	if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
		return s.slice(1, -1);
	}
	if (s === 'true') return true;
	if (s === 'false') return false;
	if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s);
	return s;
}

function inlineList(raw: string): unknown[] {
	const body = raw.slice(1, -1).trim();
	if (!body) return [];
	return body.split(',').map(x => scalar(x)).filter(x => x !== '');
}

/** Parse a frontmatter block; `undefined` when the note has none. */
export function parseFrontMatterText(text: string): Record<string, unknown> | undefined {
	const m = FRONT_MATTER.exec(text);
	if (!m) return undefined;
	const lines = m[1].split(/\r?\n/);
	const out: Record<string, unknown> = {};
	let key: string | undefined;
	let list: unknown[] | undefined;
	let block: { key: string; folded: boolean; lines: string[] } | undefined;

	const flushBlock = () => {
		if (!block) return;
		out[block.key] = block.folded ? block.lines.join(' ').trim() : block.lines.join('\n');
		block = undefined;
	};

	for (const line of lines) {
		if (block) {
			if (!line.trim() || /^\s+/.test(line)) {
				block.lines.push(line.trim());
				continue;
			}
			flushBlock();
		}
		if (!line.trim() || line.trimStart().startsWith('#')) continue;

		const item = /^\s*-\s+(.*)$/.exec(line);
		if (item && key && list) {
			list.push(scalar(item[1]));
			continue;
		}

		const kv = /^([A-Za-z0-9_\-$.]+)\s*:\s*(.*)$/.exec(line);
		if (!kv) continue;
		key = kv[1];
		const raw = kv[2].trim();
		list = undefined;
		if (!raw) {
			list = [];
			out[key] = list;
			continue;
		}
		if (raw === '|' || raw === '>') {
			block = { key, folded: raw === '>', lines: [] };
			continue;
		}
		out[key] = raw.startsWith('[') && raw.endsWith(']') ? inlineList(raw) : scalar(raw);
	}
	flushBlock();
	return out;
}
