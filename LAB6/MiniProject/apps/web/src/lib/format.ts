// UTC keeps the displayed day identical for every viewer and in tests.
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const dateTimeFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
const ordinalRules = new Intl.PluralRules('en', { type: 'ordinal' });
const ordinalSuffixes: Record<string, string> = { one: 'st', two: 'nd', few: 'rd' };

export const formatDate = (iso: string) => dateFormat.format(new Date(iso));
export const formatDateTime = (iso: string) => `${dateTimeFormat.format(new Date(iso))} UTC`;
export const ordinal = (value: number) => `${value}${ordinalSuffixes[ordinalRules.select(value)] ?? 'th'}`;
export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
