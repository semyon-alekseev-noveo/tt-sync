/**
 * Abyss Tasks `projects.membershipQuery` evaluator.
 *
 * Abyss decides "is this note a project?" with a small query language over
 * `(path, tags, frontmatter)`. We mirror it so TickTickSync and Abyss agree on
 * project membership instead of using a separate folder+tag rule.
 *
 * Supported grammar (same shapes Abyss accepts):
 *   and / or / not, parentheses
 *   #tag           → tag or child tag (case-insensitive)
 *   key=value      → frontmatter property equality (quoted values allowed)
 *   folder/        → path prefix (case-insensitive)
 *   glob           → path glob (*, **, ?)
 *
 * Unknown syntax → `undefined` (caller falls back to the legacy folder+tag rule).
 */

export interface ProjectQueryInput {
	path: string;
	tags: readonly string[];
	frontmatter?: Record<string, unknown>;
}

export type ProjectQueryEvaluator = (input: ProjectQueryInput) => boolean;

type Node =
	| { type: 'and' | 'or'; left: Node; right: Node }
	| { type: 'not'; child: Node }
	| { type: 'atom'; value: string };

type Token = { kind: '(' | ')' | 'op' | 'term'; value: string };

function tokenize(query: string): Token[] | undefined {
	const out: Token[] = [];
	let i = 0;
	while (i < query.length) {
		const ch = query[i];
		if (/\s/.test(ch)) { i += 1; continue; }
		if (ch === '(' || ch === ')') { out.push({ kind: ch, value: ch }); i += 1; continue; }
		if (ch === '"' || ch === "'") {
			const end = query.indexOf(ch, i + 1);
			if (end < 0) return undefined;
			out.push({ kind: 'term', value: query.slice(i, end + 1) });
			i = end + 1;
			continue;
		}
		let j = i;
		while (j < query.length && !/[\s()]/.test(query[j])) j += 1;
		const word = query.slice(i, j);
		const lower = word.toLowerCase();
		out.push({ kind: lower === 'and' || lower === 'or' || lower === 'not' ? 'op' : 'term', value: word });
		i = j;
	}
	return out;
}

class Parser {
	private pos = 0;
	constructor(private readonly tokens: Token[]) {}
	private peek(): Token | undefined { return this.tokens[this.pos]; }
	private take(): Token | undefined { return this.tokens[this.pos++]; }

	parse(): Node | undefined {
		const node = this.parseOr();
		if (!node || this.pos !== this.tokens.length) return undefined;
		return node;
	}

	private parseOr(): Node | undefined {
		let left = this.parseAnd();
		while (left) {
			const t = this.peek();
			if (!t || t.kind !== 'op' || t.value.toLowerCase() !== 'or') break;
			this.take();
			const right = this.parseAnd();
			if (!right) return undefined;
			left = { type: 'or', left, right };
		}
		return left;
	}

	private parseAnd(): Node | undefined {
		let left = this.parseUnary();
		while (left) {
			const t = this.peek();
			if (!t || t.kind !== 'op' || t.value.toLowerCase() !== 'and') break;
			this.take();
			const right = this.parseUnary();
			if (!right) return undefined;
			left = { type: 'and', left, right };
		}
		return left;
	}

	private parseUnary(): Node | undefined {
		const t = this.peek();
		if (!t) return undefined;
		if (t.kind === 'op' && t.value.toLowerCase() === 'not') {
			this.take();
			const child = this.parseUnary();
			return child ? { type: 'not', child } : undefined;
		}
		return this.parsePrimary();
	}

	private parsePrimary(): Node | undefined {
		const t = this.take();
		if (!t) return undefined;
		if (t.kind === '(') {
			const inner = this.parseOr();
			const close = this.take();
			if (!inner || !close || close.kind !== ')') return undefined;
			return inner;
		}
		if (t.kind === 'term') return { type: 'atom', value: t.value };
		return undefined;
	}
}

function unquote(value: string): string {
	const m = value.match(/^(["'])(.*)\1$/s);
	return m ? m[2] : value;
}

function globToRegExp(glob: string): RegExp {
	let out = '';
	for (let i = 0; i < glob.length; i += 1) {
		const ch = glob[i];
		if (ch === '*' && glob[i + 1] === '*') { out += '.*'; i += 1; }
		else if (ch === '*') out += '[^/]*';
		else if (ch === '?') out += '[^/]';
		else out += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
	}
	return new RegExp(`^${out}$`, 'i');
}

function atom(value: string, input: ProjectQueryInput): boolean {
	const term = unquote(value);
	if (!term) return false;
	if (term.startsWith('#')) {
		const want = term.slice(1).toLowerCase();
		return input.tags.some((tag) => {
			const t = tag.replace(/^#/, '').toLowerCase();
			return t === want || t.startsWith(`${want}/`);
		});
	}
	const eq = term.indexOf('=');
	if (eq >= 0) {
		const key = term.slice(0, eq).trim();
		const want = unquote(term.slice(eq + 1).trim());
		const got = input.frontmatter?.[key];
		if (Array.isArray(got)) return got.some(v => String(v) === want);
		return got !== undefined && String(got) === want;
	}
	if (term.endsWith('/')) {
		const prefix = term.toLowerCase();
		return input.path.toLowerCase().startsWith(prefix);
	}
	return globToRegExp(term).test(input.path);
}

function evaluate(node: Node, input: ProjectQueryInput): boolean {
	switch (node.type) {
		case 'and': return evaluate(node.left, input) && evaluate(node.right, input);
		case 'or': return evaluate(node.left, input) || evaluate(node.right, input);
		case 'not': return !evaluate(node.child, input);
		case 'atom': return atom(node.value, input);
	}
}

/** Compile a query; `undefined` means "cannot evaluate" (caller must fall back). */
export function compileProjectQuery(query: string | undefined): ProjectQueryEvaluator | undefined {
	const q = query?.trim();
	if (!q) return undefined;
	const tokens = tokenize(q);
	if (!tokens?.length) return undefined;
	const ast = new Parser(tokens).parse();
	if (!ast) return undefined;
	return (input: ProjectQueryInput) => {
		try { return evaluate(ast, input); } catch { return false; }
	};
}

export interface ProjectQueryRequirements {
	/** Positive tags required by the query (`#tag` atoms outside `not`/`or`). */
	tags: string[];
	/** Positive path prefixes (`folder/` atoms outside `not`/`or`). */
	prefixes: string[];
	/** Frontmatter `key=value` requirements outside `not`/`or`. */
	frontmatter: Record<string, string>;
	/** False when the query has `or`/`not`/glob parts we cannot guarantee by editing a note. */
	guaranteed: boolean;
}

function addRequirement(value: string, out: ProjectQueryRequirements): void {
	const term = unquote(value);
	if (!term) return;
	if (term.startsWith('#')) {
		const tag = term.slice(1);
		if (tag && !out.tags.includes(tag)) out.tags.push(tag);
		return;
	}
	const eq = term.indexOf('=');
	if (eq >= 0) {
		const key = term.slice(0, eq).trim();
		if (key) out.frontmatter[key] = unquote(term.slice(eq + 1).trim());
		return;
	}
	if (term.endsWith('/')) {
		if (!out.prefixes.includes(term)) out.prefixes.push(term);
		return;
	}
	// Glob or other path form: we cannot guarantee it by editing one note.
	out.guaranteed = false;
}

/** What a newly created project note must carry to satisfy the query. */
export function projectQueryRequirements(query: string | undefined): ProjectQueryRequirements | undefined {
	const q = query?.trim();
	if (!q) return undefined;
	const tokens = tokenize(q);
	if (!tokens?.length) return undefined;
	const ast = new Parser(tokens).parse();
	if (!ast) return undefined;
	const out: ProjectQueryRequirements = { tags: [], prefixes: [], frontmatter: {}, guaranteed: true };
	const visit = (node: Node, required: boolean): void => {
		switch (node.type) {
			case 'and': visit(node.left, required); visit(node.right, required); break;
			case 'or': out.guaranteed = false; visit(node.left, false); visit(node.right, false); break;
			case 'not': out.guaranteed = false; visit(node.child, false); break;
			case 'atom': if (required) addRequirement(node.value, out); break;
		}
	};
	visit(ast, true);
	return out;
}
