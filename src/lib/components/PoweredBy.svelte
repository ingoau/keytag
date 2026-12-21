<!-- "Powered by keytag" with the small logo, for the foot of sign-in and onboarding pages.
     Hidden with `branding.powered_by: false`. -->
<script lang="ts">
	let { class: klass = '' }: { class?: string } = $props();
	import KeytagLogo from './KeytagLogo.svelte';
</script>

<a
	href="https://ingoau.github.io/keytag/"
	target="_blank"
	rel="noopener noreferrer"
	class="inline-flex items-center gap-1.5 text-[0.75rem] whitespace-nowrap text-faint transition-colors hover:text-muted {klass}"
>
	Powered by <KeytagLogo size={20} class="!text-ink-2" />
</a>
