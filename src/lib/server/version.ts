// The keytag version: package.json's, unless KEYTAG_VERSION says otherwise (say, a CI build tag).
import pkg from '../../../package.json' with { type: 'json' };

export function keytagVersion(env = process.env): string {
	return env.KEYTAG_VERSION || pkg.version;
}
