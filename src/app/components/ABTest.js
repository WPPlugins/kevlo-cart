/**
 * An offer's A/B test (Kevlo Checkout Pro's order bumps, Kevlo Cart Pro's
 * cart offers): version B's headline, line and discount, and how each
 * version is doing, with buttons to keep one and end the test.
 *
 *   <ABTest
 *       item={ offer }                 // test, b_headline, b_text, b_discount, headline, text
 *       onChange={ ( patch ) => … }
 *       result={ results[ offer.id ] } // a, b (views, orders, rate, revenue), verdict, confidence, needed
 *       onFinish={ ( keep ) => api.post( … ) }  // 'a' | 'b'; resolves when saved
 *   />
 */
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { money } from '../utils/format';
import { Button } from './Button';
import { Field, NumberInput, TextInput, Toggle } from './Form';
import { useNotices } from './Notices';

// One decimal always, so the rates line up in the table.
const pct = ( v ) => `${ ( v * 100 ).toFixed( 1 ) }%`;

export function ABTest( { item, onChange, result, onFinish } ) {
	const { notify } = useNotices();
	const [ busy, setBusy ] = useState( '' );

	const finish = async ( keep ) => {
		setBusy( keep );
		try {
			await onFinish( keep );
			notify( 'b' === keep ? __( 'Version B is now the offer', 'kevlo' ) : __( 'Kept version A', 'kevlo' ) );
		} catch ( err ) {
			notify( err.message, 'error' );
		} finally {
			setBusy( '' );
		}
	};

	const verdicts = result ? {
		collecting: sprintf( /* translators: %d: shoppers needed per version. */ __( 'Collecting: a winner is called once each version has been seen by %d shoppers.', 'kevlo' ), result.needed ),
		even: sprintf( /* translators: %s: confidence. */ __( 'No clear winner yet (%s sure). Keep it running, or keep either.', 'kevlo' ), pct( result.confidence ) ),
		a: sprintf( /* translators: %s: confidence. */ __( 'Version A is winning (%s sure).', 'kevlo' ), pct( result.confidence ) ),
		b: sprintf( /* translators: %s: confidence. */ __( 'Version B is winning (%s sure).', 'kevlo' ), pct( result.confidence ) ),
	} : {};

	return (
		<div className="kevlo-ab">
			<Toggle
				checked={ !! item.test }
				onChange={ ( test ) => onChange( { test } ) }
				label={ __( 'A/B test a second version', 'kevlo' ) }
				help={ __( 'Half your shoppers see version B. Kevlo counts how many take each, and tells you when one is clearly better.', 'kevlo' ) }
			/>
			{ item.test && (
				<div className="kevlo-ab__body">
					<Field label={ __( 'Version B headline', 'kevlo' ) } help={ __( 'Empty fields use version A’s.', 'kevlo' ) }>
						{ ( id ) => <TextInput id={ id } value={ item.b_headline || '' } onChange={ ( v ) => onChange( { b_headline: v } ) } placeholder={ item.headline } /> }
					</Field>
					<div className="kevlo-ab__row">
						<Field label={ __( 'Version B line', 'kevlo' ) }>
							{ ( id ) => <TextInput id={ id } value={ item.b_text || '' } onChange={ ( v ) => onChange( { b_text: v } ) } placeholder={ item.text } /> }
						</Field>
						<Field label={ __( 'Version B discount', 'kevlo' ) }>
							{ ( id ) => <NumberInput id={ id } value={ item.b_discount || 0 } onChange={ ( v ) => onChange( { b_discount: Number( v ) || 0 } ) } min={ 0 } max={ 90 } suffix="%" /> }
						</Field>
					</div>
					{ result ? (
						<div className="kevlo-ab__results">
							<table className="kevlo-ab__table">
								<thead>
									<tr>
										<th><span className="screen-reader-text">{ __( 'Version', 'kevlo' ) }</span></th>
										<th>{ __( 'Saw it', 'kevlo' ) }</th>
										<th>{ __( 'Took it', 'kevlo' ) }</th>
										<th>{ __( 'Rate', 'kevlo' ) }</th>
										<th>{ __( 'Added', 'kevlo' ) }</th>
									</tr>
								</thead>
								<tbody>
									{ [ 'a', 'b' ].map( ( v ) => (
										<tr key={ v } className={ result.verdict === v ? 'is-winner' : '' }>
											<th>{ 'a' === v ? __( 'Version A', 'kevlo' ) : __( 'Version B', 'kevlo' ) }</th>
											<td>{ result[ v ].views }</td>
											<td>{ result[ v ].orders }</td>
											<td>{ pct( result[ v ].rate ) }</td>
											<td>{ money( result[ v ].revenue ) }</td>
										</tr>
									) ) }
								</tbody>
							</table>
							<p className="kevlo-ab__verdict">{ verdicts[ result.verdict ] }</p>
							<div className="kevlo-ab__actions">
								<Button size="sm" variant={ 'a' === result.verdict ? 'primary' : 'secondary' } busy={ 'a' === busy } onClick={ () => finish( 'a' ) }>{ __( 'Keep A and end the test', 'kevlo' ) }</Button>
								<Button size="sm" variant={ 'b' === result.verdict ? 'primary' : 'secondary' } busy={ 'b' === busy } onClick={ () => finish( 'b' ) }>{ __( 'Use B and end the test', 'kevlo' ) }</Button>
							</div>
						</div>
					) : (
						<p className="kevlo-muted">{ __( 'Results appear here once you save and shoppers start seeing it. Only shoppers count, not you.', 'kevlo' ) }</p>
					) }
				</div>
			) }
		</div>
	);
}
