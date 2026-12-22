/**
 * ARCH-7 (#373) — TickTick provider factory.
 *
 * Keeps the single raw `Tick` web client (via the existing singleton factory)
 * behind capability adapters. Callers that used to hold a raw `Tick` can use
 * `getTickClient()` and depend on `TickTickClient` / the narrow capability ports.
 */
import { getTick } from '@/api/tick_singleton_factory';
import type { Tick } from '@/api';
import type { TickTickClient } from '@/providers/ports';
import { createTickTickProviders, type RawTick, type TickTickProviders } from './adapters';

export type TickInitOptions = {
	baseUrl?: string;
	token?: string;
	checkPoint?: number;
	username?: string;
	password?: string;
};

export function createTickTickClient(raw: Tick | RawTick): TickTickClient {
	return createTickTickProviders(raw as RawTick).client;
}

export function getTickProviders(options: TickInitOptions = {}): TickTickProviders {
	return createTickTickProviders(getTick(options) as unknown as RawTick);
}

export function getTickClient(options: TickInitOptions = {}): TickTickClient {
	return getTickProviders(options).client;
}

export { createTickTickProviders } from './adapters';
export type { RawTick, TickTickProviders } from './adapters';
