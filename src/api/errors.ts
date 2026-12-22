/** Pull could not read the TickTick delta. Callers must not treat this as an empty change set. */
export class TickTickPullError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'TickTickPullError';
	}
}
