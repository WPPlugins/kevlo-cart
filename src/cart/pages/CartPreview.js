/**
 * Kevlo Cart → Settings: a live preview of the slide-out cart, drawn with
 * the cart's own styles (assets/cart.css) and the unsaved settings, so
 * colours, words and sizes change as they're edited. The products are the
 * store's own; the cart in it is a sample.
 */
import { useEffect, useMemo, useState } from '@wordpress/element';
import { applyFilters } from '@wordpress/hooks';
import { __, sprintf } from '@wordpress/i18n';

import { api } from '../../app/api';
import { money } from '../../app/utils/format';

const BAG = <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>;
const ICONS = {
	shipping: <><path d="M3 6h11v10H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></>,
	gift: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3.5-5.5-3.5-5.5-1S12 8 12 8s5.5 1.5 5.5-1S13.5 4.5 12 8" /></>,
	discount: <><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="8" cy="8" r="1.5" /></>,
};

function GoalIcon( { type } ) {
	if ( type === 'done' ) {
		return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
	}
	return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ ICONS[ type ] }</svg>;
}

/** How far from `from` to `to` the cart is, in whole percent (as KEVLO_Side_Cart_Front::goal_percent()). */
function goalPercent( amount, to, from = 0 ) {
	if ( amount >= to ) {
		return 100;
	}
	if ( to <= from ) {
		return 0;
	}
	return Math.max( 0, Math.min( 100, Math.floor( ( ( amount - from ) / ( to - from ) ) * 100 ) ) );
}

const left = ( g, amount ) => money( Math.max( 0, g.amount - amount ) );
/* translators: %s: amount left to spend. */
const toGo = ( g, amount ) => ( amount >= g.amount ? __( 'Unlocked', 'kevlo' ) : sprintf( __( '%s to go', 'kevlo' ), left( g, amount ) ) );
const goalText = ( g, amount ) => ( amount >= g.amount ? g.success : g.message.replace( '{amount}', left( g, amount ) ) );
const goalClass = ( base, g, amount ) => `${ base } is-${ g.type }${ amount >= g.amount ? ' is-done' : '' }`;

/** The goals in the look chosen (as KEVLO_Side_Cart_Front::goals_html()). */
function GoalsPreview( { style = 'cards', goals, subtotal: amount, positions, percent, next, message } ) {
	if ( ! goals.length ) {
		return null;
	}
	const box = ( name, children, extra = '' ) => <div className={ `kevlo-sc-free kevlo-sc-rewards kevlo-sc-rewards--${ name }${ next ? '' : ' is-done' }${ extra }` }>{ children }</div>;

	if ( style === 'classic' ) {
		return (
			<div className={ `kevlo-sc-free kevlo-sc-goals${ next ? '' : ' is-done' }` }>
				<p>{ message }</p>
				<div className="kevlo-sc-goals__track">
					<div className="kevlo-sc-free__bar"><span style={ { width: `${ percent }%` } } /></div>
					<ul className="kevlo-sc-goals__marks">
						{ goals.map( ( g, i ) => (
							<li key={ i } className={ `kevlo-sc-goal is-${ g.type }${ amount >= g.amount ? ' is-done' : '' }${ positions[ i ] >= 100 ? ' is-end' : '' }` } style={ { left: `${ positions[ i ] }%` } }>
								<span className="kevlo-sc-goal__icons">
									<span className="kevlo-sc-goal__icon"><GoalIcon type={ g.type } /></span>
								</span>
								<span className="kevlo-sc-goal__label">{ g.label } <small>{ money( g.amount ) }</small></span>
							</li>
						) ) }
					</ul>
				</div>
			</div>
		);
	}

	if ( style === 'rows' ) {
		return box( 'rows', (
			<ul className="kevlo-sc-rewards__list">
				{ goals.map( ( g, i ) => {
					const p = goalPercent( amount, g.amount );
					return (
						<li key={ i } className={ goalClass( 'kevlo-sc-reward', g, amount ) }>
							<span className="kevlo-sc-reward__icon"><GoalIcon type={ p >= 100 ? 'done' : g.type } /></span>
							<span className="kevlo-sc-reward__body">
								<span className="kevlo-sc-reward__text">{ goalText( g, amount ) }</span>
								{ p < 100 && <span className="kevlo-sc-reward__bar"><span style={ { width: `${ p }%` } } /></span> }
							</span>
						</li>
					);
				} ) }
			</ul>
		) );
	}

	if ( style === 'steps' ) {
		let from = 0;
		return box( 'steps', (
			<>
				<p>{ message }</p>
				<ol className="kevlo-sc-steps">
					{ goals.map( ( g, i ) => {
						const p = goalPercent( amount, g.amount, from );
						from = g.amount;
						return (
							<li key={ i } className={ `${ goalClass( 'kevlo-sc-step', g, amount ) }${ g === next ? ' is-next' : '' }` }>
								<span className="kevlo-sc-step__bar"><span style={ { width: `${ p }%` } } /></span>
								<span className="kevlo-sc-step__name"><GoalIcon type={ g.type } /><span>{ g.label }</span></span>
								<span className="kevlo-sc-step__amount">{ money( g.amount ) }</span>
							</li>
						);
					} ) }
				</ol>
			</>
		), goals.length > 3 ? ' is-many' : '' );
	}

	if ( style === 'compact' ) {
		const at = next ? goals.indexOf( next ) : -1;
		const p = next ? goalPercent( amount, next.amount, at > 0 ? goals[ at - 1 ].amount : 0 ) : 100;
		const others = goals.filter( ( g ) => g !== next );
		return box( 'compact', (
			<>
				<div className="kevlo-sc-compact__row">
					<GoalIcon type={ next ? next.type : 'done' } />
					<p>{ message }</p>
					{ others.length > 0 && (
						<span className="kevlo-sc-compact__toggle">
							{ /* translators: %d: how many more goals. */ sprintf( __( '+%d more', 'kevlo' ), others.length ) }
							<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
						</span>
					) }
				</div>
				<span className="kevlo-sc-compact__bar"><span style={ { width: `${ p }%` } } /></span>
			</>
		) );
	}

	// Cards: three at most, from the next goal to reach.
	const done = goals.filter( ( g ) => amount >= g.amount ).length;
	const start = Math.max( 0, Math.min( done, goals.length - 3 ) );
	return box( 'cards', (
		<>
			<p className="kevlo-sc-rewards__head">
				<span>{ message }</span>
				<span className="kevlo-sc-rewards__count">{ /* translators: 1: goals reached, 2: all goals. */ sprintf( __( '%1$d of %2$d unlocked', 'kevlo' ), done, goals.length ) }</span>
			</p>
			<ul className="kevlo-sc-cards">
				{ goals.slice( start, start + 3 ).map( ( g, i ) => {
					const p = goalPercent( amount, g.amount );
					return (
						<li key={ i } className={ goalClass( 'kevlo-sc-card', g, amount ) }>
							<span className="kevlo-sc-ring">
								<svg viewBox="0 0 44 44" width="48" height="48" aria-hidden="true">
									<circle className="kevlo-sc-ring__track" cx="22" cy="22" r="18" fill="none" />
									{ p > 0 && <circle className="kevlo-sc-ring__fill" cx="22" cy="22" r="18" fill="none" pathLength="100" strokeDasharray={ `${ p } 100` } /> }
								</svg>
								<span className="kevlo-sc-ring__icon"><GoalIcon type={ g.type } /></span>
							</span>
							<span className="kevlo-sc-card__name">{ g.label }</span>
							<span className="kevlo-sc-card__left">{ toGo( g, amount ) }</span>
						</li>
					);
				} ) }
			</ul>
		</>
	) );
}

const SAMPLE = [
	{ id: 0, name: __( 'Linen throw pillow', 'kevlo' ), price: 34, image: '' },
	{ id: 0, name: __( 'Ceramic vase', 'kevlo' ), price: 28, image: '' },
	{ id: 0, name: __( 'Scented candle', 'kevlo' ), price: 18, image: '' },
];

function Img( { item, size } ) {
	return item.image ? <img src={ item.image } alt="" width={ size } height={ size } /> : <span className="kevlo-sc-preview__noimg" style={ { width: size, height: size } } />;
}

export default function CartPreview( { settings, data } ) {
	const [ extra, setExtra ] = useState( {} );
	// Never the free gift: the real cart doesn't suggest it either.
	const giftIds = settings.gift ? ( settings.gifts || [] ).map( ( g ) => Number( g.product ) ).filter( Boolean ) : [];
	const products = ( data.preview && data.preview.length ? data.preview : SAMPLE ).filter( ( p ) => ! p.id || ! giftIds.includes( p.id ) );
	const items = products.slice( 0, 1 );
	const others = products.slice( 1 );
	const suggestions = others.slice( 0, Number( settings.suggestions_max ) || 2 );
	// Kevlo Cart Pro draws its upsell offer here, and "Frequently bought
	// together" beside the cart (which, on computers, stands in for the
	// cart's own suggestions).
	const ProUpsells = applyFilters( 'kevloCart.previewUpsells', null );
	const ProBeside = applyFilters( 'kevloCart.previewBeside', null );
	const beside = !! ProBeside && !! ProBeside.isOn?.( settings ) && others.length > 0;

	// Names, prices and photos of the gifts.
	const wanted = giftIds;
	useEffect( () => {
		const missing = wanted.filter( ( id ) => ! extra[ id ] );
		if ( ! missing.length ) {
			return;
		}
		api.get( '/lookup/products', { ids: missing } ).then( ( res ) => {
			const next = { ...extra };
			( res.items || [] ).forEach( ( p ) => {
				next[ p.id ] = p;
			} );
			setExtra( next );
		} ).catch( () => {} );
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ wanted.join( ',' ) ] );

	const subtotal = items.reduce( ( sum, i ) => sum + i.price, 0 );

	const goals = useMemo( () => {
		const list = [];
		const shipping = settings.free_mode === 'custom' ? Number( settings.free_amount ) : Number( data.auto_threshold );
		if ( settings.free_shipping && shipping > 0 ) {
			list.push( { type: 'shipping', amount: shipping, message: settings.free_message, success: settings.free_success, label: __( 'Free shipping', 'kevlo' ) } );
		}
		( settings.gift ? settings.gifts || [] : [] ).forEach( ( g ) => {
			const gift = extra[ g.product ];
			if ( gift && Number( g.amount ) > 0 ) {
				list.push( { type: 'gift', amount: Number( g.amount ), message: settings.gift_message.replace( '{product}', gift.name ), success: settings.gift_success.replace( '{product}', gift.name ), label: __( 'Free gift', 'kevlo' ) } );
			}
		} );
		( settings.discounts || [] ).forEach( ( d ) => {
			if ( Number( d.amount ) > 0 && Number( d.percent ) > 0 ) {
				list.push( { type: 'discount', amount: Number( d.amount ), message: settings.discount_message.replace( '{percent}', d.percent ), success: settings.discount_success.replace( '{percent}', d.percent ), label: sprintf( /* translators: %s: percent. */ __( '%s%% off', 'kevlo' ), d.percent ) } );
			}
		} );
		return list.sort( ( a, b ) => a.amount - b.amount );
	}, [ settings, data.auto_threshold, extra ] );

	// A marker for each goal, spaced so labels never overlap, and a bar that
	// reaches each marker when the cart reaches its amount (as in the cart:
	// KEVLO_Side_Cart_Front::positions() and fill()).
	const positions = useMemo( () => {
		const n = goals.length;
		if ( ! n ) {
			return [];
		}
		const top = goals[ n - 1 ].amount;
		const gap = Math.min( 22, 88 / n );
		const pos = goals.map( ( g ) => ( top > 0 ? ( g.amount / top ) * 100 : 100 ) );
		for ( let i = n - 2; i >= 0; i-- ) {
			pos[ i ] = Math.min( pos[ i ], pos[ i + 1 ] - gap );
		}
		for ( let i = 0; i < n; i++ ) {
			pos[ i ] = Math.min( 100, Math.max( pos[ i ], i === 0 ? gap / 2 : pos[ i - 1 ] + gap ) );
		}
		return pos;
	}, [ goals ] );
	const percent = ( () => {
		let fromAmount = 0;
		let fromPos = 0;
		for ( let i = 0; i < goals.length; i++ ) {
			const to = goals[ i ].amount;
			if ( subtotal >= to ) {
				fromAmount = to;
				fromPos = positions[ i ];
				continue;
			}
			const share = to > fromAmount ? ( subtotal - fromAmount ) / ( to - fromAmount ) : 0;
			return fromPos + share * ( positions[ i ] - fromPos );
		}
		return 100;
	} )();
	const next = goals.find( ( g ) => subtotal < g.amount );
	const goalMessage = next ? next.message.replace( '{amount}', money( next.amount - subtotal ) ) : goals.length ? goals[ goals.length - 1 ].success : '';

	const vars = {
		'--ksc-accent': settings.accent,
		'--ksc-accent-text': settings.accent_text,
		'--ksc-bg': settings.background,
		'--ksc-text': settings.text,
		'--ksc-muted': settings.muted,
		'--ksc-line': settings.border,
		'--ksc-icon-bg': settings.icon_bg,
		'--ksc-icon': settings.icon_color,
		'--ksc-count-bg': settings.count_bg,
		'--ksc-count': settings.count_text,
		'--ksc-icon-size': `${ settings.icon_size }px`,
		'--ksc-cta-height': `${ settings.cta_height }px`,
		...( settings.font ? { '--ksc-font': `"${ settings.font }", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif` } : {} ),
	};

	return (
		<div className="kevlo-sc-preview-wrap">
			<div className="kevlo-sc-preview-wrap__head">
				<strong>{ __( 'Live preview', 'kevlo' ) }</strong>
				<span className="kevlo-muted">{ __( 'Updates as you change settings. A sample cart, with your products.', 'kevlo' ) }</span>
			</div>
			<div className={ `kevlo-sc kevlo-sc--preview${ beside ? ' has-beside' : '' }` } style={ vars } aria-hidden="true" inert="">
				{ beside && (
					<div className="kevlo-sc-preview__beside">
						<ProBeside settings={ settings } products={ others.slice( 0, 3 ) } />
					</div>
				) }
				<div className="kevlo-sc-panel">
					<div className="kevlo-sc-inner">
						<header className="kevlo-sc-head">
							<h2 className="kevlo-sc-title">{ settings.title } <span className="kevlo-sc-title__count">({ items.length })</span></h2>
							<span className="kevlo-sc-close"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg></span>
						</header>

						<GoalsPreview style={ settings.goals_style } goals={ goals } subtotal={ subtotal } positions={ positions } percent={ percent } next={ next } message={ goalMessage } />

						<div className="kevlo-sc-body">
							<ul className="kevlo-sc-items">
								{ items.map( ( item, i ) => (
									<li className="kevlo-sc-item" key={ i }>
										<span className="kevlo-sc-item__img"><Img item={ item } size={ 80 } /></span>
										<div className="kevlo-sc-item__info">
											<span className="kevlo-sc-item__name">{ item.name }</span>
											<div className="kevlo-sc-item__row">
												<span className="kevlo-sc-qty"><button type="button">−</button><span>1</span><button type="button">+</button></span>
												<span className="kevlo-sc-item__price">{ money( item.price ) }</span>
											</div>
											<span className="kevlo-sc-item__links">
												<button type="button" className="kevlo-sc-item__remove">{ __( 'Remove', 'kevlo' ) }</button>
												{ settings.save_later && <button type="button" className="kevlo-sc-item__remove">{ __( 'Save for later', 'kevlo' ) }</button> }
											</span>
										</div>
									</li>
								) ) }
							</ul>

							{ ProUpsells && <ProUpsells settings={ settings } /> }

							{ settings.suggestions && ! beside && suggestions.length > 0 && (
								<section className="kevlo-sc-suggest">
									<h3>{ settings.suggestions_title }</h3>
									<ul>
										{ suggestions.map( ( s, i ) => (
											<li key={ i }>
												<span className="kevlo-sc-suggest__img"><Img item={ s } size={ 52 } /></span>
												<span className="kevlo-sc-suggest__name">{ s.name }</span>
												<span className="kevlo-sc-suggest__price">{ money( s.price ) }</span>
												<button type="button" className="kevlo-sc-suggest__add">{ __( 'Add', 'kevlo' ) }</button>
											</li>
										) ) }
									</ul>
								</section>
							) }
						</div>

						<footer className="kevlo-sc-foot">
							{ settings.coupon && (
								<div className="kevlo-sc-coupon">
									<input type="text" placeholder={ __( 'Discount code', 'kevlo' ) } readOnly />
									<button type="button">{ __( 'Apply', 'kevlo' ) }</button>
								</div>
							) }
							<p className="kevlo-sc-line kevlo-sc-line--subtotal"><span>{ __( 'Subtotal', 'kevlo' ) }</span><span>{ money( subtotal ) }</span></p>
							{ settings.shipping_estimate && (
								<div className="kevlo-sc-line kevlo-sc-line--shipping">
									<span>{ __( 'Shipping', 'kevlo' ) }<span className="kevlo-sc-ship-toggle">{ __( 'Change', 'kevlo' ) }</span></span>
									<span>{ subtotal >= ( settings.free_mode === 'custom' ? Number( settings.free_amount ) : Number( data.auto_threshold ) || Infinity ) ? __( 'Free', 'kevlo' ) : __( 'At checkout', 'kevlo' ) }</span>
								</div>
							) }
							{ settings.note && <p className="kevlo-sc-note">{ settings.note }</p> }
							<span className="kevlo-sc-cta">{ settings.checkout_text }</span>
							{ settings.secondary_link === 'continue' && <span className="kevlo-sc-view">{ settings.continue_text }</span> }
							{ settings.secondary_link === 'cart' && <span className="kevlo-sc-view">{ __( 'View cart', 'kevlo' ) }</span> }
						</footer>
					</div>
				</div>
				{ beside && <p className="kevlo-sc-preview__note">{ __( '“Frequently bought together” shows beside the cart on computers (up to 4). On phones, your suggestions show in the cart instead.', 'kevlo' ) }</p> }
				{ ( settings.button_desktop || settings.button_mobile ) && (
					<span className={ `kevlo-sc-button is-${ settings.button_position }` }>{ BAG }<span className="kevlo-sc-count">{ items.length }</span></span>
				) }
			</div>
		</div>
	);
}
