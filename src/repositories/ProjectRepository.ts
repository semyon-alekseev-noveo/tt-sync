/** Dexie adapter for {@link ProjectRepositoryPort} (ARCH-2 #378). */
import { db } from '@/db/dexie';
import { getAllProjectGroups, getAllProjects, getProjectById, upsertProjectGroups, upsertProjects } from '@/db/projects';
import type { IProject } from '@/api/types/Project';
import type { IProjectGroup } from '@/api/types/ProjectGroup';
import type { ProjectRepositoryPort } from '@/repositories/ports/ProjectRepository';
import type { LocalProject } from '@/repositories/types';

export class DexieProjectRepository implements ProjectRepositoryPort {
	getAllProjects(): Promise<IProject[]> {
		return getAllProjects();
	}

	getProjectById(id: string): Promise<IProject | undefined> {
		return getProjectById(id);
	}

	upsertProjects(projects: IProject[]): Promise<void> {
		return upsertProjects(projects);
	}

	getAllProjectGroups(): Promise<IProjectGroup[]> {
		return getAllProjectGroups();
	}

	async getProjectGroupById(id: string): Promise<IProjectGroup | undefined> {
		const row = await db.projectGroups.get(id);
		return row?.group;
	}

	upsertProjectGroups(groups: IProjectGroup[]): Promise<void> {
		return upsertProjectGroups(groups);
	}

	async replaceProjectGroups(groups: IProjectGroup[]): Promise<void> {
		await db.projectGroups.clear();
		if (groups.length > 0) {
			await db.projectGroups.bulkPut(groups.map(g => ({ id: g.id, group: g })));
		}
	}

	getLocalProjects(): Promise<LocalProject[]> {
		return db.projects.toArray();
	}

	async bulkPutLocalProjects(rows: LocalProject[]): Promise<void> {
		await db.projects.bulkPut(rows);
	}
}
