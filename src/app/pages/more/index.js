/**
 * More from Kevlo: the other Kevlo plugins, with what each does and the
 * right button for this site (Open, Activate, Get it free, See plans).
 * Shared by every Kevlo plugin's admin app; the catalog and this site's
 * status come from window.kevloApp.family.
 */
import { __ } from '@wordpress/i18n';

import config from '../../config';
import { Badge, Button, Icon, Page, PageHeader } from '../../components';
import './more.scss';

/** The gold crown beside a Pro add-on's name, as on kevlowp.com. */
function Crown() {
	return (
		<svg className="kevlo-more__crown" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
			<path fill="currentColor" d="M3 7.5l4.6 4.1L12 4l4.4 7.6L21 7.5l-1.8 11.2H4.8z" />
		</svg>
	);
}

function action( item ) {
	if ( item.status === 'active' ) {
		return { label: __( 'Open', 'kevlo' ), variant: 'secondary' };
	}
	if ( item.status === 'installed' ) {
		return { label: __( 'Activate', 'kevlo' ), variant: 'primary' };
	}
	if ( item.type === 'pro' ) {
		return { label: __( 'See plans', 'kevlo' ), variant: 'secondary', external: true };
	}
	return { label: __( 'Get it free', 'kevlo' ), variant: 'primary' };
}

function Item( { item } ) {
	const act = action( item );
	const here = { kevlo: 'kevlo', checkout: 'kevlo-checkout', cart: 'kevlo-cart', rewards: 'kevlo-rewards' }[ config.product ];
	const self = item.slug === here;

	return (
		<li className={ `kevlo-more__item is-${ item.type }` }>
			<div className="kevlo-more__head">
				<span className="kevlo-more__mark" aria-hidden="true">K</span>
				<div>
					<h2>
						{ item.name }
						{ item.type === 'pro' && <Crown /> }
					</h2>
					<p className="kevlo-muted">{ item.tagline }</p>
				</div>
			</div>
			<ul className="kevlo-more__features">
				{ item.features.map( ( f ) => (
					<li key={ f }><Icon name="check" size={ 14 } /> { f }</li>
				) ) }
			</ul>
			<div className="kevlo-more__foot">
				{ item.type === 'free' ? <Badge tone="green">{ __( 'Free', 'kevlo' ) }</Badge> : <Badge tone="purple">{ __( 'Pro', 'kevlo' ) }</Badge> }
				{ item.status === 'active' && <Badge tone="blue">{ self ? __( 'You’re here', 'kevlo' ) : __( 'Installed', 'kevlo' ) }</Badge> }
				{ item.status === 'installed' && <Badge tone="neutral">{ __( 'Installed · turned off', 'kevlo' ) }</Badge> }
				{ ! item.available && item.status === 'missing' ? (
					<span className="kevlo-muted">{ __( 'Coming soon', 'kevlo' ) }</span>
				) : (
					item.action && ! self && (
						<Button size="sm" variant={ act.variant } href={ item.action } target={ act.external ? '_blank' : undefined } rel={ act.external ? 'noopener noreferrer' : undefined }>
							{ act.label }
						</Button>
					)
				) }
			</div>
		</li>
	);
}

export default function MoreFromKevlo() {
	const items = config.family || [];
	const free = items.filter( ( i ) => i.type === 'free' );
	const pro = items.filter( ( i ) => i.type === 'pro' );

	return (
		<Page className="kevlo-more">
			<PageHeader
				title={ __( 'More from Kevlo', 'kevlo' ) }
				subtitle={ __( 'Plugins that work together to help your WooCommerce store sell more. Each one works on its own — use as many as you like.', 'kevlo' ) }
			/>
			<h2 className="kevlo-more__group">{ __( 'Free plugins', 'kevlo' ) }</h2>
			<ul className="kevlo-more__grid">{ free.map( ( item ) => <Item key={ item.slug } item={ item } /> ) }</ul>
			<h2 className="kevlo-more__group">{ __( 'Pro add-ons', 'kevlo' ) }</h2>
			<ul className="kevlo-more__grid">{ pro.map( ( item ) => <Item key={ item.slug } item={ item } /> ) }</ul>
		</Page>
	);
}
