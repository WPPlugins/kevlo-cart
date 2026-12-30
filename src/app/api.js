/**
 * REST client for /wp-json/kevlo/v1.
 *
 *   const data = await api.get( '/contacts', { search: 'tim', per_page: 25 } );
 *   await api.post( '/segments', { name, rules } );
 *
 * Errors reject with an Error whose .message is the server's message, plus
 * .code, .status and .data.
 */
import apiFetch from '@wordpress/api-fetch';
import { useCallback, useEffect, useRef, useState } from '@wordpress/element';

import config from './config';

apiFetch.use( apiFetch.createNonceMiddleware( config.nonce ) );

function buildPath( path, query ) {
	const url = `${ config.restRoot }${ path }`;

	if ( ! query ) {
		return url;
	}

	const search = new URLSearchParams();

	Object.entries( query ).forEach( ( [ key, value ] ) => {
		if ( value === undefined || value === null || value === '' ) {
			return;
		}
		if ( Array.isArray( value ) ) {
			value.forEach( ( item ) => search.append( `${ key }[]`, item ) );
		} else if ( typeof value === 'boolean' ) {
			search.set( key, value ? '1' : '0' );
		} else {
			search.set( key, value );
		}
	} );

	const qs = search.toString();

	return qs ? `${ url }${ url.includes( '?' ) ? '&' : '?' }${ qs }` : url;
}

async function request( method, path, { query, body } = {} ) {
	try {
		return await apiFetch( {
			url: buildPath( path, query ),
			method,
			data: body,
		} );
	} catch ( raw ) {
		const error = new Error( raw?.message || 'Request failed' );
		error.code = raw?.code;
		error.status = raw?.data?.status;
		error.data = raw?.data;
		throw error;
	}
}

export const api = {
	get: ( path, query ) => request( 'GET', path, { query } ),
	post: ( path, body, query ) => request( 'POST', path, { body, query } ),
	put: ( path, body ) => request( 'PUT', path, { body } ),
	patch: ( path, body ) => request( 'PATCH', path, { body } ),
	del: ( path, query ) => request( 'DELETE', path, { query } ),
};

/**
 * Fetch data with loading/error state; refetches when `path` or `query` change.
 *
 *   const { data, loading, error, reload, setData } = useApi( '/contacts', { page } );
 *
 * Pass path = null to skip fetching.
 *
 * @param {string|null} path  REST path.
 * @param {Object}      query Query args.
 * @return {Object} { data, loading, error, reload, setData }
 */
export function useApi( path, query ) {
	const [ data, setData ] = useState( null );
	const [ loading, setLoading ] = useState( !! path );
	const [ error, setError ] = useState( null );
	const key = path ? `${ path }?${ JSON.stringify( query || {} ) }` : null;
	const latest = useRef( 0 );

	const load = useCallback( () => {
		if ( ! path ) {
			return Promise.resolve( null );
		}

		const ticket = ++latest.current;
		setLoading( true );
		setError( null );

		return api
			.get( path, query )
			.then( ( result ) => {
				if ( ticket === latest.current ) {
					setData( result );
				}
				return result;
			} )
			.catch( ( err ) => {
				if ( ticket === latest.current ) {
					setError( err );
				}
			} )
			.finally( () => {
				if ( ticket === latest.current ) {
					setLoading( false );
				}
			} );
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ key ] );

	useEffect( () => {
		load();
	}, [ load ] );

	return { data, loading, error, reload: load, setData };
}
