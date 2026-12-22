/**
 * Shared dependencies for sync phase functions (PR 1 extract).
 * Populated by TickTickService; phases must not construct services themselves.
 */
import type { PluginContext } from '@/pluginContext';
import type { TickTickService } from '@/services/index';
import type { TickTickRestAPI } from '@/services/TicktickRestAPI';
import type { SyncActivityIndicator } from '@/services/SyncActivityIndicator';
import type { SyncRunContext } from '@/sync/SyncRunContext';
import type { NotifierPort, SettingsPort } from '@/ports';
import type { StorePorts } from '@/repositories/defaults';

export interface SyncPhaseDeps {
	plugin: PluginContext;
	service: TickTickService;
	ui: SyncActivityIndicator;
	ctx: SyncRunContext;
	/** Injected settings/notifier ports (ARCH-1); phases never read globals directly. */
	settings: SettingsPort;
	notifier: NotifierPort;
	/** Repository ports (ARCH-2); phases never import `@/db/*`. */
	stores: StorePorts;
	/** Present inside the locked API section of the orchestrator. */
	tickApi?: TickTickRestAPI;
}
