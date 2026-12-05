/**
 * UX-SET-STATUS-OFF-RO (R3 of the FMT-OFF matrix, #201 / issue #332).
 *
 * While `abyssTasksFormat` is OFF but the Abyss config is present, the status → list
 * table must stay visible but read-only, with an «inactive» badge. Rows become editable
 * again when the flag is back on. The predicate is the R1 one (`fmtOffWarnPredicate`).
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
	STATUS_LIST_OFF_RO_BANNER,
	STATUS_LIST_OFF_RO_LABEL,
	statusListTableInactive,
	statusListTableVisible,
} from '@/ui/settings/settingsUxVisibility';
import { fmtOffWarnPredicate } from '@/sync/fmtOffWarn';

const abyssConfig = {
	projectSchemeEnabled: true,
	statusListMappings: [{ char: '!', list: 'nextAction', listId: 'x' }],
	syncScopeFolders: ['30 Tasks/'],
};

describe('UX-SET-STATUS-OFF-RO predicate', () => {
	it('inactive only while flag OFF + Abyss config present', () => {
		expect(statusListTableInactive({ ...abyssConfig, abyssTasksFormat: false })).toBe(true);
		expect(statusListTableInactive({ ...abyssConfig, abyssTasksFormat: true })).toBe(false);
	});

	it('not inactive without the Abyss config', () => {
		expect(statusListTableInactive({ abyssTasksFormat: false, projectSchemeEnabled: false })).toBe(false);
		expect(
			statusListTableInactive({
				abyssTasksFormat: false,
				projectSchemeEnabled: true,
				statusListMappings: [],
				syncScopeFolders: ['30 Tasks/'],
			}),
		).toBe(false);
		expect(
			statusListTableInactive({
				abyssTasksFormat: false,
				projectSchemeEnabled: true,
				statusListMappings: [{ char: '!', list: 'x', listId: 'x' }],
				syncScopeFolders: [],
			}),
		).toBe(false);
	});

	it('agrees with the R1 warning predicate (no drift)', () => {
		for (const abyssTasksFormat of [false, true]) {
			const s = { ...abyssConfig, abyssTasksFormat };
			expect(statusListTableInactive(s)).toBe(fmtOffWarnPredicate(s));
		}
	});

	it('visible when the flag is ON, or when OFF with the Abyss config', () => {
		expect(statusListTableVisible({ ...abyssConfig, abyssTasksFormat: true })).toBe(true);
		expect(statusListTableVisible({ ...abyssConfig, abyssTasksFormat: false })).toBe(true);
		expect(statusListTableVisible({ abyssTasksFormat: false })).toBe(false);
	});

	it('copy names the inactive state', () => {
		expect(STATUS_LIST_OFF_RO_LABEL).toMatch(/inactive/i);
		expect(STATUS_LIST_OFF_RO_BANNER).toMatch(/OFF/i);
	});
});

describe('UX-SET-STATUS-OFF-RO wiring (source asserts)', () => {
	const svelte = readFileSync(join(__dirname, '../ui/settings/svelte/NotesSettings.svelte'), 'utf8');

	it('renders the status → list table outside the format-only block', () => {
		expect(svelte).toContain('statusListTableVisible');
		expect(svelte).toContain('statusListTableInactive');
	});

	it('binds the textarea read-only and disabled while inactive', () => {
		expect(svelte).toContain('readonly={statusListInactive}');
		expect(svelte).toContain('aria-disabled={statusListInactive}');
	});

	it('shows the inactive badge and label', () => {
		expect(svelte).toContain('STATUS_LIST_OFF_RO_BANNER');
		expect(svelte).toContain('STATUS_LIST_OFF_RO_LABEL');
	});
});
