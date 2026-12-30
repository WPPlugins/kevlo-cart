/**
 * The Kevlo overview's on/off switches (whole site): the page under
 * Analytics, and the card on the WordPress Dashboard. On the page's
 * options, and in the settings of every Kevlo plugin.
 */
import apiFetch from '@wordpress/api-fetch';
import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import config from '../../config';
import { Card, LoadError, Skeleton, Toggle } from '../../components';
import './overview.scss';

/** kevlo-overview/v1, from the page's boot data or any Kevlo app's REST root. */
function root() {
	if ( config.overview?.rest ) {
		return config.overview.rest;
	}
	const base = config.kevloRestRoot || config.restRoot || '';
	return base.replace( /kevlo(-[a-z]+)?\/v1\/?$/, 'kevlo-overview/v1' );
}

/**
 * A request to kevlo-overview/v1.
 *
 * @param {string} path            Path, e.g. /report.
 * @param {Object} options
 * @param {string} options.method  Method.
 * @param {Object} options.data    Body.
 * @param {Object} options.query   Query args.
 * @return {Promise} Response.
 */
export function overviewRequest( path, { method = 'GET', data, query } = {} ) {
	const url = `${ root() }${ path }`;
	const search = query ? new URLSearchParams( query ).toString() : '';
	return apiFetch( { url: search ? `${ url }${ url.includes( '?' ) ? '&' : '?' }${ search }` : url, method, data } );
}

/**
 * The two switches. They save as soon as they change.
 *
 * @param {Object}   props
 * @param {Function} props.onChange Called with the saved settings.
 */
export function OverviewSwitches( { onChange } ) {
	const [ settings, setSettings ] = useState( null );
	const [ error, setError ] = useState( null );

	useEffect( () => {
		overviewRequest( '/settings' ).then( setSettings, setError );
	}, [] );

	const update = async ( key, value ) => {
		const previous = settings;
		setSettings( { ...settings, [ key ]: value } );
		try {
			const saved = await overviewRequest( '/settings', { method: 'POST', data: { [ key ]: value } } );
			setSettings( saved );
			onChange?.( saved );
		} catch ( err ) {
			setSettings( previous );
			setError( err );
		}
	};

	if ( error ) {
		return <LoadError error={ error } />;
	}
	if ( ! settings ) {
		return <Skeleton height={ 60 } />;
	}

	return (
		<div className="kevlo-overview-switches">
			<Toggle
				checked={ settings.page }
				onChange={ ( value ) => update( 'page', value ) }
				label={ __( 'Add a “Kevlo” stats page to the admin menu', 'kevlo' ) }
				help={ __( 'A page that adds up what your Kevlo plugins earned you: sales from cart suggestions, rewards, affiliates and more, by day. Find it in the left menu under Analytics → Kevlo (or Dashboard → Kevlo). Off removes the menu item; nothing is deleted.', 'kevlo' ) }
			/>
			<Toggle
				checked={ settings.card }
				onChange={ ( value ) => update( 'card', value ) }
				label={ __( 'Add a “Kevlo · last 7 days” box to the Dashboard', 'kevlo' ) }
				help={ __( 'A small box on the screen you see right after logging in (Dashboard → Home), showing 6 of those numbers for the past week. Off hides the box; nothing is deleted.', 'kevlo' ) }
			/>
		</div>
	);
}

/** The switches in a card, for a plugin's settings page. They save on their own. */
export function OverviewSettingsCard() {
	return (
		<Card title={ __( 'Kevlo overview', 'kevlo' ) } subtitle={ __( 'Where you see your Kevlo results. These two switches are the same in every Kevlo plugin, change nothing your customers see, and save as soon as you flip them.', 'kevlo' ) }>
			<OverviewSwitches
				onChange={ ( saved ) => {
					if ( config.overview?.rest && ! saved.page ) {
						window.location.href = saved.url;
					}
				} }
			/>
		</Card>
	);
}
