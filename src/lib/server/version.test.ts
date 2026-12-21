import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { keytagVersion } from './version.ts';

describe('keytagVersion', () => {
	it('comes from package.json unless KEYTAG_VERSION is set', () => {
		const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
		expect(keytagVersion({})).toBe(pkg.version);
		expect(keytagVersion({ KEYTAG_VERSION: '' })).toBe(pkg.version);
		expect(keytagVersion({ KEYTAG_VERSION: '9.9.9' })).toBe('9.9.9');
	});
});
