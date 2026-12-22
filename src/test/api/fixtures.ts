import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DIR = resolve(process.cwd(), 'src/test/fixtures/ticktick');

/** Raw fixture text (e.g. empty HTTP 200 body, HTML error page). */
export function fixtureText(name: string): string {
	return readFileSync(resolve(DIR, name), 'utf8');
}

/** Parsed JSON fixture. */
export function fixture<T = unknown>(name: string): T {
	return JSON.parse(fixtureText(name)) as T;
}
