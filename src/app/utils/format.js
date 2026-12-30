/**
 * Display formatting in the store's currency and the site's locale.
 */
import config from '../config';

const locale = document.documentElement.lang || undefined;

export function money( amount, { compact = false } = {} ) {
	const value = Number( amount ) || 0;
	const currency = config.currency || { code: 'USD', decimals: 2 };

	try {
		return new Intl.NumberFormat( locale, {
			style: 'currency',
			currency: currency.code || 'USD',
			notation: compact ? 'compact' : 'standard',
			minimumFractionDigits: compact ? 0 : currency.decimals ?? 2,
			maximumFractionDigits: compact ? 1 : currency.decimals ?? 2,
		} ).format( value );
	} catch ( e ) {
		return `${ currency.symbol || '$' }${ value.toFixed( 2 ) }`;
	}
}

export function number( value, { compact = false } = {} ) {
	return new Intl.NumberFormat( locale, { notation: compact ? 'compact' : 'standard' } ).format( Number( value ) || 0 );
}

/**
 * @param {number} value  Ratio 0–1, or already a percentage when isRatio=false.
 * @param {Object} opts
 * @return {string} "12.3%"
 */
export function percent( value, { isRatio = true, digits = 1 } = {} ) {
	const pct = ( Number( value ) || 0 ) * ( isRatio ? 100 : 1 );
	return `${ pct.toFixed( digits ).replace( /\.0+$/, '' ) }%`;
}

/*
 * Kevlo stores times as the store's wall-clock time ("Y-m-d H:i:s" in the
 * WordPress time zone). The browser may be somewhere else, so stored times
 * are converted from the store's zone and shown in it.
 */
const FIXED_OFFSET = /^([+-])(\d{1,2}):?(\d{2})?$/;

function siteZone() {
	const tz = String( config.timezone || 'UTC' );
	const fixed = tz.match( FIXED_OFFSET );
	if ( fixed ) {
		const minutes = ( Number( fixed[ 2 ] ) * 60 + Number( fixed[ 3 ] || 0 ) ) * ( fixed[ 1 ] === '-' ? -1 : 1 );
		return { offset: minutes * 60000 };
	}
	try {
		new Intl.DateTimeFormat( 'en-US', { timeZone: tz } );
		return { name: tz };
	} catch ( e ) {
		return { offset: 0 };
	}
}

const zone = siteZone();
let zoneParts = null;

/** The store zone's offset from UTC (ms) at a given instant. */
function offsetAt( utcMs ) {
	if ( zone.name === undefined ) {
		return zone.offset;
	}
	zoneParts =
		zoneParts ||
		new Intl.DateTimeFormat( 'en-US', {
			timeZone: zone.name,
			hourCycle: 'h23',
			year: 'numeric',
			month: 'numeric',
			day: 'numeric',
			hour: 'numeric',
			minute: 'numeric',
			second: 'numeric',
		} );
	const p = {};
	zoneParts.formatToParts( new Date( utcMs ) ).forEach( ( part ) => ( p[ part.type ] = Number( part.value ) ) );
	const wall = Date.UTC( p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second );
	return wall - Math.floor( utcMs / 1000 ) * 1000;
}

/** Zone option for Intl formatters, so dates read in the store's time. */
function zoneOption() {
	if ( zone.name !== undefined ) {
		return { timeZone: zone.name };
	}
	return zone.offset === 0 ? { timeZone: 'UTC' } : {};
}

/** Parse a stored "Y-m-d H:i:s" store-time string into the real moment. */
export function parseDate( value ) {
	if ( ! value || value.startsWith( '0000' ) ) {
		return null;
	}
	const m = String( value ).match( /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/ );
	if ( ! m ) {
		const date = new Date( value );
		return Number.isNaN( date.getTime() ) ? null : date;
	}
	const wall = Date.UTC( +m[ 1 ], +m[ 2 ] - 1, +m[ 3 ], +( m[ 4 ] || 0 ), +( m[ 5 ] || 0 ), +( m[ 6 ] || 0 ) );
	// Two passes settle times next to a daylight-saving change.
	let utc = wall - offsetAt( wall );
	utc = wall - offsetAt( utc );
	return new Date( utc );
}

/** "2026-11-22" for a moment, in the store's time zone. */
export function siteDay( value = new Date() ) {
	const d = value instanceof Date ? value : parseDate( value );
	if ( ! d ) {
		return '';
	}
	const shifted = new Date( d.getTime() + offsetAt( d.getTime() ) );
	return shifted.toISOString().slice( 0, 10 );
}

export function date( value, { withTime = false } = {} ) {
	const parsed = value instanceof Date ? value : parseDate( value );

	if ( ! parsed ) {
		return '—';
	}

	// Fixed offsets other than UTC can't be named for Intl: shift the moment and format as UTC.
	const fixed = zone.name === undefined && zone.offset !== 0;
	return new Intl.DateTimeFormat( locale, {
		dateStyle: 'medium',
		...( withTime ? { timeStyle: 'short' } : {} ),
		...( fixed ? { timeZone: 'UTC' } : zoneOption() ),
	} ).format( fixed ? new Date( parsed.getTime() + zone.offset ) : parsed );
}

/** "3 days ago", "in 2 hours". */
export function relative( value ) {
	const parsed = value instanceof Date ? value : parseDate( value );

	if ( ! parsed ) {
		return '—';
	}

	const seconds = Math.round( ( parsed.getTime() - Date.now() ) / 1000 );
	const units = [
		[ 'year', 31536000 ],
		[ 'month', 2592000 ],
		[ 'week', 604800 ],
		[ 'day', 86400 ],
		[ 'hour', 3600 ],
		[ 'minute', 60 ],
	];
	const rtf = new Intl.RelativeTimeFormat( locale, { numeric: 'auto' } );

	for ( const [ unit, size ] of units ) {
		if ( Math.abs( seconds ) >= size ) {
			return rtf.format( Math.round( seconds / size ), unit );
		}
	}

	return rtf.format( seconds, 'second' );
}

/** "every 34 days", or "—". */
export function days( value ) {
	if ( value === null || value === undefined || value === '' ) {
		return '—';
	}
	const n = Math.round( Number( value ) );
	return n === 1 ? '1 day' : `${ n } days`;
}

export function initials( name ) {
	const parts = String( name || '' ).trim().split( /\s+/ ).filter( Boolean );
	if ( ! parts.length ) {
		return '?';
	}
	return ( parts[ 0 ][ 0 ] + ( parts.length > 1 ? parts[ parts.length - 1 ][ 0 ] : '' ) ).toUpperCase();
}
