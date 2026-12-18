import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	requestUrl: vi.fn(),
}));

vi.mock('obsidian', async importOriginal => {
	const actual = await importOriginal<Record<string, unknown>>();
	return { ...actual, requestUrl: h.requestUrl };
});
vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import {
	createLoginRequestOptions,
	createRequestOptions,
	extractTitleContent,
	generateTickDeviceId,
	tickMakeRequest,
	tickSetError,
	type TickHttpHost,
} from '@/api/tickHttp';

function host(overrides: Partial<TickHttpHost> = {}): TickHttpHost {
	return {
		token: 'tok',
		cookieHeader: 'a=1;',
		cookies: ['a=1'],
		userAgent: 'UA',
		deviceAgent: 'DEV',
		originUrl: 'https://ticktick.com',
		lastError: undefined,
		...overrides,
	};
}

describe('tickHttp helpers', () => {
	beforeEach(() => {
		localStorage.clear();
		h.requestUrl.mockReset();
	});

	it('builds login and API request options', () => {
		const login = createLoginRequestOptions(host(), 'https://ticktick.com/signin', { u: 'x' });
		expect(login.method).toBe('POST');
		expect(login.headers && login.headers['x-device']).toBe('DEV');
		expect(login.body).toBe(JSON.stringify({ u: 'x' }));
		const api = createRequestOptions(host(), 'POST', 'https://api/task', { title: 't' });
		expect(api.headers && api.headers.Cookie).toBe('t=tok;a=1;');
		expect(api.headers && api.headers.t).toBe('tok');
		expect(api.body).toBe(JSON.stringify({ title: 't' }));
		expect(api.throw).toBe(false);
	});

	it('extracts title text from HTML and generates a stable prefixed device id', () => {
		expect(extractTitleContent('<html><title>Boom</title></html>')).toBe('Boom');
		const first = generateTickDeviceId();
		expect(first.startsWith('66')).toBe(true);
		expect(first).toHaveLength(24);
		expect(generateTickDeviceId()).toBe(first);
		localStorage.setItem('TTS_UniqueID', 'bad-legacy-id');
		const repaired = generateTickDeviceId();
		expect(repaired).toHaveLength(24);
		expect(repaired.includes('-')).toBe(false);
	});

	it('handles empty 200 bodies and stores refreshed cookies', async () => {
		h.requestUrl.mockResolvedValue({ status: 200, headers: { 'set-cookie': ['b=2'] }, text: '   ', json: {} });
		const hst = host();
		expect(await tickMakeRequest(hst, 'Op', 'https://api/x', 'GET')).toEqual({});
		expect(hst.cookies).toEqual(['b=2']);
		expect(hst.cookieHeader).toBe('b=2;');
		expect(localStorage.getItem('TTS_Cookies')).toBe('b=2;');
	});

	it('returns JSON and falls back to parsing text when .json throws', async () => {
		h.requestUrl.mockResolvedValue({ status: 200, headers: {}, text: '{"ok":true}', get json() { throw new Error('bad json getter'); } });
		expect(await tickMakeRequest(host(), 'Op', 'https://api/x', 'GET')).toEqual({ ok: true });
		h.requestUrl.mockResolvedValue({ status: 200, headers: {}, text: '{"a":1}', json: { a: 1 } });
		expect(await tickMakeRequest(host(), 'Op', 'https://api/x', 'GET')).toEqual({ a: 1 });
	});

	it('records a non-200 error and returns null', async () => {
		h.requestUrl.mockResolvedValue({ status: 401, headers: {}, text: '<title>Nope</title>', json: { error: 'bad' } });
		const hst = host();
		expect(await tickMakeRequest(hst, 'Op', 'https://api/x', 'GET')).toBeNull();
		expect(hst.lastError).toMatchObject({ operation: 'Op', statusCode: 401, errorMessage: { error: 'bad' } });
	});

	it('tickSetError marks 429 and unexpected errors', () => {
		const hst = host();
		tickSetError(hst, 'Op', { status: 429, headers: {}, json: {}, text: '' }, null);
		expect(hst.lastError).toMatchObject({ statusCode: 429 });
		tickSetError(hst, 'Op', null, new Error('network'));
		expect(hst.lastError).toMatchObject({ statusCode: 666, operation: 'Op' });
	});
});
