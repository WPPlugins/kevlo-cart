/**
 * "Recommended for your store": suggestions from the store's own orders,
 * each applied with one click (after saying exactly what it changes).
 */
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { api, useApi } from '../../app/api';
import { Button, Card, Icon, Skeleton, useNotices } from '../../app/components';
import { money } from '../../app/utils/format';
import '../recs.scss';

/**
 * @param {Object}   props
 * @param {Function} props.onApplied Called with the new settings after one is applied.
 * @param {Function} props.subtitle  ( data ) => subtitle, for other plugins' lists.
 * @param {Function} props.empty     ( data ) => text when there's nothing to suggest.
 * @param {string}   props.intro     Optional: how the suggestions are worked out.
 */
export default function Recommendations( { onApplied, subtitle, empty, intro } ) {
	const { data, error } = useApi( '/recommendations' );
	const { notify } = useNotices();
	const [ items, setItems ] = useState( null );
	const [ busy, setBusy ] = useState( '' );
	const [ confirming, setConfirming ] = useState( '' );

	const list = items || data?.items;

	const act = async ( id, dismiss = false ) => {
		setBusy( id );
		try {
			const res = await api.post( `/recommendations/${ id }`, dismiss ? { do: 'dismiss' } : {} );
			setItems( res.items );
			setConfirming( '' );
			notify( res.message );
			if ( res.settings && onApplied ) {
				onApplied( res.settings );
			}
		} catch ( err ) {
			notify( err.message, 'error' );
		} finally {
			setBusy( '' );
		}
	};

	if ( error ) {
		return null;
	}

	return (
		<Card className="kevlo-sc-recs" title={ __( 'Recommended for your store', 'kevlo' ) } subtitle={ subtitle ? subtitle( data ) : data && data.orders >= data.needed ? sprintf( /* translators: 1: orders, 2: average order. */ __( 'From your last 90 days: %1$d orders, %2$s average order.', 'kevlo' ), data.orders, money( data.aov ) ) : undefined }>
			{ intro && <p className="kevlo-sc-recs__intro">{ intro }</p> }
			{ ! list && <Skeleton height={ 120 } radius={ 10 } /> }
			{ list && ! list.length && (
				<p className="kevlo-muted">
					{ empty ? empty( data ) : data && data.orders < data.needed
						? sprintf( /* translators: %d: orders needed. */ __( 'Suggestions appear once your store has %d orders in the last 90 days.', 'kevlo' ), data.needed )
						: __( 'Nothing to suggest right now — your cart is set up well.', 'kevlo' ) }
				</p>
			) }
			{ list && list.map( ( rec ) => (
				<div className="kevlo-sc-rec" key={ rec.id }>
					<span className="kevlo-sc-rec__icon"><Icon name="zap" size={ 18 } /></span>
					<div className="kevlo-sc-rec__body">
						<h4>{ rec.title }</h4>
						<p>{ rec.text }</p>
						{ rec.detail && <p className="kevlo-sc-rec__detail">{ rec.detail }</p> }
						{ confirming === rec.id ? (
							<div className="kevlo-sc-rec__confirm">
								<p>{ rec.applies }</p>
								<div className="kevlo-sc-rec__actions">
									<Button size="sm" variant="primary" busy={ busy === rec.id } onClick={ () => act( rec.id ) }>{ __( 'Yes, do it', 'kevlo' ) }</Button>
									<Button size="sm" variant="ghost" onClick={ () => setConfirming( '' ) }>{ __( 'Cancel', 'kevlo' ) }</Button>
								</div>
							</div>
						) : (
							<div className="kevlo-sc-rec__actions">
								<Button size="sm" variant="primary" onClick={ () => setConfirming( rec.id ) }>{ rec.action }</Button>
								<Button size="sm" variant="ghost" busy={ busy === rec.id } onClick={ () => act( rec.id, true ) }>{ __( 'Not now', 'kevlo' ) }</Button>
							</div>
						) }
					</div>
				</div>
			) ) }
		</Card>
	);
}
