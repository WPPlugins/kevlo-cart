/**
 * The design gallery in the layout picker: designs by category, each with
 * a small live preview rendered by the server, so the store sees its own
 * logo, colours and products before choosing.
 */
import { useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { api } from '../../api';
import { compile } from './blocks';
import { DESIGN_CATEGORIES, designsFor } from './designs';

const THUMB_WIDTH = 600;

// Previews already rendered on this page, by design and email type.
const rendered = new Map();
// Previews render a few at a time, so the gallery doesn't flood the server.
const waiting = [];
let running = 0;

function next() {
	while ( running < 3 && waiting.length ) {
		const job = waiting.shift();
		running += 1;
		job().finally( () => {
			running -= 1;
			next();
		} );
	}
}

/** Render a design's preview (queued). */
function renderPreview( design, context ) {
	const key = `${ design.id }|${ context }`;
	if ( ! rendered.has( key ) ) {
		const promise = new Promise( ( resolve, reject ) => {
			waiting.push( () =>
				api
					.post( '/email/preview', {
						subject: design.subject,
						preheader: design.preheader,
						body: compile( design.doc() ),
						context_type: context,
					} )
					.then( ( result ) => resolve( result.html ) )
					.catch( ( error ) => {
						rendered.delete( key );
						reject( error );
					} )
			);
			next();
		} );
		rendered.set( key, promise );
	}
	return rendered.get( key );
}

function DesignThumb( { design, context } ) {
	const ref = useRef( null );
	const [ html, setHtml ] = useState( null );
	const [ visible, setVisible ] = useState( false );

	// Only render previews that scroll into view.
	useEffect( () => {
		const el = ref.current;
		if ( ! el || typeof window.IntersectionObserver === 'undefined' ) {
			setVisible( true );
			return undefined;
		}
		const observer = new window.IntersectionObserver( ( entries ) => {
			if ( entries.some( ( e ) => e.isIntersecting ) ) {
				setVisible( true );
				observer.disconnect();
			}
		} );
		observer.observe( el );
		return () => observer.disconnect();
	}, [] );

	useEffect( () => {
		if ( ! visible ) {
			return undefined;
		}
		let live = true;
		renderPreview( design, context )
			.then( ( result ) => live && setHtml( result ) )
			.catch( () => live && setHtml( '' ) );
		return () => {
			live = false;
		};
	}, [ visible, design, context ] );

	const width = ref.current ? ref.current.clientWidth : 200;

	return (
		<span className="kevlo-eb-design__thumb" ref={ ref } aria-hidden="true">
			{ html ? (
				<iframe title={ design.label } srcDoc={ html } tabIndex={ -1 } scrolling="no" style={ { width: THUMB_WIDTH, transform: `scale(${ width / THUMB_WIDTH })` } } />
			) : (
				<span className={ `kevlo-eb-design__loading${ html === '' ? ' is-failed' : '' }` } />
			) }
		</span>
	);
}

/**
 * @param {Object}   props
 * @param {string}   props.context  contact | order | cart.
 * @param {boolean}  props.hasOrder The email is about an order.
 * @param {boolean}  props.hasCart  The email is about a cart.
 * @param {Function} props.onPick   Receives the design.
 */
export function DesignGallery( { context = 'contact', hasOrder = false, hasCart = false, onPick } ) {
	const all = designsFor( { hasOrder, hasCart } );
	// Emails about a cart or order open on the designs made for them.
	const [ category, setCategory ] = useState( () => ( hasCart ? 'carts' : hasOrder ? 'orders' : 'all' ) );
	const categories = DESIGN_CATEGORIES.filter( ( c ) => c.id === 'all' || all.some( ( d ) => d.category === c.id ) );
	const shown = all.filter( ( d ) => category === 'all' || d.category === category );

	return (
		<div className="kevlo-eb-designs">
			<div className="kevlo-eb-designs__head">
				<span className="kevlo-eb-saved__title">{ __( 'Designs', 'kevlo' ) }</span>
				<span className="kevlo-help">{ __( 'Made with your logo, colours and products. Product picks update themselves every time the email is sent.', 'kevlo' ) }</span>
			</div>
			<div className="kevlo-eb-designs__filters" role="tablist">
				{ categories.map( ( c ) => (
					<button type="button" key={ c.id } role="tab" aria-selected={ category === c.id } className={ category === c.id ? 'is-active' : '' } onClick={ () => setCategory( c.id ) }>
						{ c.label }
					</button>
				) ) }
			</div>
			<div className="kevlo-eb-designs__grid">
				{ shown.map( ( design ) => (
					<button type="button" key={ design.id } className="kevlo-eb-design" data-design={ design.id } data-category={ design.category } onClick={ () => onPick( design ) }>
						<DesignThumb design={ design } context={ context } />
						<strong>{ design.label }</strong>
						<small>{ design.description }</small>
					</button>
				) ) }
			</div>
		</div>
	);
}
