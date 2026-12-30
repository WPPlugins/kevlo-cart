/**
 * Boot data printed by KEVLO_Admin::enqueue_app() as window.kevloApp.
 */
const config = window.kevloApp || {};

export default config;

/**
 * URL of another Kevlo screen, e.g. pageUrl( 'contacts', { view: 'contact', id: 4 } ).
 *
 * @param {string} section Section route (dashboard, contacts, inbox, settings…).
 * @param {Object} params  Extra query args.
 * @return {string} URL.
 */
export function pageUrl( section, params = {} ) {
	const base = ( config.pages && config.pages[ section ] ) || '';
	const query = Object.entries( params )
		.filter( ( [ , value ] ) => value !== undefined && value !== null && value !== '' )
		.map( ( [ key, value ] ) => `${ encodeURIComponent( key ) }=${ encodeURIComponent( value ) }` )
		.join( '&' );

	if ( ! query ) {
		return base;
	}

	return base + ( base.includes( '?' ) ? '&' : '?' ) + query;
}
