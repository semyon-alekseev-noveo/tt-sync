import { vi } from 'vitest';

/** Deterministic wall clock for sync-harness tests (2026-06-01T12:00:00Z). */
export const HARNESS_EPOCH_MS = Date.UTC(2026, 5, 1, 12, 0, 0);

/**
 * Monotonic test clock. Installs Vitest fake `Date` (not timers, so real
 * setTimeout-based code keeps working) and advances explicitly between steps.
 */
export class HarnessClock {
	private current: number;
	private installed = false;

	constructor(start = HARNESS_EPOCH_MS, opts?: { install?: boolean }) {
		this.current = start;
		if (opts?.install !== false) {
			vi.useFakeTimers({ toFake: ['Date'] });
			vi.setSystemTime(start);
			this.installed = true;
		}
	}

	now(): number {
		return this.current;
	}

	/** Advance the clock and return the new value. */
	tick(ms = 1000): number {
		this.current += ms;
		if (this.installed) vi.setSystemTime(this.current);
		return this.current;
	}

	set(ms: number): void {
		this.current = ms;
		if (this.installed) vi.setSystemTime(ms);
	}

	dispose(): void {
		if (!this.installed) return;
		this.installed = false;
		vi.useRealTimers();
	}
}

/** TickTick-style ISO timestamp: `2026-06-01T12:00:01.000+0000`. */
export function toTickTickTime(ms: number): string {
	return new Date(ms).toISOString().replace(/Z$/, '+0000');
}
