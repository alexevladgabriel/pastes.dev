// Per-paste expiry ("delete after X"). Needs a bytebin that understands the
// Bytebin-Expiry header (minutes); it can only shorten the server's maximum.
// Configured with VITE_EXPIRY_OPTIONS, e.g. "1h,1d,7d,30d" (empty = off).

export const EXPIRY_HEADER = 'Bytebin-Expiry';
/** owner key (BYTEBIN_CONTENT_EXPIRY_KEYS on the server) that unlocks 'never' */
export const EXPIRY_KEY_HEADER = 'Bytebin-Expiry-Key';
export const NEVER = 'never';

const UNIT_MINUTES: Record<string, number> = {
  m: 1,
  h: 60,
  d: 60 * 24,
  w: 60 * 24 * 7,
};

/** "90m", "1h", "7d", "2w" -> minutes; undefined if not a valid duration */
export function durationToMinutes(value: string): number | undefined {
  const match = /^(\d+)([mhdw])$/.exec(value.trim().toLowerCase());
  if (!match) {
    return undefined;
  }
  const minutes = Number(match[1]) * UNIT_MINUTES[match[2]];
  return minutes > 0 ? minutes : undefined;
}

export function parseExpiryOptions(raw: string | undefined): string[] {
  if (!raw) {
    return [];
  }
  const options = raw
    .split(',')
    .map(option => option.trim().toLowerCase())
    .filter(option => durationToMinutes(option) !== undefined);
  return [...new Set(options)];
}

export function pickDefault(options: string[], wanted: string | undefined) {
  const normalised = wanted?.trim().toLowerCase();
  return normalised && options.includes(normalised)
    ? normalised
    : options[options.length - 1];
}

/** value for the Bytebin-Expiry header, if any */
export function expiryHeaderValue(option: string | undefined) {
  if (option === NEVER) {
    return NEVER;
  }
  const minutes = option ? durationToMinutes(option) : undefined;
  return minutes ? String(minutes) : undefined;
}

/** when a paste saved now with this option goes away (null = never, undefined = unknown) */
export function expiresAtFor(option: string | undefined, now: number) {
  if (option === NEVER) {
    return null;
  }
  const minutes = option ? durationToMinutes(option) : undefined;
  return minutes ? now + minutes * 60_000 : undefined;
}
