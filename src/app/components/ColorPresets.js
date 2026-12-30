/**
 * One-click colours for the cart and checkout: a row of ready-made colour
 * schemes, and "Match my site", which opens the store's shop page out of
 * sight, finds its buttons and links, and suggests their colours (and font).
 *
 *   <ColorPresets accent={ settings.accent } onPick={ ( scheme ) => … } />
 *
 * onPick gets { accent, accent_text, link, id?, font? } (id: the scheme
 * clicked, none for "Match my site"): each plugin decides
 * which of its own colours those fill. Nothing is saved until the screen's
 * own Save, so a pick can be undone with Discard.
 */
import { useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { Button } from './Button';
import { Icon } from './Icon';

export const SCHEMES = [
	{ id: 'black', name: __( 'Classic black', 'kevlo' ), accent: '#111827' },
	{ id: 'blue', name: __( 'Ocean blue', 'kevlo' ), accent: '#2563eb' },
	{ id: 'teal', name: __( 'Teal', 'kevlo' ), accent: '#0f766e' },
	{ id: 'green', name: __( 'Forest green', 'kevlo' ), accent: '#15803d' },
	{ id: 'red', name: __( 'Berry red', 'kevlo' ), accent: '#be123c' },
	{ id: 'orange', name: __( 'Terracotta', 'kevlo' ), accent: '#c2410c' },
	{ id: 'pink', name: __( 'Rose', 'kevlo' ), accent: '#db2777' },
	{ id: 'violet', name: __( 'Violet', 'kevlo' ), accent: '#7c3aed' },
];

/** #rrggbb from "rgb(…)" / "rgba(…)" (null when transparent or unreadable). */
export function toHex( css ) {
	const m = String( css || '' ).match( /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/ );
	if ( ! m || ( m[ 4 ] !== undefined && Number( m[ 4 ] ) < 0.5 ) ) {
		return null;
	}
	return '#' + [ m[ 1 ], m[ 2 ], m[ 3 ] ].map( ( n ) => Number( n ).toString( 16 ).padStart( 2, '0' ) ).join( '' );
}

function luminance( hex ) {
	const n = parseInt( String( hex ).slice( 1 ), 16 );
	const [ r, g, b ] = [ ( n >> 16 ) & 255, ( n >> 8 ) & 255, n & 255 ].map( ( c ) => {
		const v = c / 255;
		return v <= 0.03928 ? v / 12.92 : Math.pow( ( v + 0.055 ) / 1.055, 2.4 );
	} );
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrast( a, b ) {
	const [ hi, lo ] = [ luminance( a ), luminance( b ) ].sort( ( x, y ) => y - x );
	return ( hi + 0.05 ) / ( lo + 0.05 );
}

/** White or near-black, whichever reads better on a colour. */
export function textOn( hex ) {
	return contrast( hex, '#ffffff' ) >= contrast( hex, '#111827' ) ? '#ffffff' : '#111827';
}

/** A full scheme from a button colour (and the link colour, if readable). */
export function scheme( accent, link = '' ) {
	const text = textOn( accent );
	let linkColor = link && contrast( link, '#ffffff' ) >= 4.5 ? link : '';
	if ( ! linkColor ) {
		linkColor = contrast( accent, '#ffffff' ) >= 4.5 ? accent : '#1d4ed8';
	}
	return { accent, accent_text: text, link: linkColor };
}

const GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[a-z-]+|-apple-system|blinkmacsystemfont|segoe ui|roboto|helvetica|arial|inherit)$/i;

/**
 * Open the shop page in a hidden frame (same site, so its styles can be
 * read) and find a real button: add to cart first, then theme buttons.
 *
 * @return {Promise<Object|null>} accent, link, font — or null.
 */
function readSite() {
	const home = window.location.href.split( '/wp-admin' )[ 0 ];
	return new Promise( ( resolve ) => {
		const frame = document.createElement( 'iframe' );
		frame.setAttribute( 'aria-hidden', 'true' );
		frame.tabIndex = -1;
		frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:1280px;height:900px;border:0;visibility:hidden;';
		let done = false;
		const finish = ( result ) => {
			if ( done ) {
				return;
			}
			done = true;
			frame.remove();
			resolve( result );
		};
		const timeout = setTimeout( () => finish( null ), 20000 );
		frame.onload = () => {
			// Give scripts that style buttons a moment.
			setTimeout( () => {
				clearTimeout( timeout );
				try {
					const doc = frame.contentDocument;
					const win = frame.contentWindow;
					const pageBg = toHex( win.getComputedStyle( doc.body ).backgroundColor ) || '#ffffff';
					const ours = ( el ) => el.closest( '[class*="kevlo"], #wpadminbar' );
					const selectors = [
						'.single_add_to_cart_button',
						'.add_to_cart_button',
						'.wc-block-components-product-button__button',
						'.wp-block-button__link',
						'.wp-element-button',
						'.button',
						'button[type="submit"]',
					];
					let accent = null;
					for ( const selector of selectors ) {
						for ( const el of doc.querySelectorAll( selector ) ) {
							if ( ours( el ) || ! el.offsetWidth ) {
								continue;
							}
							const bg = toHex( win.getComputedStyle( el ).backgroundColor );
							// A real colour, not the page showing through.
							if ( bg && contrast( bg, pageBg ) > 1.4 ) {
								accent = bg;
								break;
							}
						}
						if ( accent ) {
							break;
						}
					}
					let link = null;
					for ( const el of doc.querySelectorAll( 'main a, .site-main a, .entry-content a, .woocommerce-loop-product__title, footer a' ) ) {
						const color = toHex( win.getComputedStyle( el ).color );
						if ( ! ours( el ) && color && contrast( color, pageBg ) >= 3 ) {
							link = color;
							break;
						}
					}
					const family = win.getComputedStyle( doc.body ).fontFamily.split( ',' ).map( ( f ) => f.trim().replace( /^["']|["']$/g, '' ) ).find( ( f ) => f && ! GENERIC.test( f ) );
					finish( accent ? { accent, link, font: family || '' } : null );
				} catch ( e ) {
					finish( null );
				}
			}, 1200 );
		};
		frame.src = `${ home }/?post_type=product`;
		document.body.appendChild( frame );
	} );
}

export function ColorPresets( { accent, onPick, matchFont = false, foundText = '' } ) {
	const [ state, setState ] = useState( '' ); // '' | looking | found | missing
	const [ found, setFound ] = useState( null );
	const busy = useRef( false );
	const current = String( accent || '' ).toLowerCase();

	const match = async () => {
		if ( busy.current ) {
			return;
		}
		busy.current = true;
		setState( 'looking' );
		const site = await readSite();
		busy.current = false;
		if ( ! site ) {
			setState( 'missing' );
			return;
		}
		const picked = { ...scheme( site.accent, site.link ), ...( matchFont && site.font ? { font: site.font } : {} ) };
		setFound( picked );
		setState( 'found' );
		onPick( picked );
	};

	return (
		<div className="kevlo-presets">
			<div className="kevlo-presets__row" role="group" aria-label={ __( 'Colour schemes', 'kevlo' ) }>
				{ SCHEMES.map( ( s ) => (
					<button
						key={ s.id }
						type="button"
						className={ `kevlo-presets__swatch${ current === s.accent ? ' is-active' : '' }` }
						style={ { '--swatch': s.accent } }
						title={ s.name }
						aria-label={ s.name }
						aria-pressed={ current === s.accent }
						onClick={ () => onPick( { ...scheme( s.accent ), id: s.id } ) }
					>
						{ current === s.accent && <Icon name="check" size={ 14 } /> }
					</button>
				) ) }
				<Button size="sm" variant="secondary" busy={ state === 'looking' } onClick={ match } icon={ <Icon name="sparkle" size={ 14 } /> }>
					{ __( 'Match my site', 'kevlo' ) }
				</Button>
			</div>
			{ state === 'looking' && <p className="kevlo-muted">{ __( 'Looking at your shop page…', 'kevlo' ) }</p> }
			{ state === 'found' && found && (
				<p className="kevlo-presets__found">
					<span className="kevlo-presets__dot" style={ { background: found.accent } } />
					{ foundText }
					{ ! foundText && matchFont && found.font && __( 'Your shop’s button colour and font are filled in below. Save to keep them, or Discard.', 'kevlo' ) }
					{ ! foundText && matchFont && ! found.font && __( 'Your shop’s button colour is filled in below. Save to keep it, or Discard.', 'kevlo' ) }
					{ ! foundText && ! matchFont && __( 'Your shop’s button and link colours are filled in below. Save to keep them, or Discard.', 'kevlo' ) }
				</p>
			) }
			{ state === 'missing' && <p className="kevlo-muted">{ __( 'Couldn’t find a button colour on your shop page. Pick a scheme above, or set the colours below.', 'kevlo' ) }</p> }
		</div>
	);
}
