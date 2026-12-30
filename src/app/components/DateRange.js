/**
 * Reporting period picker: a dropdown showing the period ("Month to Date
 * (Nov 1 – 18, 2026)") that opens Presets (today, this week/month/quarter/
 * year to date, last week/month/quarter/year, and All time where it makes
 * sense) and Custom dates. The period lives in the URL (`range`, `from`,
 * `to`), so a refresh or a shared link keeps it.
 *
 *   const { range, setRange } = useDateRange();          // range = { preset, from, to, days }
 *   <DateRangeControl value={ range } onChange={ setRange } />
 *   api.get( '/analytics/overview', { from: range.from, to: range.to } );
 *
 * Old links with range=7|30|90 still work (as "Last N days").
 */
import { useCallback, useEffect, useMemo, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import classnames from 'classnames';

import config from '../config';
import { navigate, useRoute } from '../router';
import { Button } from './Button';
import { Icon } from './Icon';
import './DateRange.scss';

const locale = document.documentElement.lang || undefined;

/** Local "Y-m-d" for a Date. */
export function ymd( value ) {
	const pad = ( n ) => String( n ).padStart( 2, '0' );
	return `${ value.getFullYear() }-${ pad( value.getMonth() + 1 ) }-${ pad( value.getDate() ) }`;
}

function daysBetween( from, to ) {
	const a = new Date( `${ from }T00:00:00` );
	const b = new Date( `${ to }T00:00:00` );
	return Math.max( 1, Math.round( ( b - a ) / 86400000 ) + 1 );
}

function make( preset, from, to ) {
	const a = ymd( from );
	const b = ymd( to );
	return { preset, from: a, to: b, days: daysBetween( a, b ) };
}

/** Presets in picker order (left, right per row). */
const PRESETS = [
	[ 'today', __( 'Today', 'kevlo' ) ],
	[ 'yesterday', __( 'Yesterday', 'kevlo' ) ],
	[ 'wtd', __( 'Week to Date', 'kevlo' ) ],
	[ 'last_week', __( 'Last Week', 'kevlo' ) ],
	[ 'mtd', __( 'Month to Date', 'kevlo' ) ],
	[ 'last_month', __( 'Last Month', 'kevlo' ) ],
	[ 'qtd', __( 'Quarter to Date', 'kevlo' ) ],
	[ 'last_quarter', __( 'Last Quarter', 'kevlo' ) ],
	[ 'ytd', __( 'Year to Date', 'kevlo' ) ],
	[ 'last_year', __( 'Last Year', 'kevlo' ) ],
];
const LEGACY = [ '7', '30', '90' ];

/**
 * The dates for a preset, ending today (or at the end of the last full period).
 *
 * @param {string} preset  Preset key.
 * @param {string} allFrom Y-m-d start of "All time".
 * @return {Object|null} { preset, from, to, days }, or null for an unknown preset.
 */
export function presetRange( preset, allFrom = '' ) {
	const now = new Date();
	const y = now.getFullYear();
	const m = now.getMonth();
	const d = now.getDate();
	const quarter = Math.floor( m / 3 ) * 3;
	const weekStart = Number.isInteger( config.startOfWeek ) ? config.startOfWeek : 1;
	const sinceWeekStart = ( now.getDay() - weekStart + 7 ) % 7;

	switch ( String( preset ) ) {
		case 'today':
			return make( preset, now, now );
		case 'yesterday':
			return make( preset, new Date( y, m, d - 1 ), new Date( y, m, d - 1 ) );
		case 'wtd':
			return make( preset, new Date( y, m, d - sinceWeekStart ), now );
		case 'last_week':
			return make( preset, new Date( y, m, d - sinceWeekStart - 7 ), new Date( y, m, d - sinceWeekStart - 1 ) );
		case 'mtd':
			return make( preset, new Date( y, m, 1 ), now );
		case 'last_month':
			return make( preset, new Date( y, m - 1, 1 ), new Date( y, m, 0 ) );
		case 'qtd':
			return make( preset, new Date( y, quarter, 1 ), now );
		case 'last_quarter':
			return make( preset, new Date( y, quarter - 3, 1 ), new Date( y, quarter, 0 ) );
		case 'ytd':
			return make( preset, new Date( y, 0, 1 ), now );
		case 'last_year':
			return make( preset, new Date( y - 1, 0, 1 ), new Date( y - 1, 11, 31 ) );
		case 'all':
			return allFrom ? make( preset, new Date( `${ allFrom }T00:00:00` ), now ) : null;
		default:
			if ( LEGACY.includes( String( preset ) ) ) {
				return make( String( preset ), new Date( y, m, d - ( Number( preset ) - 1 ) ), now );
			}
			return null;
	}
}

/** Everything from `from` (Y-m-d) to today. */
export function allTimeRange( from ) {
	return presetRange( 'all', from );
}

/** "Nov 1 – 18, 2026", "Oct 1 – Nov 18, 2026" or "Dec 1, 2025 – Jan 4, 2026". */
export function formatSpan( from, to ) {
	const a = new Date( `${ from }T00:00:00` );
	const b = new Date( `${ to }T00:00:00` );
	const md = ( value ) => new Intl.DateTimeFormat( locale, { month: 'short', day: 'numeric' } ).format( value );
	const full = ( value ) => new Intl.DateTimeFormat( locale, { month: 'short', day: 'numeric', year: 'numeric' } ).format( value );

	if ( from === to ) {
		return full( a );
	}
	if ( a.getFullYear() !== b.getFullYear() ) {
		return `${ full( a ) } – ${ full( b ) }`;
	}
	if ( a.getMonth() === b.getMonth() ) {
		return `${ md( a ) } – ${ b.getDate() }, ${ b.getFullYear() }`;
	}
	return `${ md( a ) } – ${ md( b ) }, ${ b.getFullYear() }`;
}

/** The preset's name, e.g. "Month to Date", "All time", "Last 30 days" or "Custom". */
export function presetName( preset ) {
	const found = PRESETS.find( ( [ key ] ) => key === preset );
	if ( found ) {
		return found[ 1 ];
	}
	if ( preset === 'all' ) {
		return __( 'All time', 'kevlo' );
	}
	if ( LEGACY.includes( preset ) ) {
		/* translators: %s: number of days. */
		return sprintf( __( 'Last %s days', 'kevlo' ), preset );
	}
	return __( 'Custom', 'kevlo' );
}

/** Human description, e.g. "Month to Date (Nov 1 – 18, 2026)". */
export function rangeLabel( range ) {
	return `${ presetName( range.preset ) } (${ formatSpan( range.from, range.to ) })`;
}

/**
 * Read/write the reporting period from the query string.
 *
 * @param {string} fallback Default preset (Month to Date).
 * @param {string} allFrom  Y-m-d start of "All time" (e.g. when an automation was created); enables the "all" preset.
 * @return {Object} { range, setRange }
 */
export function useDateRange( fallback = 'mtd', allFrom = '' ) {
	const { params } = useRoute();
	const valid = ( value ) => /^\d{4}-\d{2}-\d{2}$/.test( value || '' );

	const range = useMemo( () => {
		if ( params.range === 'custom' && valid( params.from ) && valid( params.to ) ) {
			const [ from, to ] = params.from <= params.to ? [ params.from, params.to ] : [ params.to, params.from ];
			return { preset: 'custom', from, to, days: daysBetween( from, to ) };
		}
		return presetRange( params.range || fallback, allFrom ) || presetRange( fallback, allFrom ) || presetRange( 'mtd' );
	}, [ params.range, params.from, params.to, fallback, allFrom ] );

	const setRange = useCallback( ( next ) => {
		const scroll = window.scrollY;
		navigate(
			next.preset === 'custom' ? { range: 'custom', from: next.from, to: next.to } : { range: next.preset, from: null, to: null },
			{ merge: true, replace: true }
		);
		// Changing the period should not jump the page back to the top.
		window.scrollTo( 0, scroll );
	}, [] );

	return { range, setRange };
}

/**
 * Dropdown period picker. Pass allFrom (Y-m-d) to offer "All time".
 *
 * @param {Object}   props
 * @param {Object}   props.value    Current range.
 * @param {Function} props.onChange Receives the new range.
 * @param {string}   props.allFrom  Start of "All time".
 */
export function DateRangeControl( { value, onChange, allFrom = '' } ) {
	const [ open, setOpen ] = useState( false );
	const [ mode, setMode ] = useState( 'presets' );
	const [ draft, setDraft ] = useState( value );
	const wrap = useRef();

	useEffect( () => {
		if ( ! open ) {
			return undefined;
		}
		setDraft( value );
		setMode( value.preset === 'custom' ? 'custom' : 'presets' );
		const close = ( event ) => wrap.current && ! wrap.current.contains( event.target ) && setOpen( false );
		const esc = ( event ) => event.key === 'Escape' && setOpen( false );
		document.addEventListener( 'mousedown', close );
		document.addEventListener( 'keydown', esc );
		return () => {
			document.removeEventListener( 'mousedown', close );
			document.removeEventListener( 'keydown', esc );
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ open ] );

	const presets = allFrom ? [ ...PRESETS, [ 'all', __( 'All time', 'kevlo' ) ] ] : PRESETS;
	const today = ymd( new Date() );
	const customOk = draft.from && draft.to && draft.from <= draft.to;
	const apply = () => {
		onChange( mode === 'custom' ? { preset: 'custom', from: draft.from, to: draft.to, days: daysBetween( draft.from, draft.to ) } : draft );
		setOpen( false );
	};

	return (
		<div className="kevlo-daterange" ref={ wrap }>
			<button type="button" className={ classnames( 'kevlo-daterange__toggle', { 'is-open': open } ) } aria-haspopup="dialog" aria-expanded={ open } onClick={ () => setOpen( ( o ) => ! o ) }>
				<Icon name="calendar" size={ 15 } />
				<span>{ rangeLabel( value ) }</span>
				<span className="kevlo-daterange__caret" aria-hidden="true" />
			</button>

			{ open && (
				<div className="kevlo-daterange__popover" role="dialog" aria-label={ __( 'Select a date range', 'kevlo' ) }>
					<p className="kevlo-daterange__title">{ __( 'Select a date range', 'kevlo' ) }</p>
					<div className="kevlo-daterange__modes" role="tablist">
						<button type="button" role="tab" aria-selected={ mode === 'presets' } className={ mode === 'presets' ? 'is-active' : '' } onClick={ () => setMode( 'presets' ) }>
							{ __( 'Presets', 'kevlo' ) }
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={ mode === 'custom' }
							className={ mode === 'custom' ? 'is-active' : '' }
							onClick={ () => {
								setMode( 'custom' );
								setDraft( ( d ) => ( { ...d, preset: 'custom' } ) );
							} }
						>
							{ __( 'Custom', 'kevlo' ) }
						</button>
					</div>

					{ mode === 'presets' ? (
						<div className="kevlo-daterange__presets">
							{ presets.map( ( [ key, label ] ) => (
								<button
									key={ key }
									type="button"
									className={ draft.preset === key ? 'is-active' : '' }
									aria-pressed={ draft.preset === key }
									onClick={ () => setDraft( presetRange( key, allFrom ) ) }
									onDoubleClick={ () => {
										onChange( presetRange( key, allFrom ) );
										setOpen( false );
									} }
								>
									{ label }
								</button>
							) ) }
						</div>
					) : (
						<div className="kevlo-daterange__custom">
							<label>
								<span>{ __( 'From', 'kevlo' ) }</span>
								<input type="date" className="kevlo-input" value={ draft.from } max={ draft.to || today } onChange={ ( e ) => setDraft( { ...draft, preset: 'custom', from: e.target.value } ) } />
							</label>
							<label>
								<span>{ __( 'To', 'kevlo' ) }</span>
								<input type="date" className="kevlo-input" value={ draft.to } min={ draft.from } max={ today } onChange={ ( e ) => setDraft( { ...draft, preset: 'custom', to: e.target.value } ) } />
							</label>
						</div>
					) }

					<div className="kevlo-daterange__footer">
						<span className="kevlo-daterange__span">{ draft.from && draft.to ? formatSpan( draft.from, draft.to ) : '' }</span>
						<Button variant="primary" disabled={ mode === 'custom' && ! customOk } onClick={ apply }>
							{ __( 'Update', 'kevlo' ) }
						</Button>
					</div>
				</div>
			) }
		</div>
	);
}
