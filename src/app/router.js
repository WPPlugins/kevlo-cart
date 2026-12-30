/**
 * Tiny query-string router for sub-views within one admin page.
 *
 *   const { view, id, params, navigate } = useRoute();
 *   navigate( { view: 'edit', id: 12 } );            // same section, pushState
 *   navigate( { view: 'list' }, { replace: true } ); // replaceState
 *
 * Use pageUrl() from ./config for links to a different section.
 */
import { useEffect, useState, useCallback } from '@wordpress/element';

const RESERVED = [ 'page' ];

function readParams() {
	const search = new URLSearchParams( window.location.search );
	const params = {};

	search.forEach( ( value, key ) => {
		if ( ! RESERVED.includes( key ) ) {
			params[ key ] = value;
		}
	} );

	return params;
}

const listeners = new Set();

function notify() {
	listeners.forEach( ( listener ) => listener( readParams() ) );
}

window.addEventListener( 'popstate', notify );

/**
 * Change the current view.
 *
 * @param {Object}  next            Query args to set; null/'' removes one.
 * @param {Object}  options
 * @param {boolean} options.replace Use replaceState.
 * @param {boolean} options.merge   Merge with current params instead of replacing them.
 */
export function navigate( next, { replace = false, merge = false } = {} ) {
	const search = new URLSearchParams( window.location.search );
	const page = search.get( 'page' );
	const params = merge ? { ...readParams(), ...next } : next;
	const out = new URLSearchParams();

	if ( page ) {
		out.set( 'page', page );
	}

	Object.entries( params ).forEach( ( [ key, value ] ) => {
		if ( value !== undefined && value !== null && value !== '' ) {
			out.set( key, value );
		}
	} );

	const url = `${ window.location.pathname }?${ out.toString() }`;

	window.history[ replace ? 'replaceState' : 'pushState' ]( {}, '', url );
	window.scrollTo( 0, 0 );
	notify();
}

export function useRoute() {
	const [ params, setParams ] = useState( readParams );

	useEffect( () => {
		listeners.add( setParams );
		return () => listeners.delete( setParams );
	}, [] );

	const go = useCallback( ( next, options ) => navigate( next, options ), [] );

	return {
		view: params.view || 'list',
		id: params.id ? parseInt( params.id, 10 ) || params.id : null,
		params,
		navigate: go,
	};
}
