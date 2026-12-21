// The keytag logo: a luggage tag drawn with the same roughjs pen as the UI marks (src/lib/marks.ts),
// highlighter-yellow fill offset from the ink outline. The strokes were generated once from fixed
// seeds and are frozen here, so the logo never changes between builds. Shared by the app
// (KeytagLogo.svelte), the favicon (static/favicon.svg) and the docs site.
//
// Two drawings: LOCKUP is the thin-pen tag for headers (24px tall and up); MARK is the stubbier,
// thicker tag for 32px and below (favicons, compact headers). Outlines use currentColor; the hole
// is filled with .kt-hole so it can match whatever the logo sits on.

export const LOGO_YELLOW = '#ffcc59';

export const LOCKUP = {
	viewBox: '13 -1.5 118 86',
	body: '<g transform="translate(20 10) rotate(-8 51 28)"><g transform="translate(5 5)"><path d="M29.9 1.1 C40.1 0.3, 57.9 -4.6, 92.6 -3.5 C92.8 -1.4, 95.7 7.5, 94.9 2.4 C97.4 20.9, 102.3 25.2, 98.8 50.2 C94.6 49.7, 91.9 60.8, 94.3 56.2 C71.3 55.4, 42.5 61.5, 18.1 60 C14.8 49.7, 5.8 36.3, -1.1 34.6 C-0.5 27.6, -5 31.6, 0.4 24.3 C2.3 12.8, 13.4 8.2, 19.9 3.6" fill="#ffcc59" stroke="none"/></g><path d="M26 -2 C38.3 0.9, 53.8 1.1, 91 0.4 M25.2 1.3 C41.1 0.6, 57.3 0.2, 91.5 0.4 M92 0 C98.8 1.3, 101.1 2.8, 102.6 10.6 M94.1 -0.4 C94.8 1.7, 98.3 1.1, 103.1 6.9 M101.5 7.8 C100.4 18.4, 99.2 28.2, 102.4 50.5 M101.3 9 C100.4 19.3, 100.2 30.8, 99.1 47 M100 48 C97.3 55.9, 99.4 55.8, 90.9 57.2 M100.9 49.3 C97.8 53.5, 98.8 59, 93.8 55.9 M89.9 54.2 C71.6 59.1, 58.4 58.1, 26.7 54.5 M93.2 57.2 C65 57.2, 39.9 56, 23.2 56.4 M22.1 58.4 C21.5 53.1, 12.8 43.5, 4 34.5 M25.1 55.7 C18.5 49.8, 14.3 43, 1.9 31.3 M2 32 C-0.7 26.8, -1.3 26, 2.7 26.5 M2.4 30 C-1.4 28.7, 3 25.7, -0.5 26 M1.4 24.3 C9.5 15.2, 12.5 11.2, 21.4 1 M1.7 23.9 C7.9 16.3, 16 8.9, 22.8 -0.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M18.4 22.1 C19.5 22.2, 20.9 22.8, 21.8 23.7 C22.8 24.6, 23.8 26.4, 24 27.7 C24.2 28.9, 23.5 30.4, 22.7 31.4 C22 32.4, 20.4 33.1, 19.3 33.5 C18.2 33.8, 17.1 34.1, 15.9 33.7 C14.8 33.2, 13 32, 12.4 30.7 C11.8 29.5, 11.7 27.5, 12.1 26.2 C12.5 25, 13.6 24.1, 14.8 23.3 C16 22.6, 18.5 22.1, 19.3 22 C20 21.8, 19.5 22.5, 19.3 22.5" class="kt-hole" stroke="none"/><path d="M18.9 21.9 C20.2 21.9, 21.4 23.3, 22.2 24.3 C23 25.3, 23.8 26.7, 23.9 28 C24 29.3, 23.6 30.9, 22.8 31.9 C22 32.9, 20.3 33.6, 19.1 33.9 C17.9 34.2, 16.6 34.2, 15.5 33.6 C14.3 32.9, 12.8 31.2, 12.3 30 C11.7 28.8, 11.9 27.5, 12.3 26.3 C12.6 25.1, 13.5 23.4, 14.6 22.6 C15.6 21.9, 17.9 22, 18.7 21.9 C19.5 21.7, 19.2 21.6, 19.3 21.8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>'
};

export const MARK = {
	viewBox: '-1 -2.5 71 71',
	body: '<g transform="translate(32 32) rotate(-38) scale(0.6) translate(-40 -28)"><g transform="translate(4 4)"><path d="M27.9 1.1 C33.6 0.8, 46.9 -4.1, 72.6 -3.5 C72.8 -1.4, 75.7 7.5, 74.9 2.4 C77.4 20.9, 82.3 25.2, 78.8 50.2 C74.6 49.7, 71.9 60.8, 74.3 56.2 C57.8 55.1, 35.5 61.2, 16.1 60 C13.6 49.7, 5.3 36.2, -1.1 34.6 C-0.5 27.6, -5 31.6, 0.4 24.3 C1.7 12.7, 12.3 8.2, 17.9 3.6" fill="#ffcc59" stroke="none"/></g><path d="M22.9 -0.8 C32.3 0.4, 43.1 0.5, 71.6 0.2 M72 0 C78.2 1, 81.1 3.7, 79.2 7.4 M79.5 8.3 C81.3 24.9, 80.8 40.1, 80.5 48.1 M80 48 C81.2 52.9, 76.4 56.6, 72.9 55.8 M71 56.8 C60.3 55.7, 47.7 56.4, 21.8 56.9 M23 55.6 C15.3 47.6, 6.3 37.5, 1.7 32.4 M2 32 C0.2 29.8, -0.5 27.7, 1.3 23.1 M2.6 24.7 C9.5 14.1, 17.1 6.5, 23.1 -0.5" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M16.6 20.1 C18.1 20.2, 20 21.1, 21.2 22.3 C22.4 23.6, 23.8 25.8, 23.9 27.5 C24.1 29.2, 23.4 31.3, 22.3 32.6 C21.3 33.9, 19.3 34.9, 17.8 35.4 C16.2 35.9, 14.6 36.1, 13.1 35.5 C11.5 34.8, 9.4 33.2, 8.6 31.5 C7.8 29.9, 7.7 27.3, 8.3 25.7 C8.8 24.1, 10.2 22.6, 11.7 21.7 C13.3 20.7, 16.6 20.2, 17.5 20 C18.5 19.8, 17.8 20.5, 17.7 20.6" class="kt-hole" stroke="none"/><path d="M17.1 19.9 C18.8 20, 20.5 21.6, 21.6 22.9 C22.7 24.3, 23.7 26.2, 23.8 27.9 C23.9 29.5, 23.4 31.7, 22.4 33 C21.4 34.4, 19.2 35.4, 17.6 35.8 C15.9 36.2, 14.1 36.2, 12.6 35.4 C11.1 34.6, 9.2 32.4, 8.5 30.8 C7.8 29.2, 7.9 27.4, 8.4 25.8 C8.9 24.1, 10 21.9, 11.5 21 C12.9 20, 15.9 20.1, 16.9 19.9 C17.9 19.7, 17.5 19.7, 17.6 19.8" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></g>'
};

/** A standalone SVG document, e.g. for a favicon. `hole` fills the punched hole. */
export function logoSvg(
	which: 'lockup' | 'mark',
	opts: { ink?: string; hole?: string; css?: string } = {}
): string {
	const d = which === 'lockup' ? LOCKUP : MARK;
	const css =
		opts.css ?? `svg{color:${opts.ink ?? '#18181b'}}.kt-hole{fill:${opts.hole ?? '#fafafa'}}`;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${d.viewBox}"><style>${css}</style>${d.body}</svg>`;
}
