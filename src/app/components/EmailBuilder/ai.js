/**
 * "Write with AI" importer: turns the JSON an AI chat sends back (the
 * simple format described in the prompt from GET /email/ai-prompt) into a
 * builder layout.
 *
 * Everything is checked: unknown blocks are skipped, text is escaped, links
 * must be merge tags or web addresses, and sizes are capped. The result is
 * only ever a draft in the editor.
 */
import { __, sprintf } from '@wordpress/i18n';

import { brand, newBlock, newSection, readDoc } from './blocks';

const MAX_SECTIONS = 12;
const MAX_BLOCKS = 30;
const MAX_TEXT = 6000;

/** Pull the JSON object out of an AI reply (code fences, chatter around it). */
export function extractJson( reply ) {
	const text = String( reply || '' ).trim();
	if ( ! text ) {
		throw new Error( __( 'Paste the AI’s reply first.', 'kevlo' ) );
	}

	const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec( text );
	const body = fenced ? fenced[ 1 ] : text;
	const start = body.indexOf( '{' );
	const end = body.lastIndexOf( '}' );

	if ( start < 0 || end <= start ) {
		throw new Error( __( 'We couldn’t find the email in that reply. Ask the AI to “reply with the JSON code block only”, then paste again.', 'kevlo' ) );
	}

	const raw = body.slice( start, end + 1 );

	try {
		return JSON.parse( raw );
	} catch ( first ) {
		// Only when it doesn't parse as-is: smart quotes some chat apps swap
		// in, and trailing commas, a common slip.
		const noTrailing = raw.replace( /,\s*([}\]])/g, '$1' );
		for ( const attempt of [ noTrailing, noTrailing.replace( /[“”]/g, '"' ) ] ) {
			try {
				return JSON.parse( attempt );
			} catch ( again ) {
				// Try the next repair; report the original problem below.
			}
		}
		const error = first;
		throw new Error(
			sprintf(
				/* translators: %s: JSON parser message. */
				__( 'The reply isn’t valid JSON (%s). Ask the AI to “fix the JSON and send it again”.', 'kevlo' ),
				error.message
			)
		);
	}
}

function str( value, max = 500 ) {
	return typeof value === 'string' || typeof value === 'number' ? String( value ).trim().slice( 0, max ) : '';
}

function esc( value ) {
	return String( value ).replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' ).replace( /"/g, '&quot;' );
}

/** Merge tags and web addresses only. */
export function cleanUrl( value ) {
	const url = str( value, 1000 );
	if ( /^\{\{[a-z0-9_.:|, -]+\}\}$/i.test( url ) || /^https?:\/\/[^\s"'<>]+$/i.test( url ) || /^mailto:[^\s"'<>]+$/i.test( url ) ) {
		return url;
	}
	return '';
}

/**
 * The AI's light formatting (paragraphs, **bold**, *italic*, [text](url))
 * as safe HTML. Everything else is escaped.
 */
export function textToHtml( value ) {
	const text = str( value, MAX_TEXT ).replace( /\r\n?/g, '\n' );
	if ( ! text ) {
		return '';
	}

	const inline = ( part ) =>
		esc( part )
			.replace( /\[([^\]]+)\]\(([^)\s]+)\)/g, ( match, label, href ) => {
				const url = cleanUrl( href.replace( /&amp;/g, '&' ) );
				return url ? `<a href="${ esc( url ) }">${ label }</a>` : label;
			} )
			.replace( /\*\*([^*]+)\*\*/g, '<strong>$1</strong>' )
			.replace( /(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>' )
			.replace( /\n/g, '<br>' );

	return text
		.split( /\n\s*\n/ )
		.map( ( para ) => para.trim() )
		.filter( Boolean )
		.map( ( para ) => `<p>${ inline( para ) }</p>` )
		.join( '' );
}

const SIZES = { large: 1, medium: 2, small: 3 };

/**
 * A picture address the AI gave, kept only when it is on this site (the
 * Media Library, e.g. added with the AI connector's add_image), so emails
 * never point at a temporary address somewhere else. Otherwise '' and the
 * owner picks the picture.
 */
function ownImage( src ) {
	try {
		const url = new URL( String( src || '' ), window.location.href );
		return /^https?:$/.test( url.protocol ) && url.host === window.location.host && /\.(jpe?g|png|webp|gif)$/i.test( url.pathname ) ? url.href : '';
	} catch ( e ) {
		return '';
	}
}

function block( raw, warnings ) {
	if ( ! raw || typeof raw !== 'object' ) {
		return null;
	}
	const type = str( raw.type, 40 ).toLowerCase();
	const make = ( kind, props ) => ( { ...newBlock( kind ), ...props } );

	switch ( type ) {
		case 'heading': {
			const text = str( raw.text );
			return text ? make( 'heading', { text, level: SIZES[ raw.size ] || ( Number( raw.level ) >= 1 && Number( raw.level ) <= 3 ? Number( raw.level ) : 2 ) } ) : null;
		}

		case 'text':
		case 'paragraph': {
			const html = textToHtml( raw.text ?? raw.html );
			return html ? make( 'text', { html } ) : null;
		}

		case 'button': {
			const label = str( raw.text ?? raw.label, 80 );
			const url = cleanUrl( raw.url ) || '{{shop.url}}';
			if ( raw.url && ! cleanUrl( raw.url ) ) {
				warnings.push( sprintf( /* translators: %s: button text. */ __( 'The “%s” button had an unusable link, so it points to your shop. Check it.', 'kevlo' ), label ) );
			}
			return label ? make( 'button', { label, url } ) : null;
		}

		case 'products':
		case 'product': {
			const ids = ( Array.isArray( raw.ids ) ? raw.ids : [ raw.id ] )
				.map( ( id ) => parseInt( id, 10 ) )
				.filter( ( id ) => id > 0 )
				.slice( 0, 12 );
			if ( ! ids.length ) {
				return null;
			}
			return make( 'product', { ids, layout: raw.layout === 'grid' ? 'grid' : 'list', button: str( raw.button, 40 ) || __( 'Shop now', 'kevlo' ) } );
		}

		case 'image': {
			const hint = str( raw.description ?? raw.alt, 300 ) || __( 'An image', 'kevlo' );
			return make( 'image', { src: ownImage( raw.src ), alt: str( raw.alt, 200 ) || hint, hint } );
		}

		case 'list': {
			const items = ( Array.isArray( raw.items ) ? raw.items : [] ).map( ( item ) => str( item, 300 ) ).filter( Boolean ).slice( 0, 12 );
			return items.length ? make( 'list', { items, style: [ 'checks', 'bullets', 'numbers' ].includes( raw.style ) ? raw.style : 'checks' } ) : null;
		}

		case 'coupon': {
			const code = str( raw.code, 40 );
			return code ? make( 'coupon', { code, label: str( raw.label, 60 ) || __( 'Use code', 'kevlo' ), note: str( raw.note, 120 ) } ) : null;
		}

		case 'divider':
			return make( 'divider', {} );

		case 'spacer':
			return make( 'spacer', {} );

		case 'order_summary':
		case 'order_details':
		case 'order_downloads':
		case 'order_note':
			return make( type, {} );

		case 'order_address':
			return make( 'order_address', { which: [ 'billing', 'shipping' ].includes( raw.which ) ? raw.which : 'both' } );
	}

	if ( type ) {
		warnings.push( sprintf( /* translators: %s: block type. */ __( 'Skipped a “%s” block — that kind isn’t supported.', 'kevlo' ), type ) );
	}
	return null;
}

function sectionStyle( raw ) {
	const b = brand();
	const align = [ 'left', 'center', 'right' ].includes( raw.align ) ? raw.align : '';
	const styles = {
		hero: { theme: 'hero', align: 'center', padding: 'lg' },
		dark: { bg: '#111827', color: '#ffffff', align: 'center', padding: 'lg' },
		soft: { bg: b.soft, align: 'center', padding: 'sm' },
		plain: { padding: 'md' },
	};
	const base = styles[ raw.style ] || styles.plain;
	return { ...base, ...( align ? { align } : {} ) };
}

/**
 * Convert an AI reply to { subject, preheader, doc, warnings }.
 *
 * @param {string} reply Pasted text.
 * @return {Object}
 * @throws {Error} With a message for the user when nothing usable is found.
 */
export function importAiEmail( reply ) {
	const data = extractJson( reply );
	const warnings = [];
	const rawSections = Array.isArray( data.sections ) ? data.sections : Array.isArray( data.blocks ) ? [ { style: 'plain', blocks: data.blocks } ] : [];

	if ( rawSections.length > MAX_SECTIONS ) {
		warnings.push( sprintf( /* translators: %d: number of sections. */ __( 'Only the first %d sections were imported.', 'kevlo' ), MAX_SECTIONS ) );
	}

	const sections = rawSections
		.slice( 0, MAX_SECTIONS )
		.filter( ( raw ) => raw && typeof raw === 'object' )
		.map( ( raw ) => {
			const loud = raw.style === 'hero' || raw.style === 'dark';
			const blocks = ( Array.isArray( raw.blocks ) ? raw.blocks : [] )
				.slice( 0, MAX_BLOCKS )
				.map( ( item ) => block( item, warnings ) )
				.filter( Boolean )
				// On a coloured section a brand-coloured button would vanish.
				.map( ( b ) => ( loud && b.type === 'button' ? { ...b, bg: '#ffffff', fg: raw.style === 'dark' ? '#111827' : brand().brand } : b ) );
			return { ...newSection( sectionStyle( raw ) ), blocks };
		} )
		.filter( ( sec ) => sec.blocks.length );

	if ( ! sections.length ) {
		throw new Error( __( 'The reply didn’t contain any email content we could use. Ask the AI to follow the JSON format in the prompt.', 'kevlo' ) );
	}

	const subject = str( data.subject, 200 );
	const preheader = str( data.preview_text ?? data.preheader, 250 );
	const placeholders = sections.flatMap( ( sec ) => sec.blocks ).filter( ( b ) => b.type === 'image' );
	const brackets = unfilledBrackets( JSON.stringify( data ) );

	return { subject, preheader, doc: { sections }, warnings, images: placeholders.length, brackets };
}

/** Image blocks still waiting for a picture: their descriptions. */
export function missingImages( doc ) {
	return ( doc?.sections || [] )
		.flatMap( ( sec ) => [ ...( sec.blocks || [] ), ...( sec.columns ? sec.blocks2 || [] : [] ) ] )
		.filter( ( b ) => b.type === 'image' && ! b.src && b.hint )
		.map( ( b ) => b.hint );
}

/* ------------------------------------------------------------------
 * Drafts from the AI connector
 * --------------------------------------------------------------- */

const AI_DRAFT_RE = /^\s*<!--\s*kevlo-ai-draft:([A-Za-z0-9+/=]+)\s*-->\s*$/;

/**
 * An email an AI wrote through the AI connector (Kevlo Marketing Pro) waits
 * in the body as its JSON reply until the builder imports it.
 *
 * @param {string} body Body.
 * @return {string|null} The reply, or null.
 */
export function aiDraftReply( body ) {
	const match = AI_DRAFT_RE.exec( String( body || '' ) );
	if ( ! match ) {
		return null;
	}
	try {
		return decodeURIComponent( escape( window.atob( match[ 1 ] ) ) );
	} catch ( e ) {
		return null;
	}
}

/* ------------------------------------------------------------------
 * Custom HTML emails
 * --------------------------------------------------------------- */

export const CUSTOM_MARKER = '<!-- kevlo-email-html -->';
const CUSTOM_RE = /^\s*<!--\s*kevlo-email-html\s*-->\s*/;
const NEEDED_TAG = /<[a-z][^>]*\bIMAGE_NEEDED\b[^>]*>/gi;

/** Whether a body is custom HTML (sent as written). */
export function isCustomBody( body ) {
	return CUSTOM_RE.test( String( body || '' ) );
}

/** The code of a custom body, without the marker. */
export function customCode( body ) {
	return String( body || '' ).replace( CUSTOM_RE, '' );
}

/** A body from custom code. */
export function customBody( code ) {
	return `${ CUSTOM_MARKER }\n${ String( code || '' ).replace( CUSTOM_RE, '' ) }`;
}

/** Things no inbox runs anyway: scripts, frames, forms, event handlers. */
function stripActive( html ) {
	return html
		.replace( /<(script|iframe|object|embed|form)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '' )
		.replace( /<(script|iframe|object|embed|form|input|button|textarea|select|base)\b[^>]*\/?>/gi, '' )
		.replace( /\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '' );
}

/** Descriptions of the IMAGE_NEEDED pictures in custom code, in order. */
export function neededImages( body ) {
	return ( customCode( body ).match( NEEDED_TAG ) || [] ).map( ( tag ) => {
		const alt = /\balt=(["'])([\s\S]*?)\1/i.exec( tag );
		return alt && alt[ 2 ].trim() ? alt[ 2 ].trim() : __( 'a background image', 'kevlo' );
	} );
}

/** Put a chosen image into the nth IMAGE_NEEDED tag. */
export function fillNeededImage( body, index, url ) {
	let n = -1;
	return customBody( customCode( body ).replace( NEEDED_TAG, ( tag ) => ( ++n === index ? tag.replace( /\bIMAGE_NEEDED\b/g, url ) : tag ) ) );
}

/** Drop the pictures nobody chose: <img> tags go, background images are cleared. */
export function removeNeededImages( body ) {
	const code = customCode( body ).replace( NEEDED_TAG, ( tag ) => {
		if ( /^<img\b/i.test( tag ) ) {
			return '';
		}
		return tag
			.replace( /\sbackground=(["'])[^"']*IMAGE_NEEDED[^"']*\1/gi, '' )
			.replace( /background-image\s*:\s*url\(\s*(?:&quot;|["'])?[^)]*IMAGE_NEEDED[^)]*\)\s*;?/gi, '' )
			.replace( /\bIMAGE_NEEDED\b/g, '' );
	} );
	return customBody( code );
}

/** What the store should know about a custom marketing email's footer. */
export function customFooterNotes( body ) {
	const code = customCode( body );
	return {
		unsubscribe: /\{\{\s*links\.unsubscribe_url\s*\}\}/.test( code ),
		address: /\{\{\s*shop\.address\s*\}\}/.test( code ),
	};
}

/**
 * Convert an AI reply in the HTML format (Subject:, Preview text:, then a
 * ```html block) to { subject, preheader, body, warnings, images, brackets }.
 *
 * @param {string}  reply     Pasted text.
 * @param {boolean} marketing Marketing email (needs an unsubscribe link).
 * @return {Object}
 * @throws {Error} With a message for the user when no HTML is found.
 */
export function importAiHtml( reply, marketing = true ) {
	const text = String( reply || '' ).trim();
	if ( ! text ) {
		throw new Error( __( 'Paste the AI’s reply first.', 'kevlo' ) );
	}

	const fenced = /```(?:html)?\s*([\s\S]*?)```/i.exec( text );
	let html = fenced ? fenced[ 1 ] : '';
	if ( ! /<(table|body|html|div)\b/i.test( html ) ) {
		const start = text.search( /<!DOCTYPE|<html\b|<table\b|<body\b/i );
		const end = text.lastIndexOf( '>' );
		html = start >= 0 && end > start ? text.slice( start, end + 1 ) : '';
	}
	html = stripActive( html.trim() );

	if ( ! /<(table|body|html|div)\b/i.test( html ) ) {
		throw new Error( __( 'We couldn’t find the email’s HTML in that reply. Ask the AI to “send the complete HTML in one ```html code block”, then paste again.', 'kevlo' ) );
	}

	const head = fenced ? text.slice( 0, fenced.index ) : text.slice( 0, Math.max( 0, text.search( /</ ) ) );
	const line = ( re ) => ( re.exec( head ) || [] )[ 1 ]?.replace( /\*+/g, '' ).trim() || '';
	const subject = line( /^\W*subject(?: line)?\W*:\s*(.+)$/im ).slice( 0, 200 );
	const preheader = line( /^\W*preview(?: text)?\W*:\s*(.+)$/im ).slice( 0, 250 );

	const warnings = [];
	if ( marketing && ! /\{\{\s*links\.unsubscribe_url\s*\}\}/.test( html ) ) {
		warnings.push( __( 'The code has no {{links.unsubscribe_url}} link, so a small unsubscribe footer will be added at the bottom.', 'kevlo' ) );
	}
	if ( new Blob( [ html ] ).size > 95000 ) {
		warnings.push( __( 'The code is over 95 KB. Gmail cuts off emails this long behind a “View entire message” link; ask the AI to make it lighter.', 'kevlo' ) );
	}

	const body = customBody( html );
	return { subject, preheader, body, warnings, images: neededImages( body ).length, brackets: unfilledBrackets( `${ subject } ${ preheader } ${ html }` ) };
}

/** The same layout without image blocks that never got a picture. */
export function dropEmptyImages( doc ) {
	const keep = ( b ) => ! ( b.type === 'image' && ! b.src );
	return {
		...doc,
		sections: ( doc?.sections || [] )
			.map( ( sec ) => ( { ...sec, blocks: ( sec.blocks || [] ).filter( keep ), ...( sec.blocks2 ? { blocks2: sec.blocks2.filter( keep ) } : {} ) } ) )
			.filter( ( sec ) => sec.blocks.length || sec.blocks2?.length || sec.style?.bgImage ),
	};
}

/**
 * What still has to be done before an email can go out: images to choose
 * and [PLACEHOLDERS] to replace. Empty when it's ready.
 *
 * @param {Object} content { subject, preheader, body }
 * @return {{ images: string[], blanks: string[] }}
 */
export function unfinished( { subject = '', preheader = '', body = '' } = {} ) {
	return {
		images: isCustomBody( body ) ? neededImages( body ) : missingImages( readDoc( body ) ),
		blanks: unfilledBrackets( `${ subject } ${ preheader } ${ body }` ),
	};
}

/** [PLACEHOLDERS] like [END DATE] still waiting to be filled in. */
export function unfilledBrackets( text ) {
	const found = String( text || '' ).replace( /<!--[\s\S]*?-->/g, '' ).match( /\[[A-Z][A-Z0-9 _/-]{2,}\]/g ) || [];
	return found.filter( ( v, i, all ) => all.indexOf( v ) === i );
}
