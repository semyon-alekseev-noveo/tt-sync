/**
 * `#inbox` is not a tag in the GTD model: Inbox is the default list.
 *
 * Legacy vault lines may still carry `#inbox`; it is stripped from every
 * TickTick payload and never used as a routing/mapping tag.
 */
export const INBOX_TAG = 'inbox';

export const isInboxTag = (tag: string): boolean =>
	tag.replace(/^#/, '').trim().toLowerCase() === INBOX_TAG;

export function stripInboxTag(tags: readonly string[]): string[] {
	return tags.filter(t => !isInboxTag(t));
}
