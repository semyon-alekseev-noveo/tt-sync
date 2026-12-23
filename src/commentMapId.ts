/** Stable comment-map row id: task + comment fingerprint (ARCH-2 #378 pure helper). */
export function commentMapId(taskId: string, fingerprint: string): string {
	return `${taskId}:${fingerprint}`;
}
