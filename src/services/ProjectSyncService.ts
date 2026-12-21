import { App, TFile, TFolder } from 'obsidian';
import type { PluginContext } from '@/pluginContext';
import type { IProject } from '@/api/types/Project';
import type { FolderSyncService } from '@/services/FolderSyncService';
import { FoundDuplicateListsModal } from '@/modals/FoundDuplicateListsModal';
import { getDefaultFolder } from '@/settings';
import { obsidianNotifier, obsidianSettingsPort, type NotifierPort, type SettingsPort } from '@/ports';
import log from '@/utils/logger';
import { defaultStorePorts } from '@/repositories/defaults';
import type { FileRepositoryPort, ProjectRepositoryPort } from '@/repositories/ports';
import { healSyncedLists, isListAllowed, listStubFilesEnabled, unmatchedEntries } from '@/syncScope';

export class ProjectSyncService {
	app: App;
	plugin: PluginContext;
	folderSyncService?: FolderSyncService;

	constructor(
		app: App,
		plugin: PluginContext,
		private readonly settings: SettingsPort = obsidianSettingsPort,
		private readonly notifier: NotifierPort = obsidianNotifier,
		private readonly projects: ProjectRepositoryPort = defaultStorePorts.projects,
		private readonly files: FileRepositoryPort = defaultStorePorts.files,
	) {
		this.app = app;
		this.plugin = plugin;
	}

	setFolderSyncService(service: FolderSyncService): void {
		this.folderSyncService = service;
	}

	async saveProjectsToCache(projects: IProject[]): Promise<boolean> {
		try {
			const inboxProject = {
				id: this.settings.get('inboxID'),
				name: this.settings.get('inboxName')
			} as IProject;
			projects.push(inboxProject);

			const duplicates = projects.reduce((acc, obj, index, arr) => {
				const duplicateIndex = arr.findIndex(item => item.name === obj.name && item.id !== obj.id);
				if (duplicateIndex !== -1 && !acc.includes(obj)) {
					acc.push(obj);
				}
				return acc;
			}, [] as IProject[]);
			const sortedDuplicates = duplicates.sort((a, b) => a.name.localeCompare(b.name));
			if (sortedDuplicates.length > 0) {
				const dupList = sortedDuplicates.map(thing => `${thing.id} ${thing.name}`);
				log.debug('Found duplicate lists: ', dupList);
				await this.showFoundDuplicatesModal(this.app, this.plugin, sortedDuplicates);
				return false;
			}

			// GTD scope: only allow-listed lists get a file entry / vault stub. Empty list = none.
			// A list renamed in TickTick keeps its entry (old name -> new name).
			const healed = healSyncedLists(this.settings.get('syncedLists'), await this.projects.getAllProjects(), projects);
			if (healed) {
				this.settings.patch({ syncedLists: healed });
				await this.plugin.saveSettings();
				log.info('syncedLists refreshed for renamed list(s)', healed);
			}
			const entries = this.settings.get('syncedLists') ?? [];
			if (!entries.length) {
				log.warn('syncedLists is empty: no list files are created and nothing is pulled.');
			}
			const unknown = unmatchedEntries(entries, projects);
			if (unknown.length) log.warn('syncedLists entries match no TickTick list:', unknown);
			for (const project of projects) {
				if (!this.isListSynced(project)) {
					log.debug(`List not in syncedLists, no file: ${project.name}`);
					continue;
				}
				await this.checkProjectRename(project.id, project.name, project)
			}

			const localProjects = projects.map(p => ({ id: p.id, project: p }));
			await this.projects.bulkPutLocalProjects(localProjects);

			return true;
		} catch (error) {
			log.error('Error on save projects: ', error);
			this.notifier.warn(`error on save projects: ${error instanceof Error ? error.message : String(error)}`);
		}
		return false;
	}

	/** Allow-listed (syncedLists), including the scheme Projects list (empty list stub). */
	private isListSynced(list: { id: string; name: string }): boolean {
		return isListAllowed(this.settings.get('syncedLists'), list);
	}

	async checkProjectRename(ttProjectId: string, ttProjectName: string, ttProject?: IProject): Promise<void> {
		if (!this.isListSynced({ id: ttProjectId, name: ttProjectName })) return;
		// UX-STUB-1 / hub: Abyss/GTD or newTasksFile — no per-list mirror stubs.
		if (!listStubFilesEnabled()) return;
		const fileMetadatas = await this.plugin.fileMetadataService.getAllFileMetadata();
		if (!fileMetadatas) return;
		const projects = await this.projects.getAllProjects();

		const project = projects.find(p => p.id === ttProjectId);
		// A project needs a file mapping whether it is brand new to us or was
		// cached before we ever managed to map it to a file (first run: the
		// projects cache is populated in the same pass, so nothing ever looks
		// "new" again and the mapping would never be created).
		const mappedPath = await this.plugin.fileMetadataService.getFilepathForProjectId(ttProjectId);
		if (!mappedPath) {
			let newFilePath: string;
			const folder = getDefaultFolder();
			const sanitize = (name: string): string =>
				name.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
			const safeProjectName = sanitize(ttProjectName);

			if (this.settings.get('keepProjectFolders') && ttProject?.groupId) {
				const group = await this.projects.getProjectGroupById(ttProject.groupId);
				const groupName = group?.name;
				if (groupName && groupName.trim().length > 0) {
					const safeGroupName = sanitize(groupName);
					const base = (folder ? folder + "/" : "");
					newFilePath = `${base}${safeGroupName}/${safeProjectName}.md`;
				} else {
					newFilePath = (folder ? folder + "/" : "") + safeProjectName + '.md';
				}
			} else {
				newFilePath = (folder ? folder + "/" : "") + safeProjectName + '.md';
			}

			const vaultFile = this.app?.vault?.getAbstractFileByPath ? this.app.vault.getAbstractFileByPath(newFilePath) : undefined;

			log.debug(`Unmapped project: ${ttProjectName} (${ttProjectId}). Creating file entry: ${newFilePath}`);
			await this.files.upsertFile(newFilePath, ttProjectId);

			// Create the vault file if it doesn't exist yet
			if (!(vaultFile instanceof TFile)) {
				try {
					let normalizedPath = newFilePath;
					if (normalizedPath.startsWith('/')) {
						normalizedPath = normalizedPath.substring(1);
					}

					const parentPath = normalizedPath.includes('/') ? normalizedPath.substring(0, normalizedPath.lastIndexOf('/')) : '';
					if (parentPath) {
						const parts = parentPath.split('/').filter(Boolean);
						let current = '';
						for (const part of parts) {
							current = current ? `${current}/${part}` : part;
							const folder = this.app.vault.getAbstractFileByPath(current);
							if (!folder) {
								log.debug(`Creating folder: ${current}`);
								await this.app.vault.createFolder(current);
							} else if (!(folder instanceof TFolder)) {
								log.error(`Path conflict: ${current} exists and is not a folder`);
								return;
							}
						}
					}

					const whoAdded = `${this.plugin.manifest.name} -- ${this.plugin.manifest.version}`;
					log.debug(`Creating vault file: ${normalizedPath}`);
					await this.app.vault.create(normalizedPath, `== Added by ${whoAdded} == `);
				} catch (error) {
					if ((error as Error).message?.includes('File already exists')) {
						log.debug(`File already exists: ${newFilePath}`);
					} else {
						log.error(`Error creating vault file ${newFilePath}:`, error);
					}
				}
			}

			return;
		}
		if (project && project.name !== ttProjectName) {
			log.debug(`Project Name Changed from ${project?.name} to ${ttProjectName}`)

			const files = await this.files.getAllFiles();
			const currentFile = files.find(f => f.defaultProjectId === ttProjectId);

			let currentFilePath;

			if (!currentFile) {
				log.debug(`No file found for project ${ttProjectId}`);
				currentFilePath = await this.plugin.fileMetadataService.getFilepathForProjectId(ttProjectId);
				log.debug(`currentFilePath: ${currentFilePath}`);
				if (!currentFilePath) {
					log.debug(`No file found for project ${ttProjectId} and no default file found`);
					return
				}
			} else {
				currentFilePath = currentFile.path;
			}

			let newFilePath: string;
			if (this.folderSyncService) {
				newFilePath = await this.folderSyncService.getFilePathForProject(ttProjectId, ttProjectName, ttProject?.groupId);
			} else {
				const folder = getDefaultFolder();
				const safeProjectName = ttProjectName.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
				newFilePath = (folder ? folder + "/" : "") + safeProjectName + '.md';
			}

			log.debug(`Renaming project file from ${currentFilePath} to ${newFilePath}`);

			if (currentFilePath !== newFilePath) {
				const vaultFile = this.app.vault.getAbstractFileByPath(currentFilePath);
				if (vaultFile && vaultFile instanceof TFile) {
					log.debug(`Renaming ${currentFilePath} to ${newFilePath}`);
					await this.app.vault.rename(vaultFile, newFilePath);
					log.debug(`Updating file path in database from ${currentFilePath} to ${newFilePath}`);
					await this.plugin.fileMetadataService.updateFilePath(currentFilePath, newFilePath);
				} else {
					log.warn(`File ${currentFilePath} not found in vault, updating database only`);
					await this.plugin.fileMetadataService.updateFilePath(currentFilePath, newFilePath);
				}
			}
		}
	}

	private async showFoundDuplicatesModal(app: App, plugin: PluginContext, projects: IProject[]) {
		const myModal = new FoundDuplicateListsModal(app, plugin, projects, () => {});
		return await myModal.showModal();
	}
}
