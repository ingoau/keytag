import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad, RequestEvent } from './$types';
import {
	adminGroupKey,
	appSnippet,
	canWriteConfig,
	checkBootstrap,
	clientKeyFor,
	configuredUrl,
	setWizardClaim,
	useUpBootstrap,
	validateWelcome,
	welcomeYaml,
	wizardAccess,
	wizardClaim,
	writeWelcome,
	type WizardClaim
} from '#lib/server/web/wizard.ts';
import { adminUsers, addMember, getUser, DirectoryError } from '#lib/server/services/directory.ts';
import { checkIdentity, createUser, updateUnclaimedUser } from '#lib/server/services/accounts.ts';
import { setSetupCookie } from '#lib/server/web/setup.ts';
import { needsSudo, requireAdminLevel } from '#lib/server/web/guard.ts';
import { audit } from '#lib/server/services/audit.ts';
import { sha256 } from '#lib/server/crypto.ts';
import type { Runtime } from '#lib/server/runtime.ts';
import {
	addItemEdit,
	checkWrites,
	commitWrites,
	ConfigWriteError
} from '#lib/server/config/writer.ts';

type Step = 'welcome' | 'account' | 'passkey' | 'checks' | 'app' | 'done';

function stepsFor(full: boolean): { key: Step; label: string }[] {
	return full
		? [
				{ key: 'welcome', label: 'Welcome' },
				{ key: 'account', label: 'Your account' },
				{ key: 'passkey', label: 'Passkey' },
				{ key: 'checks', label: 'Checks' },
				{ key: 'app', label: 'First app' },
				{ key: 'done', label: 'Done' }
			]
		: [
				{ key: 'account', label: 'Your account' },
				{ key: 'passkey', label: 'Passkey' },
				{ key: 'checks', label: 'Checks' },
				{ key: 'done', label: 'Done' }
			];
}

export const load: PageServerLoad = async (event) => {
	const { rt } = event.locals;
	const c = rt.config;
	const token = event.url.searchParams.get('token');
	if (token) {
		const b = await checkBootstrap(rt, token);
		if (b && !(await adminUsers(rt)).length) {
			const prev = wizardClaim(rt, event);
			const same = prev?.t === token;
			setWizardClaim(rt, event, {
				t: token,
				full: same ? prev.full : !configuredUrl(rt),
				wrote: same ? prev.wrote : false,
				draft: same ? prev.draft : undefined,
				uid: same ? prev.uid : undefined,
				until: b.expires
			});
			// Drop the token from the address bar (and history).
			redirect(303, '/setup');
		}
	}

	const access = await wizardAccess(rt, event);
	if (access.kind !== 'wizard') return { view: access.kind, brandName: c.branding.name };

	const { claim, adminDone } = access;
	const urlSet = !!configuredUrl(rt);
	const steps = stepsFor(claim.full);
	const keys = steps.map((s) => s.key);
	// Passkeys are tied to the public address; they can't be made anywhere else. The wizard's
	// cookie doesn't follow you there either, so move before filling in the account.
	const moveTo =
		event.url.origin !== c.url && access.bootstrap
			? `${c.url}/setup?token=${encodeURIComponent(claim.t)}`
			: null;
	const max: Step =
		claim.full && !urlSet
			? 'welcome'
			: adminDone
				? 'done'
				: claim.draft && !moveTo
					? 'passkey'
					: 'account';
	const fallback: Step = max === 'done' ? 'checks' : max;
	let step = (event.url.searchParams.get('step') as Step | null) ?? fallback;
	if (!keys.includes(step)) step = fallback;
	if (keys.indexOf(step) > keys.indexOf(max)) redirect(303, `/setup?step=${max}`);

	const expiresIn = access.bootstrap ? access.bootstrap.expires - Date.now() : null;
	const s = event.locals.session;
	const base = {
		view: 'wizard' as const,
		step,
		steps,
		expiresIn,
		adminDone,
		full: claim.full,
		wrote: !!claim.wrote,
		brandName: c.branding.name
	};

	switch (step) {
		case 'welcome':
			return {
				...base,
				welcome: {
					saved: urlSet ? { url: c.url, name: c.branding.name, hue: c.branding.hue } : null,
					canWrite: canWriteConfig(rt),
					writableDir: rt.configs.isWritableDir(),
					hasFiles: c.fileCount > 0,
					name: c.branding.name === 'keytag' ? '' : c.branding.name,
					hue: c.branding.hue
				}
			};
		case 'account':
			return {
				...base,
				account: {
					user:
						adminDone && s
							? { username: s.user.username, name: s.user.name, email: s.user.email }
							: (claim.draft ?? null),
					url: c.url,
					moveTo,
					found: claim.full
						? null
						: {
								files: c.fileCount,
								name: c.branding.name,
								url: c.url,
								apps: c.clients.size + c.forwardAuth.rules.length + c.bookmarks.size,
								groups: c.groups.size,
								upstreams: [...c.upstreams.values()].map((u) => u.displayName)
							}
				}
			};
		case 'passkey':
			return {
				...base,
				passkey: { username: (adminDone && s ? s.user.username : claim.draft?.username) ?? '' }
			};
		case 'checks':
			return { ...base };
		case 'app':
			return {
				...base,
				app: {
					adminGroup: adminGroupKey(rt) ?? 'admins',
					writable: c.writable,
					existing: [...c.clients.keys()]
				}
			};
		case 'done':
			return {
				...base,
				done: {
					firstName: (s?.user.name ?? '').split(' ')[0] || s?.user.username || '',
					apps: c.clients.size + c.forwardAuth.rules.length + c.bookmarks.size,
					dataDir: rt.opts.dataDir,
					keyOrigin: rt.keys.origin
				}
			};
	}
};

async function requireWizard(event: RequestEvent) {
	const access = await wizardAccess(event.locals.rt, event);
	if (access.kind !== 'wizard') redirect(303, '/setup');
	return access;
}

function str(fd: FormData, k: string) {
	return String(fd.get(k) ?? '').trim();
}

async function hasPasskey(rt: Runtime, userId: string) {
	return !!(await rt.db
		.selectFrom('passkeys')
		.select('id')
		.where('user_id', '=', userId)
		.executeTakeFirst());
}

function identityError(e: DirectoryError) {
	return { error: e.message, field: /email/i.test(e.message) ? 'email' : 'username' };
}

export const actions: Actions = {
	welcome: async (event) => {
		const { rt } = event.locals;
		const access = await requireWizard(event);
		const fd = await event.request.formData();
		const v = validateWelcome({ name: fd.get('name'), url: fd.get('url'), hue: fd.get('hue') });
		if (!v.input) return fail(400, { error: v.error, field: v.field });
		if (configuredUrl(rt)) redirect(303, '/setup?step=account');
		if (!canWriteConfig(rt))
			return fail(409, {
				error: 'config.d isn’t empty or writable any more, so save the file yourself.',
				yaml: welcomeYaml(v.input)
			});
		const res = await writeWelcome(rt, v.input);
		if (!res.ok) return fail(400, { error: `That didn’t load: ${res.problems.join('; ')}` });
		const claim: WizardClaim = { ...access.claim, wrote: true };
		setWizardClaim(rt, event, claim);
		await audit(rt, {
			action: 'setup.config_written',
			actor: { id: null, name: 'setup wizard', ip: event.locals.ip, via: 'portal' },
			details: { file: 'keytag.yaml', url: v.input.url }
		});
		redirect(303, '/setup?step=account');
	},

	/** Check the first admin's details and keep them for the passkey step. */
	account: async (event) => {
		const { rt } = event.locals;
		const access = await requireWizard(event);
		const { uid } = access.claim;
		// With a passkey saved the account is claimed, so its details can't change here.
		if (access.adminDone || (uid && (await hasPasskey(rt, uid))))
			redirect(303, '/setup?step=passkey');
		const fd = await event.request.formData();
		const name = str(fd, 'name');
		if (!name) return fail(400, { error: 'Add your name', field: 'name' });
		if (name.length > 80) return fail(400, { error: 'That name is a bit long', field: 'name' });
		// The details travel in a cookie, which browsers drop when it's too big.
		if (str(fd, 'email').length > 254)
			return fail(400, { error: 'That email doesn’t look right', field: 'email' });
		let who;
		try {
			who = await checkIdentity(
				rt,
				{ username: str(fd, 'username'), email: str(fd, 'email') },
				uid
			);
		} catch (e) {
			if (e instanceof DirectoryError) return fail(400, identityError(e));
			throw e;
		}
		setWizardClaim(rt, event, { ...access.claim, draft: { ...who, name } });
		redirect(303, '/setup?step=passkey');
	},

	/** Create (or fix) the first admin's account, then let the browser register a passkey for it. */
	startPasskey: async (event) => {
		const { rt } = event.locals;
		const access = await requireWizard(event);
		if (access.adminDone) return { ok: true };
		const input = access.claim.draft;
		if (!input) return fail(400, { error: 'Fill in your account first' });
		let uid = access.claim.uid;
		try {
			if (uid && (await getUser(rt, uid))) {
				if (!(await hasPasskey(rt, uid))) await updateUnclaimedUser(rt, uid, input);
				// Saved, but finishing didn't go through: skip the ceremony, this device would refuse.
				else if (event.locals.session?.user.id === uid) return { ok: true, saved: true };
			} else {
				// No groups yet: admin access is granted only once the passkey exists.
				uid = await createUser(rt, input, {
					actor: { id: null, name: 'setup wizard', ip: event.locals.ip, via: 'portal' },
					source: 'setup'
				});
			}
		} catch (e) {
			if (e instanceof DirectoryError) return fail(400, identityError(e));
			throw e;
		}
		setWizardClaim(rt, event, { ...access.claim, uid });
		setSetupCookie(rt, event, { userId: uid!, via: 'wizard', b: sha256(access.claim.t) });
		return { ok: true };
	},

	/** After the passkey: make them admin and retire the bootstrap link. */
	finishAccount: async (event) => {
		const { rt } = event.locals;
		const access = await requireWizard(event);
		if (access.adminDone) return { ok: true };
		const uid = access.claim.uid;
		const s = event.locals.session;
		if (!uid || s?.user.id !== uid) return fail(400, { error: 'Create your passkey first' });
		if (!(await hasPasskey(rt, uid))) return fail(400, { error: 'Create your passkey first' });
		const group = adminGroupKey(rt);
		if (!group)
			return fail(500, {
				error: 'There’s no admin group in your config. Add a group with permissions: [admin].'
			});
		const actor = { id: uid, name: s.user.name, ip: event.locals.ip, via: 'portal' as const };
		await addMember(rt, uid, group, { source: 'setup', actor });
		await useUpBootstrap(rt);
		// From here the wizard is the admin's (for an hour), not the bootstrap link's.
		setWizardClaim(rt, event, { ...access.claim, adminAt: Date.now() });
		await audit(rt, {
			action: 'setup.admin_created',
			actor,
			target: { type: 'user', id: uid, name: s.user.name },
			details: { group }
		});
		return { ok: true };
	},

	/** Writable config only: add the first app's client for them. */
	saveApp: async (event) => {
		const { rt } = event.locals;
		const access = await requireWizard(event);
		if (!access.adminDone) return fail(403, { error: 'Finish your account first' });
		// Once an admin exists this is an admin action like any other: admin level and sudo.
		requireAdminLevel(event);
		if (needsSudo(event)) return fail(403, { sudo: true });
		if (!rt.config.writable)
			return fail(409, { error: 'Config is read-only here. Save the snippet yourself.' });
		const fd = await event.request.formData();
		const key = clientKeyFor(str(fd, 'name'));
		const url = str(fd, 'url');
		if (!key) return fail(400, { error: 'Give the app a name' });
		try {
			new URL(url);
		} catch {
			return fail(400, { error: 'That address doesn’t look right' });
		}
		const snip = appSnippet(rt, key, url);
		try {
			const w = addItemEdit(rt.config, 'clients', key, {
				url: url.replace(/\/+$/, ''),
				redirect_uris: snip.redirectUris,
				allowed_groups: [adminGroupKey(rt) ?? 'admins']
			});
			checkWrites(rt.config, [w], { actorGroups: event.locals.groups });
			commitWrites([w]);
			await rt.configs.reload([w.rel]);
			await audit(rt, {
				action: 'config.client_added',
				actor: {
					id: event.locals.session?.user.id ?? null,
					name: event.locals.session?.user.name ?? null,
					ip: event.locals.ip,
					via: 'admin-ui'
				},
				client: key,
				details: { file: w.rel }
			});
		} catch (e) {
			if (e instanceof ConfigWriteError)
				return fail(400, { error: e.problems[0]?.message ?? e.message });
			throw e;
		}
		return { ok: true, key };
	}
};
