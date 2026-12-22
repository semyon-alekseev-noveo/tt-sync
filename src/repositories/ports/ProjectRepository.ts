/** Store port: projects / project groups cache (ARCH-2 #378). */
import type { IProject } from '@/api/types/Project';
import type { IProjectGroup } from '@/api/types/ProjectGroup';
import type { LocalProject } from '@/repositories/types';

export interface ProjectRepositoryPort {
	getAllProjects(): Promise<IProject[]>;
	getProjectById(id: string): Promise<IProject | undefined>;
	upsertProjects(projects: IProject[]): Promise<void>;
	getAllProjectGroups(): Promise<IProjectGroup[]>;
	getProjectGroupById(id: string): Promise<IProjectGroup | undefined>;
	upsertProjectGroups(groups: IProjectGroup[]): Promise<void>;
	replaceProjectGroups(groups: IProjectGroup[]): Promise<void>;
	getLocalProjects(): Promise<LocalProject[]>;
	bulkPutLocalProjects(rows: LocalProject[]): Promise<void>;
}
