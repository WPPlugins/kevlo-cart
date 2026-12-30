/**
 * Multi-select backed by a Kevlo lookup endpoint, with search-as-you-type
 * and removable chips.
 *
 *   <LookupSelect lookup="products" value={ [12, 40] } onChange={ setIds } />
 *
 * lookup: products | categories | coupons | users | tags | segments |
 *         automations | countries | order_statuses
 * Values are ids (numbers) — or codes for countries/order_statuses.
 */
import { useEffect, useMemo, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { api } from '../api';
import { Icon } from './Icon';

const SOURCES = {
	products: { path: '/lookup/products', search: true, byIds: true, label: ( i ) => i.name, key: 'id' },
	// Kevlo Cart: products of any type, variable ones included.
	any_products: { path: '/lookup/products', query: { any: 1 }, search: true, byIds: true, label: ( i ) => i.name, key: 'id' },
	// Kevlo Checkout's order bumps: simple products, variations, and products with sizes or colours (the shopper picks).
	offer_products: { path: '/lookup/products', query: { variable: 1 }, search: true, byIds: true, label: ( i ) => i.name, key: 'id' },
	categories: { path: '/lookup/categories', search: true, byIds: true, label: ( i ) => i.name, key: 'id' },
	coupons: { path: '/lookup/coupons', search: true, byIds: true, label: ( i ) => i.code, key: 'id' },
	users: { path: '/lookup/users', search: true, label: ( i ) => i.name, key: 'id' },
	tags: { path: '/tags', label: ( i ) => i.name, key: 'id' },
	segments: { path: '/segments', query: { per_page: 100 }, label: ( i ) => i.name, key: 'id' },
	automations: { path: '/automations', query: { per_page: 100 }, label: ( i ) => i.name, key: 'id' },
	countries: { path: '/lookup/countries', label: ( i ) => i.label, key: 'value' },
	order_statuses: { path: '/lookup/order-statuses', label: ( i ) => i.label, key: 'value' },
};

const listCache = {};

function itemsOf( payload ) {
	if ( Array.isArray( payload ) ) {
		return payload;
	}
	return ( payload && payload.items ) || [];
}

export function LookupSelect( { lookup, value, onChange, placeholder, multiple = true } ) {
	const source = SOURCES[ lookup ];
	const selected = useMemo( () => ( Array.isArray( value ) ? value : value || value === 0 ? [ value ] : [] ), [ value ] );
	const [ known, setKnown ] = useState( {} );
	const [ term, setTerm ] = useState( '' );
	const [ results, setResults ] = useState( [] );
	const [ open, setOpen ] = useState( false );
	// Waiting for results: "Loading…", not "No matches", until they arrive.
	const [ loading, setLoading ] = useState( false );
	const wrap = useRef();
	const timer = useRef();

	const remember = ( items ) =>
		setKnown( ( map ) => {
			const next = { ...map };
			items.forEach( ( item ) => {
				next[ item[ source.key ] ] = source.label( item );
			} );
			return next;
		} );

	// Static lists load once; searchable lookups resolve the selected ids.
	useEffect( () => {
		if ( ! source ) {
			return;
		}
		if ( ! source.search ) {
			const cached = listCache[ lookup ];
			const load = cached || api.get( source.path, source.query ).then( itemsOf );
			listCache[ lookup ] = load;
			setLoading( true );
			load.then( ( items ) => {
				remember( items );
				setResults( items );
			} ).catch( () => {} ).finally( () => setLoading( false ) );
		} else if ( selected.length && source.byIds ) {
			api.get( source.path, { ...source.query, ids: selected } ).then( ( payload ) => remember( itemsOf( payload ) ) ).catch( () => {} );
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ lookup ] );

	useEffect( () => {
		if ( ! source || ! source.search || ! open ) {
			return undefined;
		}
		clearTimeout( timer.current );
		setLoading( true );
		let live = true;
		timer.current = setTimeout( () => {
			api.get( source.path, { ...source.query, search: term } ).then( ( payload ) => {
				if ( ! live ) {
					return;
				}
				const items = itemsOf( payload );
				remember( items );
				setResults( items );
			} ).catch( () => {} ).finally( () => live && setLoading( false ) );
		}, 200 );
		return () => {
			live = false;
			clearTimeout( timer.current );
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ term, open, lookup ] );

	useEffect( () => {
		if ( ! open ) {
			return undefined;
		}
		const close = ( event ) => wrap.current && ! wrap.current.contains( event.target ) && setOpen( false );
		document.addEventListener( 'mousedown', close );
		return () => document.removeEventListener( 'mousedown', close );
	}, [ open ] );

	if ( ! source ) {
		return null;
	}

	const add = ( id ) => {
		if ( ! multiple ) {
			onChange( id );
			setOpen( false );
			return;
		}
		if ( ! selected.includes( id ) ) {
			onChange( [ ...selected, id ] );
		}
		setTerm( '' );
	};

	const remove = ( id ) => onChange( multiple ? selected.filter( ( x ) => x !== id ) : '' );

	const lower = term.toLowerCase();
	const options = results
		.filter( ( item ) => ! selected.includes( item[ source.key ] ) )
		.filter( ( item ) => source.search || ! lower || source.label( item ).toLowerCase().includes( lower ) )
		.slice( 0, 50 );

	return (
		<div className="kevlo-lookup" ref={ wrap }>
			<div className="kevlo-lookup__control" onClick={ () => setOpen( true ) } role="presentation">
				{ selected.map( ( id ) => (
					<span key={ id } className="kevlo-lookup__chip">
						{ known[ id ] || `#${ id }` }
						<button type="button" onClick={ ( event ) => { event.stopPropagation(); remove( id ); } } aria-label={ __( 'Remove', 'kevlo' ) }>
							<Icon name="close" size={ 12 } />
						</button>
					</span>
				) ) }
				{ ( multiple || ! selected.length ) && (
					<input
						type="text"
						value={ term }
						placeholder={ selected.length ? '' : placeholder || __( 'Search…', 'kevlo' ) }
						onChange={ ( event ) => { setTerm( event.target.value ); setOpen( true ); } }
						onFocus={ () => setOpen( true ) }
					/>
				) }
			</div>
			{ open && (
				<div className="kevlo-lookup__menu" role="listbox">
					{ options.length ? (
						options.map( ( item ) => (
							<button key={ item[ source.key ] } type="button" role="option" aria-selected="false" onClick={ () => add( item[ source.key ] ) }>
								{ source.label( item ) }
							</button>
						) )
					) : (
						<span className="kevlo-lookup__empty">{ loading ? __( 'Loading…', 'kevlo' ) : __( 'No matches', 'kevlo' ) }</span>
					) }
				</div>
			) }
		</div>
	);
}
