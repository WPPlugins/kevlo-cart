/**
 * Email builder model: sections holding blocks, compiled to email-safe HTML
 * (tables and inline styles) that the server's template, merge tags, button
 * and tracking pipeline already understand.
 *
 * The layout itself rides along in the body as a comment,
 *
 *     <!-- kevlo-email-builder:BASE64-JSON -->
 *
 * so the email can be opened in the builder again. The server strips it
 * before sending (KEVLO_Email_Template::BUILDER_MARKER).
 */
import { __ } from '@wordpress/i18n';

import config from '../../config';

const MARKER = /<!--\s*kevlo-email-builder:([A-Za-z0-9+/=]*)\s*-->/;

/** Store colours from Settings → Email design, for sensible defaults. */
export function brand() {
	const d = config.emailDesign || {};
	return {
		brand: d.brand_color || '#116dff',
		button: d.button_color || d.brand_color || '#116dff',
		buttonText: d.button_text_color || '#ffffff',
		text: d.text_color || '#2b2b2b',
		content: d.content_color || '#ffffff',
		soft: d.background_color || '#f4f6f8',
		hero: d.hero_color || d.brand_color || '#116dff',
		heroText: d.hero_text_color || '#0f1f3d',
	};
}

/**
 * Colours of a section that follows the email style (Settings → Email
 * design). The server swaps in the current colours when it sends, so a new
 * style changes every email built this way.
 *
 * @param {string} theme hero.
 * @return {{bg: string, color: string}|null}
 */
export function themeColors( theme ) {
	const b = brand();
	return theme === 'hero' ? { bg: b.hero, color: b.heroText } : null;
}

let counter = 0;
export function uid( prefix = 'b' ) {
	counter += 1;
	return `${ prefix }${ Date.now().toString( 36 ) }${ counter }`;
}

// 'none': edge to edge, for a photo across the whole email.
export const PADDING = { none: 0, sm: 20, md: 32, lg: 52 };

/** Block types offered in the "Add block" menu. */
export const BLOCK_TYPES = [
	{ type: 'heading', icon: 'edit', label: __( 'Heading', 'kevlo' ) },
	{ type: 'text', icon: 'mail', label: __( 'Text', 'kevlo' ) },
	{ type: 'button', icon: 'pointer', label: __( 'Button', 'kevlo' ) },
	{ type: 'image', icon: 'eye', label: __( 'Image', 'kevlo' ) },
	{ type: 'list', icon: 'check', label: __( 'Bullet list', 'kevlo' ) },
	{ type: 'coupon', icon: 'gift', label: __( 'Coupon code', 'kevlo' ) },
	{ type: 'divider', icon: 'split', label: __( 'Divider', 'kevlo' ) },
	{ type: 'spacer', icon: 'box', label: __( 'Spacer', 'kevlo' ) },
	{ type: 'product', icon: 'cart', label: __( 'Products', 'kevlo' ), group: 'store' },
	{ type: 'order_summary', icon: 'cart', label: __( 'Order summary', 'kevlo' ), group: 'order' },
	{ type: 'order_details', icon: 'info', label: __( 'Order details', 'kevlo' ), group: 'order' },
	{ type: 'order_address', icon: 'user', label: __( 'Customer address', 'kevlo' ), group: 'order' },
	{ type: 'order_downloads', icon: 'download', label: __( 'Order downloads', 'kevlo' ), group: 'order' },
	{ type: 'order_note', icon: 'edit', label: __( 'Customer note', 'kevlo' ), group: 'order' },
];

/** Where a products block gets its products (KEVLO_Email_Blocks::SOURCES). */
export const PRODUCT_SOURCES = [
	{ value: 'picked', label: __( 'Ones I choose', 'kevlo' ) },
	{ value: 'bestsellers', label: __( 'Best sellers', 'kevlo' ) },
	{ value: 'newest', label: __( 'Newest', 'kevlo' ) },
	{ value: 'sale', label: __( 'On sale', 'kevlo' ) },
	{ value: 'featured', label: __( 'Featured', 'kevlo' ) },
	{ value: 'toprated', label: __( 'Top rated', 'kevlo' ) },
	{ value: 'related', label: __( 'Goes with their order or cart', 'kevlo' ) },
];

/** Order blocks only fill in when the email is about an order. */
export function blockTypes( hasOrder ) {
	return BLOCK_TYPES.filter( ( t ) => t.group !== 'order' || hasOrder );
}

/** Whether a merge-tag list (from useMergeTags) offers order tags. */
export function hasOrderTags( groups ) {
	return ( groups || [] ).some( ( g ) => ( g.tags || [] ).some( ( t ) => /^\{\{order\./.test( t.tag ) ) );
}

/** Whether a merge-tag list offers cart tags (abandoned-cart emails). */
export function hasCartTags( groups ) {
	return ( groups || [] ).some( ( g ) => ( g.tags || [] ).some( ( t ) => /^\{\{cart\./.test( t.tag ) ) );
}

/** Two-column section layouts: [ left %, right % ]. */
export const COLUMN_LAYOUTS = { '1-1': [ 50, 50 ], '1-2': [ 34, 66 ], '2-1': [ 66, 34 ] };

export function newBlock( type ) {
	const b = brand();
	const defaults = {
		heading: { text: __( 'Your headline here', 'kevlo' ), level: 2 },
		text: { html: `<p>${ __( 'Write something your customers will want to read.', 'kevlo' ) }</p>` },
		button: { label: __( 'Shop now', 'kevlo' ), url: '{{shop.url}}', bg: '', fg: '' },
		image: { src: '', alt: '', link: '', width: 100, rounded: true },
		list: { items: [ __( 'First point', 'kevlo' ), __( 'Second point', 'kevlo' ) ], style: 'checks' },
		coupon: { label: __( 'Use code', 'kevlo' ), code: 'SAVE20', note: __( 'at checkout', 'kevlo' ), color: b.brand },
		divider: { color: '#e5e7eb' },
		spacer: { height: 24 },
		product: { source: 'picked', count: 4, ids: [], button: __( 'Shop now', 'kevlo' ), layout: 'list', price: true, showButton: true },
		order_summary: {},
		order_details: {},
		order_address: { which: 'both' },
		order_downloads: {},
		order_note: {},
	};
	return { id: uid(), type, align: '', ...( defaults[ type ] || {} ) };
}

export function newSection( style = {} ) {
	return {
		id: uid( 's' ),
		style: { bg: '', bgImage: '', color: '', padding: 'md', align: 'left', ...style },
		columns: '',
		blocks: [],
		blocks2: [],
	};
}

/* ------------------------------------------------------------------------
 * Starters
 * --------------------------------------------------------------------- */

export function section( style, blocks, columns = '', blocks2 = [] ) {
	const make = ( list ) => list.map( ( [ type, props ] ) => ( { ...newBlock( type ), ...props } ) );
	return { ...newSection( style ), columns, blocks: make( blocks ), blocks2: make( blocks2 ) };
}

/**
 * Starter layouts. Emails about an order also get the order receipt. The
 * finished designs are in designs.js.
 */
export function starters( hasOrder = false ) {
	const b = brand();
	const receipt = {
		id: 'receipt',
		label: __( 'Order receipt', 'kevlo' ),
		description: __( 'Thank-you message, order details, items and addresses.', 'kevlo' ),
		doc: () => ( {
			sections: [
				section( { theme: 'hero', align: 'center', padding: 'lg' }, [
					[ 'heading', { text: __( 'Thanks for your order!', 'kevlo' ), level: 1 } ],
					[ 'text', { html: `<p>${ __( 'Hi {{order.billing_first_name|there}}, we’ve received your order and we’re getting it ready.', 'kevlo' ) }</p>` } ],
				] ),
				section( { padding: 'md' }, [
					[ 'order_details', {} ],
					[ 'divider', {} ],
					[ 'heading', { text: __( 'What you ordered', 'kevlo' ), level: 3 } ],
					[ 'order_summary', {} ],
					[ 'order_downloads', {} ],
					[ 'order_note', {} ],
					[ 'order_address', { which: 'both' } ],
					[ 'button', { label: __( 'View your order', 'kevlo' ), url: '{{order.view_url}}' } ],
				] ),
				section( { bg: b.soft, align: 'center', padding: 'sm' }, [ [ 'text', { html: `<p>${ __( 'Questions about your order? Just reply to this email.', 'kevlo' ) }</p>` } ] ] ),
			],
		} ),
	};
	return [
		...( hasOrder ? [ receipt ] : [] ),
		{
			id: 'letter',
			label: __( 'Simple letter', 'kevlo' ),
			description: __( 'A clean, personal note with one button.', 'kevlo' ),
			doc: () => ( {
				sections: [
					section( { padding: 'md' }, [
						[ 'text', { html: `<p>${ __( 'Hi {{contact.first_name|there}},', 'kevlo' ) }</p><p>${ __( 'Write your message here.', 'kevlo' ) }</p>` } ],
						[ 'button', { label: __( 'Visit the store', 'kevlo' ) } ],
						[ 'text', { html: `<p>${ __( 'Thanks,', 'kevlo' ) }<br>{{shop.name}}</p>` } ],
					] ),
				],
			} ),
		},
		{
			id: 'blank',
			label: __( 'Blank', 'kevlo' ),
			description: __( 'Start from an empty section.', 'kevlo' ),
			doc: () => ( { sections: [ section( { padding: 'md' }, [ [ 'text', {} ] ] ) ] } ),
		},
	];
}

/**
 * A store email (processing, completed…) laid out like the order receipt,
 * with the email's own wording: { heading, intro, button, button_url }.
 */
export function storeEmailDoc( start = {} ) {
	const b = brand();
	return {
		sections: [
			section( { theme: 'hero', align: 'center', padding: 'lg' }, [
				[ 'heading', { text: start.heading || __( 'Thanks for your order!', 'kevlo' ), level: 1 } ],
				[ 'text', { html: `<p>${ start.intro || '' }</p>` } ],
			] ),
			section( { padding: 'md' }, [
				[ 'order_details', {} ],
				[ 'divider', {} ],
				[ 'heading', { text: __( 'What you ordered', 'kevlo' ), level: 3 } ],
				[ 'order_summary', {} ],
				[ 'order_downloads', {} ],
				[ 'order_note', {} ],
				[ 'order_address', { which: 'both' } ],
				...( start.button ? [ [ 'button', { label: start.button, url: start.button_url || '{{order.view_url}}' } ] ] : [] ),
			] ),
			section( { bg: b.soft, align: 'center', padding: 'sm' }, [ [ 'text', { html: `<p>${ __( 'Questions about your order? Just reply to this email.', 'kevlo' ) }</p>` } ] ] ),
		],
	};
}

/* ------------------------------------------------------------------------
 * Storage
 * --------------------------------------------------------------------- */

export function isBuilderBody( html ) {
	return MARKER.test( html || '' );
}

/** The builder layout stored in a body, or null. */
export function readDoc( html ) {
	const match = MARKER.exec( html || '' );
	if ( ! match ) {
		return null;
	}
	try {
		const json = decodeURIComponent( escape( window.atob( match[ 1 ] ) ) );
		const doc = JSON.parse( json );
		return doc && Array.isArray( doc.sections ) ? doc : null;
	} catch ( e ) {
		return null;
	}
}

/** Wrap classic HTML into a one-section layout. */
export function docFromHtml( html ) {
	return { sections: [ { ...newSection( { padding: 'md' } ), blocks: [ { ...newBlock( 'text' ), html: html || '' } ] } ] };
}

function encode( doc ) {
	return window.btoa( unescape( encodeURIComponent( JSON.stringify( { version: 1, sections: doc.sections } ) ) ) );
}

/* ------------------------------------------------------------------------
 * Compile
 * --------------------------------------------------------------------- */

function esc( value ) {
	return String( value ?? '' )
		.replace( /&/g, '&amp;' )
		.replace( /</g, '&lt;' )
		.replace( />/g, '&gt;' )
		.replace( /"/g, '&quot;' );
}

/** Keep merge tags and http(s)/mailto/tel links; drop anything else. */
function safeUrl( url ) {
	const value = String( url || '' ).trim();
	if ( ! value ) {
		return '';
	}
	if ( /^\{\{[^}]+\}\}/.test( value ) || /^(https?:|mailto:|tel:|#|\/)/i.test( value ) ) {
		return value;
	}
	return /^[\w.-]+\.[a-z]{2,}/i.test( value ) ? `https://${ value }` : '';
}

function color( value, fallback = '' ) {
	return /^#[0-9a-f]{3,8}$/i.test( value || '' ) ? value : fallback;
}

const HEADING_SIZES = { 1: [ 32, 1.2 ], 2: [ 24, 1.3 ], 3: [ 19, 1.35 ] };

function compileBlock( block, ctx ) {
	const align = block.align || ctx.align;
	const textColor = ctx.color ? `color:${ ctx.color };` : '';
	const tc = ctx.theme ? ` data-kevlo-tc="${ ctx.theme }"` : '';

	switch ( block.type ) {
		case 'heading': {
			const level = [ 1, 2, 3 ].includes( Number( block.level ) ) ? Number( block.level ) : 2;
			const [ size, lh ] = HEADING_SIZES[ level ];
			return `<h${ level }${ level === 1 ? ' class="kevlo-hero-title"' : '' }${ tc } style="margin:0 0 14px;font-size:${ size }px;line-height:${ lh };font-weight:700;letter-spacing:-0.3px;text-align:${ align };${ textColor || `color:${ ctx.textDefault };` }">${ esc( block.text ) }</h${ level }>`;
		}

		case 'text':
			return `<div${ tc } style="text-align:${ align };${ textColor }">${ block.html || '' }</div>`;

		case 'button': {
			const url = safeUrl( block.url );
			if ( ! url || ! block.label ) {
				return '';
			}
			const bg = color( block.bg );
			const fg = color( block.fg );
			return `<a class="button" href="${ esc( url ) }" data-align="${ align }"${ bg ? ` data-bg="${ bg }"` : '' }${ fg ? ` data-fg="${ fg }"` : '' }>${ esc( block.label ) }</a>`;
		}

		case 'image': {
			const src = safeUrl( block.src );
			if ( ! src ) {
				return '';
			}
			const pct = [ 100, 75, 50, 33 ].includes( Number( block.width ) ) ? Number( block.width ) : 100;
			// In an edge-to-edge section a full-width photo spans the whole email.
			const bleed = ctx.bleed && pct === 100;
			const max = Math.round( ( bleed ? 600 : 520 ) * ( pct / 100 ) );
			const img = `<img src="${ esc( src ) }" alt="${ esc( block.alt ) }" width="${ max }" style="display:${ bleed ? 'block' : 'inline-block' };width:100%;max-width:${ max }px;height:auto;border:0;${ block.rounded && ! bleed ? 'border-radius:10px;' : '' }">`;
			const link = safeUrl( block.link );
			return `<div style="text-align:${ align };margin:${ bleed ? '0' : '0 0 18px' };line-height:0;">${ link ? `<a href="${ esc( link ) }" style="text-decoration:none;">${ img }</a>` : img }</div>`;
		}

		case 'list': {
			const items = ( block.items || [] ).filter( ( item ) => String( item ).trim() );
			if ( ! items.length ) {
				return '';
			}
			if ( block.style === 'checks' ) {
				const rows = items
					.map( ( item ) => `<tr><td valign="top" style="padding:1px 10px 8px 0;font-weight:700;color:${ ctx.color || ctx.brand };">&#10003;</td><td style="padding:0 0 8px;text-align:left;${ textColor }">${ esc( item ) }</td></tr>` )
					.join( '' );
				return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"${ align === 'center' ? ' align="center"' : '' } style="margin:0 ${ align === 'center' ? 'auto' : '0' } 16px;border-collapse:collapse;">${ rows }</table>`;
			}
			const tag = block.style === 'numbers' ? 'ol' : 'ul';
			return `<${ tag } style="margin:0 0 16px;padding-left:22px;text-align:left;${ textColor }">${ items.map( ( item ) => `<li style="margin:0 0 6px;">${ esc( item ) }</li>` ).join( '' ) }</${ tag }>`;
		}

		case 'coupon': {
			const accent = color( block.color, ctx.brand );
			return (
				`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px;border-collapse:separate;"><tr>` +
				`<td align="center" style="border:2px dashed ${ accent };border-radius:14px;padding:20px 16px;text-align:center;">` +
				( block.label ? `<p style="margin:0 0 6px;font-size:12px;letter-spacing:1.5px;font-weight:600;color:#868e96;">${ esc( String( block.label ).toUpperCase() ) }</p>` : '' ) +
				`<p style="margin:0;font-size:30px;line-height:1.2;font-weight:800;letter-spacing:3px;color:${ accent };font-family:'SFMono-Regular',Menlo,Consolas,monospace;">${ esc( block.code ) }</p>` +
				( block.note ? `<p style="margin:8px 0 0;font-size:13px;color:#868e96;">${ esc( block.note ) }</p>` : '' ) +
				`</td></tr></table>`
			);
		}

		case 'divider':
			return `<hr style="border:0;border-top:1px solid ${ color( block.color, '#e5e7eb' ) };margin:22px 0;height:0;">`;

		case 'spacer': {
			const height = Math.max( 4, Math.min( 120, parseInt( block.height, 10 ) || 24 ) );
			return `<div style="height:${ height }px;line-height:${ height }px;font-size:1px;">&nbsp;</div>`;
		}

		// Store blocks become tags the server fills in for each email.
		case 'product': {
			const source = PRODUCT_SOURCES.some( ( s ) => s.value === block.source ) && block.source !== 'picked' ? block.source : '';
			const ids = ( block.ids || [] ).map( Number ).filter( ( id ) => id > 0 );
			if ( ! source && ! ids.length ) {
				return '';
			}
			const count = Math.max( 1, Math.min( 12, parseInt( block.count, 10 ) || 4 ) );
			const what = source ? `${ source }:${ count }` : ids.join( ',' );
			const options = [ block.layout === 'grid' && 'grid', ! block.price && 'noprice', ! block.showButton && 'nobutton' ].filter( Boolean );
			const label = String( block.button || '' ).replace( /[{}|<>]/g, '' ).trim();
			return `<div style="${ textColor }">{{products:${ what }|${ label }${ options.length ? `|${ options.join( ',' ) }` : '' }}}</div>`;
		}

		case 'order_summary':
			return `<div style="${ textColor }">{{order.summary}}</div>`;

		case 'order_details':
			return `<div style="${ textColor }">{{order.details}}</div>`;

		case 'order_address': {
			const tag = { billing: 'order.billing_address', shipping: 'order.shipping_address' }[ block.which ] || 'order.addresses';
			return `<div style="${ textColor }">{{${ tag }}}</div>`;
		}

		case 'order_downloads':
			return `<div style="${ textColor }">{{order.downloads}}</div>`;

		case 'order_note':
			return `<div style="${ textColor }">{{order.customer_note}}</div>`;
	}
	return '';
}

function compileSection( sec, b ) {
	const s = sec.style || {};
	const theme = themeColors( s.theme );
	const bg = theme ? theme.bg : color( s.bg );
	const image = safeUrl( s.bgImage );
	const pad = PADDING[ s.padding ] ?? PADDING.md;
	const align = [ 'left', 'center', 'right' ].includes( s.align ) ? s.align : 'left';
	const bleed = s.padding === 'none';
	const ctx = { align, color: theme ? theme.color : color( s.color ), brand: b.brand, textDefault: b.text, bleed, theme: theme ? s.theme : '' };
	const blocksHtml = ( list ) => ( list || [] ).map( ( block ) => compileBlock( block, ctx ) ).join( '' );
	const widths = COLUMN_LAYOUTS[ sec.columns ];
	const inner = widths
		? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>` +
		  `<td class="kevlo-col" width="${ widths[ 0 ] }%" valign="top" style="padding-right:12px;text-align:${ align };">${ blocksHtml( sec.blocks ) }</td>` +
		  `<td class="kevlo-col" width="${ widths[ 1 ] }%" valign="top" style="padding-left:12px;text-align:${ align };">${ blocksHtml( sec.blocks2 ) }</td>` +
		  `</tr></table>`
		: blocksHtml( sec.blocks );

	const styles = [
		bleed ? 'padding:0' : `padding:${ pad }px 40px ${ Math.max( 8, pad - 14 ) }px`,
		`text-align:${ align }`,
		bg && `background-color:${ bg }`,
		image && `background-image:url('${ esc( image ) }');background-size:cover;background-position:center`,
		ctx.color && `color:${ ctx.color }`,
	].filter( Boolean );

	return (
		`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>` +
		`<td${ bleed ? '' : ' class="kevlo-section-pad"' }${ theme ? ` data-kevlo-theme="${ s.theme }"` : '' } align="${ align }"${ bg ? ` bgcolor="${ bg }"` : '' } style="${ styles.join( ';' ) };">${ inner }</td>` +
		`</tr></table>`
	);
}

/** Email-ready body HTML for a layout, with the layout stored alongside. */
export function compile( doc ) {
	const b = brand();
	const sections = ( doc.sections || [] ).map( ( sec ) => compileSection( sec, b ) ).join( '\n' );
	return `<!-- kevlo-email-builder:${ encode( doc ) } -->\n${ sections }`;
}
