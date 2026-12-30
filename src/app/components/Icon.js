/**
 * Inline SVG icon set (24px grid, stroke-based) so the app has no icon-font
 * dependency and icons inherit currentColor.
 */
const paths = {
	invoice: 'M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 14h7M9 17h4',
	grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
	list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
	print: 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z',
	truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
	minus: 'M5 12h14',
	expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
	shrink: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
	plus: 'M12 5v14M5 12h14',
	close: 'M6 6l12 12M18 6L6 18',
	check: 'M5 12.5l4.5 4.5L19 7',
	chevronDown: 'M6 9l6 6 6-6',
	chevronUp: 'M6 15l6-6 6 6',
	chevronRight: 'M9 6l6 6-6 6',
	chevronLeft: 'M15 6l-6 6 6 6',
	search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
	more: 'M5 12h.01M12 12h.01M19 12h.01',
	edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
	trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
	copy: 'M8 8h11v11H8zM5 16V5h11',
	mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
	sms: 'M4 5h16v11H8l-4 4V5z',
	whatsapp: 'M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zM9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2L9 8.5z',
	facebook: 'M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v7h4v-7h3l1-4h-4V8z',
	chat: 'M4 4h16v12H7l-3 3V4zM8 9h8M8 12h5',
	users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6',
	user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-1a7 7 0 0 1 14 0v1',
	filter: 'M3 5h18l-7 8v6l-4 2v-8L3 5z',
	zap: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
	clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
	split: 'M6 3v6a6 6 0 0 0 6 6h0a6 6 0 0 1 6 6M18 3v6a6 6 0 0 1-6 6',
	tag: 'M3 12V3h9l9 9-9 9-9-9zM8 8h.01',
	cart: 'M3 4h2l2.5 11h11L21 7H6M9 20h.01M18 20h.01',
	link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
	alignLeft: 'M4 6h16M4 10h10M4 14h16M4 18h10',
	alignCenter: 'M4 6h16M7 10h10M4 14h16M7 18h10',
	alignRight: 'M4 6h16M10 10h10M4 14h16M10 18h10',
	listNumbered: 'M10 6h10M10 12h10M10 18h10M4 5l1.5-1V9M3.5 13.5a1.5 1.5 0 1 1 2.5 1.2L3.5 17H6',
	clearFormat: 'M6 5h12M12 5l-3 14M4 20l16-16',
	bag: 'M5 8h14l-1 13H6L5 8zM9 8V6a3 3 0 0 1 6 0v2',
	dollar: 'M12 3v18M16 7H10a2.5 2.5 0 0 0 0 5h4a2.5 2.5 0 0 1 0 5H7',
	chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
	trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
	target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
	flag: 'M5 21V4h11l-1 4 4 4H5',
	gift: 'M4 11h16v10H4zM2 7h20v4H2zM12 7v14M12 7S10 3 8 4s0 3 4 3c4 0 6-2 4-3s-4 3-4 3',
	star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3z',
	calendar: 'M4 5h16v16H4zM4 9h16M8 3v4M16 3v4',
	play: 'M7 4l13 8-13 8V4z',
	pause: 'M7 4h3v16H7zM14 4h3v16h-3z',
	webhook: 'M10 14a4 4 0 1 1 2-7.5M14 10a4 4 0 1 1-2 7.5M8 17h8',
	settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21h-4v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-2.8-2.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3v-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 2.8-2.8.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3h4v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 2.8 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21v4h-.1a1.7 1.7 0 0 0-1.5 1z',
	info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7h.01',
	alert: 'M12 3l10 18H2L12 3zM12 10v5M12 18h.01',
	download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
	upload: 'M12 21V9M7 14l5-5 5 5M4 3h16',
	external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
	eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
	pointer: 'M5 3l14 8-6 2-2 6L5 3z',
	logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11',
	refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
	grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
	sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z',
	shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z',
	box: 'M3 7l9-4 9 4v10l-9 4-9-4V7zM3 7l9 4 9-4M12 11v10',
	repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
	exit: 'M10 3H4v18h6M15 8l4 4-4 4M19 12H9',
	bell: 'M6 9a6 6 0 1 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9zM10 20a2 2 0 0 0 4 0',
	form: 'M4 3h16v18H4zM8 8h8M8 12h8M8 16h5',
	lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
	list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
};

export function Icon( { name, size = 18, strokeWidth = 1.8, className = '', title } ) {
	const d = paths[ name ];

	if ( ! d ) {
		return null;
	}

	return (
		<svg
			className={ `kevlo-icon kevlo-icon--${ name } ${ className }` }
			width={ size }
			height={ size }
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={ 'more' === name ? Math.max( strokeWidth, 3.4 ) : strokeWidth }
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden={ title ? undefined : 'true' }
			role={ title ? 'img' : undefined }
		>
			{ title && <title>{ title }</title> }
			<path d={ d } />
		</svg>
	);
}

/** Icon name for a channel id. */
export function channelIcon( channel ) {
	return { email: 'mail', sms: 'sms', whatsapp: 'whatsapp', facebook: 'facebook', chat: 'chat' }[ channel ] || 'chat';
}
