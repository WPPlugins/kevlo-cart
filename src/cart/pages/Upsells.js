/**
 * Kevlo Cart → Settings → Upsells.
 *
 * Kevlo Cart Pro puts its own settings here through the
 * 'kevloCart.upsellsTab' filter. Without it, this tab shows what Pro adds:
 * a grayed-out picture of each Pro setting with a link to Pro. The pictures
 * are fixed examples built from plain form parts; they can't be clicked,
 * save nothing, and none of Pro's code is in this plugin.
 */
import { applyFilters } from '@wordpress/hooks';
import { __ } from '@wordpress/i18n';

import { Badge, Button, Card, Field, Icon, NumberInput, TextInput, Toggle } from '../../app/components';
import { upgradeUrl } from '../../app/pro';

/**
 * A grayed-out example with a "Get Kevlo Cart Pro" button over it.
 *
 * @param {Object} props
 * @param {string} props.title    Card title.
 * @param {string} props.text     What the feature does.
 * @param {string} props.from     Where the upgrade link came from.
 * @param {*}      props.children The example.
 */
function ProMockup( { title, text, from, children } ) {
	return (
		<Card title={ <>{ title } <Badge tone="purple">{ __( 'Pro', 'kevlo' ) }</Badge></> } subtitle={ text }>
			<div className="kevlo-sc-lock">
				<div className="kevlo-sc-lock__content" aria-hidden="true" inert="">
					{ children }
				</div>
				<div className="kevlo-sc-lock__cta">
					<Button variant="primary" href={ upgradeUrl( from ) } target="_blank" rel="noopener noreferrer" icon={ <Icon name="sparkle" size={ 16 } /> }>
						{ __( 'Get Kevlo Cart Pro', 'kevlo' ) }
					</Button>
				</div>
			</div>
		</Card>
	);
}

export default function Upsells( props ) {
	const ProTab = applyFilters( 'kevloCart.upsellsTab', null );
	if ( ProTab ) {
		return <ProTab { ...props } />;
	}

	return (
		<>
			<ProMockup
				from="cart-upsells"
				title={ __( 'Upsell offers', 'kevlo' ) }
				text={ __( '“Bought the coffee maker? Add filters for 15% off.” Kevlo Cart Pro shows a product in the cart when it holds certain products or reaches an amount, optionally at a discount, and can test two versions to see which sells more.', 'kevlo' ) }
			>
				<Toggle checked label={ __( 'Show this offer', 'kevlo' ) } />
				<Field label={ __( 'Product to offer', 'kevlo' ) }>
					{ ( id ) => <TextInput id={ id } readOnly tabIndex={ -1 } value={ __( 'Coffee filters (100 pack)', 'kevlo' ) } /> }
				</Field>
				<Field label={ __( 'Headline', 'kevlo' ) }>
					{ ( id ) => <TextInput id={ id } readOnly tabIndex={ -1 } value={ __( 'Complete your coffee maker', 'kevlo' ) } /> }
				</Field>
				<Field label={ __( 'Discount', 'kevlo' ) }>
					{ ( id ) => <NumberInput id={ id } readOnly tabIndex={ -1 } value={ 15 } suffix="%" /> }
				</Field>
				<Field label={ __( 'Show it when', 'kevlo' ) }>
					{ ( id ) => <TextInput id={ id } readOnly tabIndex={ -1 } value={ __( 'The cart has: Coffee maker', 'kevlo' ) } /> }
				</Field>
			</ProMockup>
			<ProMockup
				from="cart-together"
				title={ __( 'Frequently bought together', 'kevlo' ) }
				text={ __( 'On computers, Kevlo Cart Pro adds a column beside the cart with up to four products your customers buy with what’s in it, each added in one tap.', 'kevlo' ) }
			>
				<Toggle checked label={ __( 'Show “Frequently bought together” beside the cart', 'kevlo' ) } />
				<Field label={ __( 'Heading', 'kevlo' ) }>
					{ ( id ) => <TextInput id={ id } readOnly tabIndex={ -1 } value={ __( 'Frequently bought together', 'kevlo' ) } /> }
				</Field>
			</ProMockup>
		</>
	);
}
