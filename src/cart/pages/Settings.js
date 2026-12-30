/**
 * Kevlo Cart → Settings: when the cart opens, the free-shipping and gift goals,
 * suggestions, words and colours — plus what else Kevlo can do.
 */
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { api, useApi } from '../../app/api';
import {
	Badge,
	Button,
	Callout,
	ChoiceCards,
	ColorPresets,
	Card,
	Field,
	Icon,
	LoadError,
	LookupSelect,
	NumberInput,
	OfferConditions,
	Page,
	PageHeader,
	Select,
	Skeleton,
	Tabs,
	TextInput,
	Toggle,
	useNotices,
} from '../../app/components';
import { money } from '../../app/utils/format';
import Recommendations from './Recommendations';
import Upsells from './Upsells';
import CartPreview from './CartPreview';
import { SaveBar } from '../../checkout/pages/settings/parts';
import { OverviewSettingsCard } from '../../app/pages/overview/Switches';

function ColorField( { label, value, onChange } ) {
	return (
		<Field label={ label }>
			{ ( id ) => (
				<span className="kevlo-color-field">
					<input id={ id } type="color" value={ value } onChange={ ( e ) => onChange( e.target.value ) } />
					<TextInput value={ value } onChange={ onChange } maxLength={ 7 } aria-label={ label } />
				</span>
			) }
		</Field>
	);
}

const TABS = [
	{ id: 'general', label: __( 'General', 'kevlo' ) },
	{ id: 'goals', label: __( 'Goals & gifts', 'kevlo' ) },
	{ id: 'upsells', label: __( 'Upsells', 'kevlo' ) },
	{ id: 'design', label: __( 'Design', 'kevlo' ) },
];

/** The looks for the goals (KEVLO_Side_Cart_Settings::GOALS_STYLES). */
const GOALS_STYLES = [
	{ value: 'cards', title: __( 'Reward cards', 'kevlo' ), description: __( 'A card for each goal, with a ring that fills up. Shows up to three at a time.', 'kevlo' ) },
	{ value: 'steps', title: __( 'Step bar', 'kevlo' ), description: __( 'The next goal in words, over a bar with one step for each goal.', 'kevlo' ) },
	{ value: 'rows', title: __( 'Stacked rows', 'kevlo' ), description: __( 'Every goal in its own words, each with its own bar.', 'kevlo' ) },
	{ value: 'compact', title: __( 'Compact line', 'kevlo' ), description: __( 'One slim line for the next goal. Shoppers tap to see the others.', 'kevlo' ) },
	{ value: 'classic', title: __( 'Classic bar', 'kevlo' ), description: __( 'One bar with a marker for each goal.', 'kevlo' ) },
];

/** The tab in the address (?tab=), so a reload or a link opens it. */
function initialTab() {
	const wanted = new URLSearchParams( window.location.search ).get( 'tab' );
	return TABS.some( ( t ) => t.id === wanted ) ? wanted : 'general';
}

/** Goal steps (gifts or discounts), each edited by render( tier, update ). */
function Tiers( { tiers, onChange, blank, addLabel, render, title } ) {
	const update = ( index ) => ( patch ) => onChange( tiers.map( ( t, i ) => ( i === index ? { ...t, ...patch } : t ) ) );
	return (
		<div className="kevlo-sc-tiers">
			{ tiers.map( ( tier, index ) => (
				<div className="kevlo-sc-tier" key={ index }>
					<div className="kevlo-sc-tier__head">
						<strong>{ title ? title( index, tiers.length ) : sprintf( /* translators: %d: step number. */ __( 'Step %d', 'kevlo' ), index + 1 ) }</strong>
						<Button size="sm" variant="ghost" icon={ <Icon name="trash" size={ 14 } /> } onClick={ () => onChange( tiers.filter( ( _, i ) => i !== index ) ) }>{ __( 'Remove', 'kevlo' ) }</Button>
					</div>
					{ render( tier, update( index ) ) }
				</div>
			) ) }
			<Button size="sm" icon={ <Icon name="plus" size={ 14 } /> } onClick={ () => onChange( [ ...tiers, blank ] ) }>{ addLabel }</Button>
		</div>
	);
}

/** Cards for Kevlo plugins this store doesn't use yet. */
function Family( { data } ) {
	const cards = [];
	const kevlo = data.family.kevlo;
	const checkout = data.family[ 'kevlo-checkout' ];

	if ( kevlo && kevlo.status !== 'active' ) {
		cards.push( {
			key: 'kevlo',
			title: __( 'Win back the carts that get left behind', 'kevlo' ),
			text: __( 'About 7 in 10 carts are abandoned. Kevlo Marketing (free) emails those shoppers a friendly reminder with their cart, and shows you how much it recovered.', 'kevlo' ),
			item: kevlo,
		} );
	}
	if ( checkout && checkout.status !== 'active' ) {
		cards.push( {
			key: 'checkout',
			title: __( 'Send them to a faster checkout', 'kevlo' ),
			text: __( 'Kevlo Checkout (free) gives your cart a matching, distraction-free checkout on any device — your logo, a clear summary and trust badges.', 'kevlo' ),
			item: checkout,
		} );
	}

	return cards.map( ( card ) => (
		<Card key={ card.key } className="kevlo-sc-promo">
			<Badge tone="green">{ __( 'Free from Kevlo', 'kevlo' ) }</Badge>
			<h3>{ card.title }</h3>
			<p className="kevlo-muted">{ card.text }</p>
			{ card.item.action && (
				<Button size="sm" variant="primary" href={ card.item.action }>
					{ card.item.status === 'installed' ? __( 'Activate', 'kevlo' ) : sprintf( /* translators: %s: plugin name. */ __( 'Get %s', 'kevlo' ), card.item.name ) }
				</Button>
			) }
		</Card>
	) );
}

export default function Settings() {
	const { data, error, reload } = useApi( '/settings' );
	const { notify } = useNotices();
	const [ settings, setSettings ] = useState( null );
	const [ saved, setSaved ] = useState( '' );
	const [ busy, setBusy ] = useState( false );
	const [ saveError, setSaveError ] = useState( null );

	useEffect( () => {
		if ( data && ! settings ) {
			setSettings( data.settings );
			setSaved( JSON.stringify( data.settings ) );
		}
	}, [ data, settings ] );

	const set = ( key ) => ( value ) => setSettings( ( s ) => ( { ...s, [ key ]: value } ) );
	const [ tab, setTab ] = useState( initialTab );
	const changeTab = ( next ) => {
		setTab( next );
		const url = new URL( window.location.href );
		url.searchParams.set( 'tab', next );
		window.history.replaceState( null, '', url );
	};
	const dirty = settings && JSON.stringify( settings ) !== saved;

	const save = async () => {
		setBusy( true );
		setSaveError( null );
		try {
			const res = await api.put( '/settings', settings );
			setSettings( res.settings );
			setSaved( JSON.stringify( res.settings ) );
			notify( __( 'Cart saved', 'kevlo' ) );
		} catch ( err ) {
			setSaveError( err );
		} finally {
			setBusy( false );
		}
	};

	if ( error ) {
		return (
			<Page>
				<PageHeader title={ __( 'Kevlo Cart', 'kevlo' ) } />
				<LoadError error={ error } onRetry={ reload } />
			</Page>
		);
	}

	return (
		<Page className="kevlo-sc-admin">
			<PageHeader
				title={ __( 'Kevlo Cart', 'kevlo' ) }
				subtitle={ __( 'A slide-out cart that opens as shoppers add to cart — with a progress bar towards free shipping or a free gift, and “you may also like” suggestions.', 'kevlo' ) }
				actions={
					<>
						{ data?.shop_url && <Button variant="ghost" href={ data.shop_url } target="_blank" icon={ <Icon name="external" size={ 16 } /> }>{ __( 'View store', 'kevlo' ) }</Button> }
						<Button variant="primary" busy={ busy } disabled={ ! dirty } onClick={ save }>{ dirty ? __( 'Save changes', 'kevlo' ) : __( 'Saved', 'kevlo' ) }</Button>
					</>
				}
			/>

			{ ! settings ? (
				<Skeleton height={ 420 } radius={ 12 } />
			) : (
				<div className="kevlo-sc-admin__grid">
					<div className="kevlo-sc-admin__col">
						{ saveError && <Callout tone="error">{ saveError.message }</Callout> }
						<Tabs tabs={ TABS } active={ tab } onChange={ changeTab } />
						{ tab === 'general' && (
							<>
							<Card title={ __( 'When it opens', 'kevlo' ) }>
								<Toggle checked={ settings.enabled } onChange={ set( 'enabled' ) } label={ __( 'Use Kevlo Cart on my store', 'kevlo' ) } help={ __( 'Never shown on the cart and checkout pages themselves.', 'kevlo' ) } />
								<Toggle checked={ settings.open_on_add } onChange={ set( 'open_on_add' ) } label={ __( 'Open when something is added to the cart', 'kevlo' ) } />
								{ settings.open_on_add && (
									<Toggle
										checked={ settings.stay_on_page }
										onChange={ set( 'stay_on_page' ) }
										label={ __( 'Stay on the page instead of going to the cart page', 'kevlo' ) }
										help={ __( 'Shoppers see this cart and keep browsing, even if WooCommerce is set to go to the cart page after adding. (Kevlo Checkout’s “Skip the cart” still goes straight to checkout.)', 'kevlo' ) }
									/>
								) }
								<Toggle checked={ settings.open_from_menu } onChange={ set( 'open_from_menu' ) } label={ __( 'Open from your menu’s cart link', 'kevlo' ) } help={ __( 'Links to your cart page open the slide-out cart instead.', 'kevlo' ) } />
								<Toggle checked={ settings.button_desktop } onChange={ set( 'button_desktop' ) } label={ __( 'Floating cart button on computers', 'kevlo' ) } />
								<Toggle checked={ settings.button_mobile } onChange={ set( 'button_mobile' ) } label={ __( 'Floating cart button on phones', 'kevlo' ) } help={ __( 'Turn one off if your theme already shows a cart icon there.', 'kevlo' ) } />
								{ ( settings.button_desktop || settings.button_mobile ) && (
									<Field label={ __( 'Button position', 'kevlo' ) }>
										{ ( id ) => <Select id={ id } value={ settings.button_position } onChange={ set( 'button_position' ) } options={ [ { value: 'right', label: __( 'Bottom right', 'kevlo' ) }, { value: 'left', label: __( 'Bottom left', 'kevlo' ) } ] } /> }
									</Field>
								) }
								<Field
									label={ __( 'Your own buttons that open the cart', 'kevlo' ) }
									help={ __( 'Optional. CSS selectors, separated by commas, e.g. .header-cart, #my-cart-button. Anything with the class kevlo-cart-open already opens it.', 'kevlo' ) }
								>
									{ ( id ) => <TextInput id={ id } value={ settings.open_selector } onChange={ set( 'open_selector' ) } placeholder=".header-cart" /> }
								</Field>
							</Card>

							<Card title={ __( 'In the cart', 'kevlo' ) }>
								<Toggle checked={ settings.suggestions } onChange={ set( 'suggestions' ) } label={ __( 'Suggest products', 'kevlo' ) } help={ __( 'First the cross-sells you set on the cart’s products (Product data → Linked products), then their upsells. With none set, best sellers from the category most of the cart shares. Never something already in the cart.', 'kevlo' ) } />
								{ settings.suggestions && (
									<>
										<Field label={ __( 'Suggestions heading', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ settings.suggestions_title } onChange={ set( 'suggestions_title' ) } /> }</Field>
										<Field label={ __( 'How many to suggest', 'kevlo' ) } help={ __( '2 works best for most stores: a choice, without pushing the checkout button down.', 'kevlo' ) }>
											{ ( id ) => (
												<Select
													id={ id }
													value={ String( settings.suggestions_max ?? 2 ) }
													onChange={ ( v ) => set( 'suggestions_max' )( Number( v ) ) }
													options={ [
														{ value: '1', label: __( '1 product', 'kevlo' ) },
														{ value: '2', label: __( '2 products', 'kevlo' ) },
														{ value: '3', label: __( '3 products', 'kevlo' ) },
													] }
												/>
											) }
										</Field>
									</>
								) }
								<Toggle checked={ settings.coupon } onChange={ set( 'coupon' ) } label={ __( 'Show a discount code box', 'kevlo' ) } />
								<Toggle checked={ settings.shipping_estimate } onChange={ set( 'shipping_estimate' ) } label={ __( 'Show a shipping estimate', 'kevlo' ) } help={ __( 'Your WooCommerce shipping cost (or “Free”), and a ZIP code box to check it. What they enter carries on to checkout.', 'kevlo' ) } />
								<Toggle checked={ settings.change_options } onChange={ set( 'change_options' ) } label={ __( 'Change size, colour and other options in the cart', 'kevlo' ) } />
								<Toggle checked={ settings.save_later } onChange={ set( 'save_later' ) } label={ __( 'Save for later', 'kevlo' ) } help={ __( 'Moves an item out of the cart into “Saved for later”, kept with their account when they sign in.', 'kevlo' ) } />
								<Field label={ __( 'Heading', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ settings.title } onChange={ set( 'title' ) } /> }</Field>
								<Field label={ __( 'Checkout button', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ settings.checkout_text } onChange={ set( 'checkout_text' ) } /> }</Field>
								<Field label={ __( 'Note under the subtotal', 'kevlo' ) } help={ __( 'Leave empty to hide it.', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ settings.note } onChange={ set( 'note' ) } /> }</Field>
								<Field label={ __( 'Checkout button height', 'kevlo' ) } help={ __( '40 to 64 pixels.', 'kevlo' ) }>
									{ ( id ) => <NumberInput id={ id } value={ settings.cta_height } onChange={ ( v ) => set( 'cta_height' )( Number( v ) || 44 ) } min={ 40 } max={ 64 } suffix="px" /> }
								</Field>
								<Field label={ __( 'Link under the checkout button', 'kevlo' ) }>
									{ ( id ) => (
										<Select
											id={ id }
											value={ settings.secondary_link }
											onChange={ set( 'secondary_link' ) }
											options={ [
												{ value: 'continue', label: __( 'Continue shopping (closes the cart)', 'kevlo' ) },
												{ value: 'cart', label: __( 'View cart (goes to the cart page)', 'kevlo' ) },
												{ value: 'none', label: __( 'None', 'kevlo' ) },
											] }
										/>
									) }
								</Field>
								{ settings.secondary_link === 'continue' && (
									<Field label={ __( 'Continue shopping text', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ settings.continue_text } onChange={ set( 'continue_text' ) } /> }</Field>
								) }
							</Card>

							<Family data={ data } />
							</>
						) }
						{ tab === 'goals' && (
							<>
							<Recommendations
								intro={ __( 'Kevlo Cart looks at your orders from the last 90 days and suggests goals that nudge shoppers to add one more thing. For example, if your average order is $90, free shipping from $100 gives most shoppers a reason to spend a little more.', 'kevlo' ) }
								onApplied={ ( next ) => {
									setSettings( next );
									setSaved( JSON.stringify( next ) );
								} }
							/>


							<Card title={ __( 'How shoppers see their goals', 'kevlo' ) } subtitle={ __( 'Free shipping, gifts and discounts all show the same way. Try each one in the preview.', 'kevlo' ) }>
								<ChoiceCards
									value={ settings.goals_style || 'cards' }
									onChange={ set( 'goals_style' ) }
									columns={ 2 }
									options={ GOALS_STYLES }
								/>
							</Card>

							<Card title={ __( 'Free-shipping bar', 'kevlo' ) } subtitle={ __( 'Shows how much more they need to spend — one of the easiest ways to raise your average order.', 'kevlo' ) }>
								<Toggle checked={ settings.free_shipping } onChange={ set( 'free_shipping' ) } label={ __( 'Show the free-shipping bar', 'kevlo' ) } />
								{ settings.free_shipping && (
									<>
										<Field label={ __( 'Free shipping starts at', 'kevlo' ) }>
											{ ( id ) => (
												<Select
													id={ id }
													value={ settings.free_mode }
													onChange={ set( 'free_mode' ) }
													options={ [
														{ value: 'auto', label: data.auto_threshold > 0 ? sprintf( /* translators: %s: amount. */ __( 'My WooCommerce setting (%s)', 'kevlo' ), money( data.auto_threshold ) ) : __( 'My WooCommerce setting (none set yet)', 'kevlo' ) },
														{ value: 'custom', label: __( 'An amount I choose', 'kevlo' ) },
													] }
												/>
											) }
										</Field>
										{ settings.free_mode === 'auto' && ! ( data.auto_threshold > 0 ) && (
											<Callout tone="info">{ __( 'Add a “Free shipping” method with a minimum order amount under WooCommerce → Settings → Shipping, or choose an amount here.', 'kevlo' ) }</Callout>
										) }
										{ settings.free_mode === 'custom' && (
											<Field label={ __( 'Amount', 'kevlo' ) } help={ __( 'Only changes the bar: set up the free shipping itself in WooCommerce.', 'kevlo' ) }>
												{ ( id ) => <NumberInput id={ id } value={ settings.free_amount } onChange={ set( 'free_amount' ) } min={ 0 } step="0.01" /> }
											</Field>
										) }
										<Field label={ __( 'Message', 'kevlo' ) } help={ __( '{amount} becomes what’s left to spend.', 'kevlo' ) }>
											{ ( id ) => <TextInput id={ id } value={ settings.free_message } onChange={ set( 'free_message' ) } /> }
										</Field>
										<Field label={ __( 'When they’ve got it', 'kevlo' ) }>
											{ ( id ) => <TextInput id={ id } value={ settings.free_success } onChange={ set( 'free_success' ) } /> }
										</Field>
									</>
								) }
							</Card>

							<Card title={ __( 'Free gift', 'kevlo' ) } subtitle={ __( '“Spend $100, get a free tote bag”, or “Buy the camera, get a free strap.” The gift goes into their cart at no cost once they qualify. A gift with an amount shows as a goal on the progress bar.', 'kevlo' ) }>
								<Toggle
									checked={ settings.gift }
									onChange={ ( on ) => {
										set( 'gift' )( on );
										// Switching it on opens the first gift, ready to fill in.
										if ( on && ! ( settings.gifts || [] ).length ) {
											set( 'gifts' )( [ { product: 0, amount: 100, quantity: 1 } ] );
										}
									} }
									label={ __( 'Give a free gift', 'kevlo' ) }
								/>
								{ settings.gift && (
									<>
										<Tiers
											tiers={ settings.gifts || [] }
											onChange={ set( 'gifts' ) }
											blank={ { product: 0, amount: settings.gifts?.length ? Number( settings.gifts[ settings.gifts.length - 1 ].amount ) + 50 : 100 } }
											addLabel={ __( 'Add another gift', 'kevlo' ) }
											title={ ( index, count ) => ( count === 1 ? __( 'Your free gift', 'kevlo' ) : sprintf( /* translators: %d: gift number. */ __( 'Free gift %d', 'kevlo' ), index + 1 ) ) }
											render={ ( tier, update ) => (
												<>
													<Field label={ __( 'Gift', 'kevlo' ) } help={ __( 'Pick one size or colour (e.g. “T-shirt – Medium”) to give everyone exactly that one, or the whole product to let shoppers choose their size or colour in the cart.', 'kevlo' ) }>
														{ () => (
															<LookupSelect
																lookup="any_products"
																multiple={ false }
																value={ tier.product || '' }
																onChange={ ( id ) => update( { product: id ? Number( id ) : 0 } ) }
																placeholder={ __( 'Search products…', 'kevlo' ) }
															/>
														) }
													</Field>
													<Field label={ __( 'Or let them choose from', 'kevlo' ) } help={ __( 'Optional: more products to pick from. Shoppers tap the one they want in the cart.', 'kevlo' ) }>
														{ () => (
															<LookupSelect
																lookup="any_products"
																value={ tier.choices || [] }
																onChange={ ( ids ) => update( { choices: ( ids || [] ).map( Number ).filter( ( id ) => id !== Number( tier.product ) ) } ) }
																placeholder={ __( 'Just the one gift', 'kevlo' ) }
															/>
														) }
													</Field>
													<Field label={ __( 'How many', 'kevlo' ) } className="kevlo-sc-tier__qty">
														{ ( id ) => <NumberInput id={ id } value={ tier.quantity || 1 } onChange={ ( v ) => update( { quantity: Math.max( 1, Number( v ) || 1 ) } ) } min={ 1 } /> }
													</Field>
													<Field label={ __( 'When the cart reaches', 'kevlo' ) } help={ __( 'The gift shows on the progress bar at this amount. Leave 0 to use only the conditions below.', 'kevlo' ) }>
														{ ( id ) => <NumberInput id={ id } value={ tier.amount } onChange={ ( v ) => update( { amount: Number( v ) || 0 } ) } min={ 0 } step="0.01" /> }
													</Field>
													<Toggle
														checked={ !! tier.once }
														onChange={ ( once ) => update( { once } ) }
														label={ __( 'Once per customer', 'kevlo' ) }
														help={ __( 'Customers who got it before won’t get it again.', 'kevlo' ) }
													/>
													<OfferConditions offer={ tier } onChange={ update } title={ __( 'And only when the cart matches', 'kevlo' ) } />
													{ tier.product > 0 && ! ( Number( tier.amount ) > 0 ) && ! tier.products?.length && ! tier.rules?.rules?.length && (
														<Callout tone="warning">{ __( 'Set an amount, add a condition, or both, so Kevlo knows when to give it.', 'kevlo' ) }</Callout>
													) }
												</>
											) }
										/>
										{ ( settings.gifts || [] ).length > 1 && (
											<Field label={ __( 'When a cart qualifies for more than one', 'kevlo' ) }>
												{ ( id ) => (
													<Select
														id={ id }
														value={ settings.gift_mode || 'all' }
														onChange={ set( 'gift_mode' ) }
														options={ [
															{ value: 'all', label: __( 'Give them all', 'kevlo' ) },
															{ value: 'best', label: __( 'Give only the best one (the highest amount reached)', 'kevlo' ) },
														] }
													/>
												) }
											</Field>
										) }
										<Field label={ __( 'Message', 'kevlo' ) } help={ __( '{amount} becomes what’s left to spend, {product} the gift’s name.', 'kevlo' ) }>
											{ ( id ) => <TextInput id={ id } value={ settings.gift_message } onChange={ set( 'gift_message' ) } /> }
										</Field>
										<Field label={ __( 'When they’ve got it', 'kevlo' ) }>
											{ ( id ) => <TextInput id={ id } value={ settings.gift_success } onChange={ set( 'gift_success' ) } /> }
										</Field>
										{ ! ( settings.gifts || [] ).some( ( g ) => g.product ) && <Callout tone="info">{ __( 'Choose the product to give away.', 'kevlo' ) }</Callout> }
									</>
								) }
							</Card>

							<Card title={ __( 'Spend more, save more', 'kevlo' ) } subtitle={ __( '“Spend $100, get 10% off.” Add as many steps as you like on the same progress bar; the highest one reached comes off automatically, as its own line on the order. No coupon to type.', 'kevlo' ) }>
								<Tiers
									tiers={ settings.discounts || [] }
									onChange={ set( 'discounts' ) }
									blank={ { percent: 10, amount: settings.discounts?.length ? Number( settings.discounts[ settings.discounts.length - 1 ].amount ) + 50 : 100 } }
									addLabel={ settings.discounts?.length ? __( 'Add another step', 'kevlo' ) : __( 'Add a discount goal', 'kevlo' ) }
									render={ ( tier, update ) => (
										<div className="kevlo-sc-tier__row">
											<Field label={ __( 'When the cart reaches', 'kevlo' ) }>
												{ ( id ) => <NumberInput id={ id } value={ tier.amount } onChange={ ( v ) => update( { amount: Number( v ) || 0 } ) } min={ 0 } step="0.01" /> }
											</Field>
											<Field label={ __( 'Take off', 'kevlo' ) }>
												{ ( id ) => <NumberInput id={ id } value={ tier.percent } onChange={ ( v ) => update( { percent: Number( v ) || 0 } ) } min={ 1 } max={ 100 } suffix="%" /> }
											</Field>
										</div>
									) }
								/>
								{ ( settings.discounts || [] ).length > 0 && (
									<>
										<Field label={ __( 'Message', 'kevlo' ) } help={ __( '{amount} becomes what’s left to spend, {percent} the discount.', 'kevlo' ) }>
											{ ( id ) => <TextInput id={ id } value={ settings.discount_message } onChange={ set( 'discount_message' ) } /> }
										</Field>
										<Field label={ __( 'When they’ve got it', 'kevlo' ) }>
											{ ( id ) => <TextInput id={ id } value={ settings.discount_success } onChange={ set( 'discount_success' ) } /> }
										</Field>
									</>
								) }
							</Card>
							</>
						) }
						{ tab === 'upsells' && (
							<>
							<Upsells
								settings={ settings }
								set={ set }
								onSaved={ ( next ) => {
									setSettings( next );
									setSaved( JSON.stringify( next ) );
								} }
							/>
							</>
						) }
						{ tab === 'design' && (
							<>
							<Card title={ __( 'Look', 'kevlo' ) }>
								<ColorPresets
									accent={ settings.accent }
									matchFont
									onPick={ ( picked ) => {
										set( 'accent' )( picked.accent );
										set( 'accent_text' )( picked.accent_text );
										set( 'icon_bg' )( picked.accent );
										set( 'icon_color' )( picked.accent_text );
										if ( picked.font ) {
											set( 'font' )( picked.font );
										}
									} }
								/>
								<div className="kevlo-form-colors">
									<ColorField label={ __( 'Buttons and bar', 'kevlo' ) } value={ settings.accent } onChange={ set( 'accent' ) } />
									<ColorField label={ __( 'Button text', 'kevlo' ) } value={ settings.accent_text } onChange={ set( 'accent_text' ) } />
									<ColorField label={ __( 'Background', 'kevlo' ) } value={ settings.background } onChange={ set( 'background' ) } />
									<ColorField label={ __( 'Text', 'kevlo' ) } value={ settings.text } onChange={ set( 'text' ) } />
									<ColorField label={ __( 'Secondary text', 'kevlo' ) } value={ settings.muted } onChange={ set( 'muted' ) } />
									<ColorField label={ __( 'Borders', 'kevlo' ) } value={ settings.border } onChange={ set( 'border' ) } />
								</div>
								<Field label={ __( 'Width on computers', 'kevlo' ) } help={ __( 'Phones always use the full screen.', 'kevlo' ) }>
									{ ( id ) => <NumberInput id={ id } value={ settings.width } onChange={ set( 'width' ) } min={ 320 } max={ 560 } suffix="px" /> }
								</Field>
								<Field label={ __( 'Font', 'kevlo' ) } help={ __( 'Optional: a font your site already loads, e.g. Poppins. Empty uses a clear system font.', 'kevlo' ) }>
									{ ( id ) => <TextInput id={ id } value={ settings.font } onChange={ set( 'font' ) } placeholder={ __( 'System font', 'kevlo' ) } /> }
								</Field>
							</Card>

							<Card title={ __( 'Floating cart button', 'kevlo' ) }>
								<div className="kevlo-form-colors">
									<ColorField label={ __( 'Icon background', 'kevlo' ) } value={ settings.icon_bg } onChange={ set( 'icon_bg' ) } />
									<ColorField label={ __( 'Icon', 'kevlo' ) } value={ settings.icon_color } onChange={ set( 'icon_color' ) } />
									<ColorField label={ __( 'Count background', 'kevlo' ) } value={ settings.count_bg } onChange={ set( 'count_bg' ) } />
									<ColorField label={ __( 'Count text', 'kevlo' ) } value={ settings.count_text } onChange={ set( 'count_text' ) } />
								</div>
								<Field label={ __( 'Size', 'kevlo' ) }>
									{ ( id ) => <NumberInput id={ id } value={ settings.icon_size } onChange={ set( 'icon_size' ) } min={ 40 } max={ 80 } suffix="px" /> }
								</Field>
							</Card>
							</>
						) }
					</div>

					<div className="kevlo-sc-admin__col kevlo-sc-admin__col--preview">
						<CartPreview settings={ settings } data={ data } />
					</div>
				</div>
			) }
			{ settings && <div className="kevlo-sc-admin__overview"><OverviewSettingsCard /></div> }
			{ settings && (
				<SaveBar
					dirty={ dirty }
					busy={ busy }
					onSave={ save }
					onDiscard={ () => setSettings( JSON.parse( saved ) ) }
				/>
			) }
		</Page>
	);
}
