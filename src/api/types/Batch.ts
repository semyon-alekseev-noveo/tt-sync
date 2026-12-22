/** Raw batch/check response shape returned by the TickTick web session API. */
export interface IBatch {
	checkPoint: number;
	inboxId: string;
	projectGroups: unknown[];
	projectProfiles: unknown[];
	syncTaskBean: unknown;
	tags: unknown[];
}
