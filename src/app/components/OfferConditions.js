/**
 * When an offer shows (a free gift, a cart upsell, an order bump, the
 * after-payment offer): one list of conditions, built with Kevlo's rule
 * builder, and the dates it runs.
 *
 *   <OfferConditions offer={ offer } onChange={ ( patch ) => … } />
 *
 * Offers saved before conditions had quick rules of their own ("only when
 * the cart has these products", "at least $X"). They show here as the
 * conditions they are, and become them on the next change; the server
 * folds them in the same way (absorb() in KEVLO_Side_Cart_Rules and
 * KEVLO_Checkout_Rules). Rules are checked on the server; fields come from
 * the plugin's /rules/fields.
 */
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { Button } from './Button';
import { Field } from './Form';
import { Icon } from './Icon';
import { RuleBuilder } from './RuleBuilder';

/**
 * The offer's conditions, with its older quick rules folded in.
 *
 * @param {Object} offer Offer.
 * @return {Object} { rules, minKey, legacy }
 */
function conditionsOf( offer ) {
	const rules = offer.rules && Array.isArray( offer.rules.rules ) ? offer.rules : { match: 'all', rules: [] };
	const products = offer.when === undefined || offer.when === 'products' ? offer.products || [] : [];
	const minKey = [ 'min_total', 'min_subtotal' ].find( ( key ) => key in offer );
	const minimum = minKey ? Number( offer[ minKey ] ) || 0 : 0;
	if ( ( ! products.length && minimum <= 0 ) || ( rules.rules.length && rules.match !== 'all' ) ) {
		return { rules, minKey, legacy: false };
	}
	const add = [];
	if ( products.length ) {
		add.push( { field: 'products', op: 'has', value: products.map( Number ) } );
	}
	if ( minimum > 0 ) {
		add.push( { field: 'subtotal', op: 'gte', value: minimum } );
	}
	return { rules: { match: 'all', rules: [ ...add, ...rules.rules ] }, minKey, legacy: true };
}

export function OfferConditions( { offer, onChange, title, against = 'cart' } ) {
	const { rules, minKey } = conditionsOf( offer );
	const [ dates, setDates ] = useState( !! ( offer.starts || offer.ends ) );

	const setRules = ( next ) => onChange( {
		rules: next,
		products: [],
		...( offer.when !== undefined ? { when: 'any' } : {} ),
		...( minKey ? { [ minKey ]: 0 } : {} ),
	} );

	return (
		<div className="kevlo-offer-conditions">
			<RuleBuilder
				value={ rules }
				onChange={ setRules }
				fieldsPath="/rules/fields"
				maxDepth={ 0 }
				title={ title || ( against === 'order' ? __( 'Show it when the order matches', 'kevlo' ) : __( 'Show it when the cart matches', 'kevlo' ) ) }
				empty={ __( 'No conditions: it shows for every cart.', 'kevlo' ) }
			/>
			{ dates ? (
				<div className="kevlo-offer-conditions__dates">
					<Field label={ __( 'Starts', 'kevlo' ) } help={ __( 'From the start of that day, in your store’s time zone.', 'kevlo' ) }>
						{ ( id ) => <input id={ id } type="date" className="kevlo-input" value={ offer.starts || '' } onChange={ ( e ) => onChange( { starts: e.target.value } ) } /> }
					</Field>
					<Field label={ __( 'Ends', 'kevlo' ) } help={ __( 'Runs until the end of that day.', 'kevlo' ) }>
						{ ( id ) => <input id={ id } type="date" className="kevlo-input" value={ offer.ends || '' } onChange={ ( e ) => onChange( { ends: e.target.value } ) } /> }
					</Field>
				</div>
			) : (
				<Button variant="ghost" size="sm" icon={ <Icon name="calendar" size={ 14 } /> } onClick={ () => setDates( true ) }>
					{ __( 'Set a schedule', 'kevlo' ) }
				</Button>
			) }
		</div>
	);
}
