<!-- The keytag logo (src/lib/logo.ts): the hand-drawn tag, optionally with the wordmark.
     `size` is the height of the tag in px. Below 24px the thicker small drawing is used so the
     outline doesn't break up. The punched hole takes --keytag-logo-hole (default: the page colour). -->
<script lang="ts">
	import { LOCKUP, MARK } from '../logo.ts';

	let {
		size = 28,
		wordmark = true,
		class: klass = ''
	}: { size?: number; wordmark?: boolean; class?: string } = $props();

	const small = $derived(size < 24);
	const d = $derived(small ? MARK : LOCKUP);
	const svg = $derived.by(() => {
		const [, , w, h] = d.viewBox.split(' ').map(Number);
		const width = Math.round((size * w) / h);
		return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${d.viewBox}" width="${width}" height="${size}" aria-hidden="true" focusable="false">${d.body}</svg>`;
	});
</script>

<span
	class="inline-flex items-center text-ink {klass}"
	style:gap="{small ? 0.3 : 0.15}em"
	role="img"
	aria-label="keytag"
>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from src/lib/logo.ts -->
	{@html svg}
	{#if wordmark}
		<span
			class="font-semibold"
			style:font-family="'Lexend Variable', 'Lexend', var(--keytag-font)"
			style:font-size="{Math.round(size * (small ? 0.65 : 0.58))}px"
			style:letter-spacing="-0.035em"
			style:line-height="1"
			aria-hidden="true"
		>
			keytag
		</span>
	{/if}
</span>
