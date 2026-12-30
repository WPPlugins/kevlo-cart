/**
 * Kevlo Marketing Pro: what it adds, for the free plugin's upgrade prompts.
 *
 *   isPro()                       Pro is active.
 *   hasFeature( 'ai_writer' )     An add-on switched a feature on.
 *   <ProBadge />                  Small "Pro" label.
 *   const upgrade = useUpgrade(); upgrade( 'ai_writer' ) opens the dialog.
 *   <UpgradeHost />               Rendered once by the app.
 *
 * The lists below only name and describe Pro's triggers, steps and recipes
 * so stores can see what exists; the features themselves live in Kevlo Marketing Pro.
 */
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import config from './config';
import { Button, IconButton } from './components/Button';
import { Icon } from './components/Icon';
import { Modal } from './components/Overlay';

export const isPro = () => !! config.pro;
export const hasFeature = ( feature ) => !! ( config.features && config.features[ feature ] );

/**
 * Upgrade link, tagged with where it came from.
 *
 * @param {string} from Feature or screen id.
 * @return {string} URL.
 */
export function upgradeUrl( from = '' ) {
	const base = config.upgradeUrl || 'https://kevlowp.com/pricing/';
	return from ? base.replace( /utm_content=[^&]*/, '' ).replace( /[?&]$/, '' ) + ( base.includes( '?' ) ? '&' : '?' ) + 'utm_content=' + encodeURIComponent( from ) : base;
}

export function ProBadge( { className = '' } ) {
	return <span className={ `kevlo-pro-badge ${ className }` }>{ __( 'Pro', 'kevlo' ) }</span>;
}

const INSIGHT_SNOOZE = 30 * 24 * 60 * 60 * 1000;

/**
 * A card that shows, with the store's own numbers, where Pro would help.
 * Free edition only. Closing it hides it on this browser for 30 days.
 *
 * @param {Object}  props
 * @param {string}  props.id    Card id (for closing it) and upgrade pitch.
 * @param {string}  props.icon  Icon.
 * @param {string}  props.title What the numbers show.
 * @param {string}  props.text  What Pro would do about it.
 * @param {boolean} props.show  Whether there's something worth saying.
 */
export function ProInsight( { id, icon = 'sparkle', title, text, show } ) {
	const key = `kevlo_insight_${ id }`;
	const [ hidden, setHidden ] = useState( () => {
		try {
			return Date.now() - Number( window.localStorage.getItem( key ) || 0 ) < INSIGHT_SNOOZE;
		} catch ( e ) {
			return false;
		}
	} );
	const upgrade = useUpgrade();

	if ( isPro() || ! show || hidden ) {
		return null;
	}

	const close = () => {
		try {
			window.localStorage.setItem( key, String( Date.now() ) );
		} catch ( e ) {}
		setHidden( true );
	};

	return (
		<div className="kevlo-pro-insight">
			<span className="kevlo-pro-insight__icon"><Icon name={ icon } size={ 18 } /></span>
			<div className="kevlo-pro-insight__body">
				<strong>{ title }</strong>
				<p>{ text }</p>
			</div>
			<div className="kevlo-pro-insight__actions">
				<Button size="sm" variant="secondary" onClick={ () => upgrade( id ) }>
					{ __( 'See how Pro helps', 'kevlo' ) }
				</Button>
				<IconButton label={ __( 'Hide for now', 'kevlo' ) } icon={ <Icon name="close" size={ 16 } /> } onClick={ close } />
			</div>
		</div>
	);
}

/** What each prompt says. */
const PITCHES = {
	default: {
		title: __( 'That’s part of Kevlo Marketing Pro', 'kevlo' ),
		text: __( 'Kevlo Marketing Pro adds text messages, WhatsApp and Facebook, every automation trigger with branching, Write with AI, advanced pop-ups and more form plugins.', 'kevlo' ),
	},
	automations: {
		title: __( 'More automations with Kevlo Marketing Pro', 'kevlo' ),
		text: __( 'Kevlo includes abandoned cart recovery. Pro adds every other trigger (orders, sign-ups, birthdays, win-back, reviews, webhooks…), if/else and A/B branches, texts and WhatsApp in your flows, and ready-made recipes.', 'kevlo' ),
	},
	channels: {
		title: __( 'Text messages, WhatsApp and Facebook with Kevlo Marketing Pro', 'kevlo' ),
		text: __( 'Talk to customers on SMS, WhatsApp and Facebook Messenger from the same inbox, and use them in campaigns and automations.', 'kevlo' ),
	},
	ai_writer: {
		title: __( 'Write with AI is part of Kevlo Marketing Pro', 'kevlo' ),
		text: __( 'Describe the email you want, paste Kevlo’s ready-made prompt into ChatGPT, Claude or Gemini, and import a finished, on-brand email in one click — or, with the AI connector, just ask your AI and the email arrives as a draft.', 'kevlo' ),
	},
	forms: {
		title: __( 'Advanced pop-ups with Kevlo Marketing Pro', 'kevlo' ),
		text: __( 'Slide-ins and bars, exit-intent and scroll triggers, and showing each form only on the pages, devices and visitors you choose.', 'kevlo' ),
	},
	sms_carts: {
		title: __( 'Text reminders for abandoned carts with Kevlo Marketing Pro', 'kevlo' ),
		text: __( 'Pro’s abandoned cart recipe adds a short text the next day, with a link straight back to their cart, for shoppers who agreed to texts at checkout. Send through Twilio, Vonage, Plivo, Telnyx or any SMS API, and see replies in the same inbox.', 'kevlo' ),
	},
	winback: {
		title: __( 'Win back past customers with Kevlo Marketing Pro', 'kevlo' ),
		text: __( 'Pro’s win-back recipe writes to customers who haven’t ordered in 90 days with a “we miss you” email and 15% off, then a text a week later. It’s checked every morning, stops the moment they order, and never writes to anyone more than once every 90 days.', 'kevlo' ),
	},
	form_fields: {
		title: __( 'Smarter forms with Kevlo Marketing Pro', 'kevlo' ),
		text: __( 'Show a field only when another answer matches, split long forms into steps with a progress bar, and let visitors upload pictures and documents.', 'kevlo' ),
	},
	form_plugins: {
		title: __( 'Connect more form plugins with Kevlo Marketing Pro', 'kevlo' ),
		text: __( 'Kevlo connects Contact Form 7 and WPForms. Pro adds Gravity Forms, Fluent Forms, Elementor Pro, Ninja Forms and Formidable Forms.', 'kevlo' ),
	},
};

/** Kevlo Checkout's screens pitch Kevlo Checkout Pro instead. */
const CHECKOUT_PITCHES = {
	default: {
		title: __( 'That’s part of Kevlo Checkout Pro', 'kevlo' ),
		text: __( 'Kevlo Checkout Pro adds a multi-step layout, order bumps, address autocomplete, a custom thank-you page and advanced checkout fields.', 'kevlo' ),
	},
	checkout_layouts: {
		title: __( 'More layouts with Kevlo Checkout Pro', 'kevlo' ),
		text: __( 'Switch to a multi-step checkout (information, shipping, payment) — easier on phones for stores with longer forms — and get more design options.', 'kevlo' ),
	},
	checkout_bumps: {
		title: __( 'Order bumps with Kevlo Checkout Pro', 'kevlo' ),
		text: __( 'Offer a matching product right in the order summary — one tick adds it, at a discount if you like. A simple way to raise your average order.', 'kevlo' ),
	},
	checkout_autocomplete: {
		title: __( 'Address autocomplete with Kevlo Checkout Pro', 'kevlo' ),
		text: __( 'Shoppers type the start of their address and pick it from a list — fewer typos, fewer failed deliveries, a faster checkout.', 'kevlo' ),
	},
	checkout_thankyou: {
		title: __( 'A custom thank-you page with Kevlo Checkout Pro', 'kevlo' ),
		text: __( 'Show the order with a map, what happens next, and an offer for their next order on a thank-you page that matches your checkout.', 'kevlo' ),
	},
	checkout_fields: {
		title: __( 'Advanced checkout fields with Kevlo Checkout Pro', 'kevlo' ),
		text: __( 'Show questions only when they apply, add number, email, phone, date and multi-pick fields, and relabel, require or hide WooCommerce’s own checkout fields.', 'kevlo' ),
	},
};

/** Kevlo Rewards' screens pitch Kevlo Rewards Pro. */
const REWARDS_PITCHES = {
	default: {
		title: __( 'That’s part of Kevlo Rewards Pro', 'kevlo' ),
		text: __( 'Kevlo Rewards Pro adds VIP tiers, birthday points, bonus-points days and points that expire — plus recommendations for each from your own data.', 'kevlo' ),
	},
	rewards_tiers: {
		title: __( 'VIP tiers with Kevlo Rewards Pro', 'kevlo' ),
		text: __( 'Bronze, Silver, Gold: customers move up by what they spend, earn more points in higher tiers, and see a progress bar to the next one. Kevlo suggests where to set each tier from your own orders.', 'kevlo' ),
	},
	rewards_birthday: {
		title: __( 'Birthday points with Kevlo Rewards Pro', 'kevlo' ),
		text: __( 'Members add their birthday in My Account and get points every year on the day, with a short birthday email.', 'kevlo' ),
	},
	rewards_bonus: {
		title: __( 'Bonus-points days with Kevlo Rewards Pro', 'kevlo' ),
		text: __( '“Double points this weekend”: pick the days and the multiplier. Cart and checkout tell shoppers, so a sale feels even better.', 'kevlo' ),
	},
	rewards_expiry: {
		title: __( 'Points that expire with Kevlo Rewards Pro', 'kevlo' ),
		text: __( 'Points expire after a stretch with no activity, with a reminder email two weeks before — a friendly reason to come back. Nobody loses points for 30 days after you switch it on.', 'kevlo' ),
	},
};

/** Each product's prompts, and what its upgrade button says. */
const PRODUCTS = {
	checkout: { pitches: CHECKOUT_PITCHES, name: 'Kevlo Checkout Pro', base: 'Kevlo Checkout' },
	rewards: { pitches: REWARDS_PITCHES, name: 'Kevlo Rewards Pro', base: 'Kevlo Rewards' },
};

const product = () => PRODUCTS[ config.product ] || null;

let openUpgrade = () => {};

/**
 * Open the upgrade dialog from anywhere.
 *
 * @return {Function} ( pitch ) => void
 */
export function useUpgrade() {
	return ( pitch ) => openUpgrade( pitch );
}

/** The upgrade dialog. Render once, near the app root. */
export function UpgradeHost() {
	const [ pitch, setPitch ] = useState( null );

	useEffect( () => {
		const list = product() ? product().pitches : PITCHES;
		openUpgrade = ( id ) => setPitch( list[ id ] ? id : 'default' );
		return () => {
			openUpgrade = () => {};
		};
	}, [] );

	if ( ! pitch ) {
		return null;
	}

	const addon = product();
	const { title, text } = ( addon ? addon.pitches : PITCHES )[ pitch ];
	const name = addon ? addon.name : 'Kevlo Marketing Pro';
	const lapsed = !! config.proLapsed;

	return (
		<Modal
			open
			onClose={ () => setPitch( null ) }
			title={ title }
			footer={
				<>
					<Button variant="ghost" onClick={ () => setPitch( null ) }>
						{ __( 'Not now', 'kevlo' ) }
					</Button>
					<Button variant="primary" href={ lapsed ? config.upgradeUrl : upgradeUrl( pitch ) } target="_blank" rel="noopener noreferrer" icon={ <Icon name="sparkle" size={ 16 } /> }>
						{ lapsed
							? sprintf( /* translators: %s: product. */ __( 'Renew %s', 'kevlo' ), name )
							: sprintf( /* translators: %s: product. */ __( 'See %s plans', 'kevlo' ), name ) }
					</Button>
				</>
			}
		>
			{ lapsed && (
				<p className="kevlo-upgrade__text"><strong>
					{ sprintf( /* translators: %s: product. */ __( 'Your %s license has lapsed, so its features are switched off. Renew and they come straight back — everything you set up is saved.', 'kevlo' ), name ) }
				</strong></p>
			) }
			<p className="kevlo-upgrade__text">{ text }</p>
			{ ! lapsed && <ul className="kevlo-upgrade__list">
				<li>{ addon ? __( 'Everything you set up stays as it is', 'kevlo' ) : __( 'Everything you set up in Kevlo stays as it is', 'kevlo' ) }</li>
				<li>{ addon
					? sprintf( /* translators: %s: free plugin. */ __( 'Install Pro alongside %s, no migration', 'kevlo' ), addon.base )
					: __( 'Install Kevlo Marketing Pro alongside Kevlo, no migration', 'kevlo' ) }</li>
				<li>{ __( 'Your price is locked while you stay subscribed', 'kevlo' ) }</li>
				<li>{ __( '14-day money-back guarantee', 'kevlo' ) }</li>
			</ul> }
		</Modal>
	);
}

/*
 * Generated from Kevlo Marketing Pro's registries (labels and descriptions only).
 */
export const PRO_TRIGGERS = [
	{ id: "order.created", label: __( "Order placed", 'kevlo' ), group: __( "Orders", 'kevlo' ), description: __( "Starts as soon as a customer places an order, before payment is confirmed.", 'kevlo' ), icon: "cart" },
	{ id: "order.paid", label: __( "Order paid", 'kevlo' ), group: __( "Orders", 'kevlo' ), description: __( "Starts once an order is paid (processing or completed). Each order counts once, even if its status changes again later.", 'kevlo' ), icon: "money" },
	{ id: "order.status_changed", label: __( "Order status changes", 'kevlo' ), group: __( "Orders", 'kevlo' ), description: __( "Starts when an order moves into (or out of) the statuses you pick — great for order updates. Each order and status combination counts once.", 'kevlo' ), icon: "refresh" },
	{ id: "order.completed", label: __( "Order completed", 'kevlo' ), group: __( "Orders", 'kevlo' ), description: __( "Starts when an order is marked completed (usually shipped or delivered). If the same order is completed again later, it does not start twice.", 'kevlo' ), icon: "check" },
	{ id: "order.refunded", label: __( "Order refunded", 'kevlo' ), group: __( "Orders", 'kevlo' ), description: __( "Starts when an order is fully or partly refunded.", 'kevlo' ), icon: "undo" },
	{ id: "order.awaiting_payment", label: __( "Order awaiting payment", 'kevlo' ), group: __( "Orders", 'kevlo' ), description: __( "Starts when an order is still pending payment or on hold 15 minutes after it was placed — bank transfers, cheques, or a payment page they never finished. Each order counts once.", 'kevlo' ), icon: "clock" },
	{ id: "order.cancelled", label: __( "Order cancelled or payment failed", 'kevlo' ), group: __( "Orders", 'kevlo' ), description: __( "Starts when an order is cancelled or its payment fails — ideal for recovering failed payments.", 'kevlo' ), icon: "warning" },
	{ id: "customer.first_order", label: __( "First order", 'kevlo' ), group: __( "Customers", 'kevlo' ), description: __( "Starts when someone pays for their very first order — welcome them as a customer.", 'kevlo' ), icon: "star" },
	{ id: "customer.repeat_order", label: __( "Repeat order", 'kevlo' ), group: __( "Customers", 'kevlo' ), description: __( "Starts when a returning customer pays for another order. Optionally pick their 2nd, 3rd… order.", 'kevlo' ), icon: "repeat" },
	{ id: "customer.ltv_reached", label: __( "Lifetime spend reaches an amount", 'kevlo' ), group: __( "Customers", 'kevlo' ), description: __( "Starts the moment a customer's total spend crosses the amount you set — perfect for VIP programmes. Happens once per amount.", 'kevlo' ), icon: "crown" },
	{ id: "contact.created", label: __( "New contact", 'kevlo' ), group: __( "Contacts", 'kevlo' ), description: __( "Starts when a new contact is added — from an order, a chat, a message, an import or by hand.", 'kevlo' ), icon: "user-add" },
	{ id: "customer.registered", label: __( "Account created", 'kevlo' ), group: __( "Contacts", 'kevlo' ), description: __( "Starts when someone creates an account on your store.", 'kevlo' ), icon: "user" },
	{ id: "tag.added", label: __( "Tag added", 'kevlo' ), group: __( "Contacts", 'kevlo' ), description: __( "Starts when one of the tags you pick is added to a contact.", 'kevlo' ), icon: "tag" },
	{ id: "message.received", label: __( "Message received", 'kevlo' ), group: __( "Engagement", 'kevlo' ), description: __( "Starts when a customer messages you, optionally only when it contains certain keywords (for example \"DEALS\").", 'kevlo' ), icon: "chat" },
	{ id: "review.submitted", label: __( "Review submitted", 'kevlo' ), group: __( "Engagement", 'kevlo' ), description: __( "Starts when a customer reviews a product. Filter by star rating to thank happy customers or rescue unhappy ones.", 'kevlo' ), icon: "star" },
	{ id: "link.clicked", label: __( "Link clicked", 'kevlo' ), group: __( "Engagement", 'kevlo' ), description: __( "Starts when a contact clicks a link in one of your messages, optionally only links containing certain text.", 'kevlo' ), icon: "link" },
	{ id: "winback", label: __( "Customer hasn't ordered in a while", 'kevlo' ), group: __( "Dates", 'kevlo' ), description: __( "Checked every morning. Starts when it has been a number of days since a customer's last order — win them back before they forget you.", 'kevlo' ), icon: "clock" },
	{ id: "reorder_due", label: __( "Due to reorder", 'kevlo' ), group: __( "Dates", 'kevlo' ), description: __( "Checked every morning. Starts shortly before a customer usually reorders — based on their own buying rhythm, overall or per product.", 'kevlo' ), icon: "refresh" },
	{ id: "birthday", label: __( "Birthday", 'kevlo' ), group: __( "Dates", 'kevlo' ), description: __( "Checked every morning. Starts on (or a few days before) a contact's birthday, once a year.", 'kevlo' ), icon: "gift" },
	{ id: "first_order_anniversary", label: __( "Customer anniversary", 'kevlo' ), group: __( "Dates", 'kevlo' ), description: __( "Checked every morning. Starts on the anniversary of a customer's first order, once a year.", 'kevlo' ), icon: "calendar" },
	{ id: "manual", label: __( "Added manually", 'kevlo' ), group: __( "Other", 'kevlo' ), description: __( "Only starts when you add contacts yourself — from a contact, a bulk action or a segment.", 'kevlo' ), icon: "hand" },
	{ id: "webhook", label: __( "Incoming webhook", 'kevlo' ), group: __( "Other", 'kevlo' ), description: __( "Starts when another app sends data to this automation's secret URL (Zapier, a form plugin, your own code). Send JSON with an email or phone.", 'kevlo' ), icon: "webhook" },
	{ id: "form.submitted", label: __( "Form submitted", 'kevlo' ), group: __( "Contacts", 'kevlo' ), description: __( "Starts when someone fills in a Kevlo form or pop-up, or a form from Contact Form 7, WPForms and the other connected form plugins.", 'kevlo' ), icon: "form" },
];

export const PRO_STEPS = [
	{ id: "send_sms", label: __( "Send SMS", 'kevlo' ), group: "Messages", description: __( "Send a text message. Marketing texts only go to contacts who opted in to SMS.", 'kevlo' ), icon: "sms" },
	{ id: "send_whatsapp", label: __( "Send WhatsApp", 'kevlo' ), group: "Messages", description: __( "Send a WhatsApp message using an approved template. Free text is only allowed as a reply within 24 hours of the customer's last message.", 'kevlo' ), icon: "whatsapp" },
	{ id: "wait_for_event", label: __( "Wait for something to happen", 'kevlo' ), group: "Timing", description: __( "Wait until the contact does something (opens an email, places an order…) or the time runs out, then go down the Yes or No path.", 'kevlo' ), icon: "hourglass" },
	{ id: "condition", label: __( "If / else", 'kevlo' ), group: "Logic", description: __( "Check something about the contact, the order or the cart and send them down the Yes or No path.", 'kevlo' ), icon: "branch" },
	{ id: "split", label: __( "A/B split", 'kevlo' ), group: "Logic", description: __( "Randomly split contacts between paths to test what works best. Each contact always stays on the same path.", 'kevlo' ), icon: "split" },
	{ id: "update_contact", label: __( "Update contact", 'kevlo' ), group: "Contact", description: __( "Change a field on the contact's profile. The value can use merge tags.", 'kevlo' ), icon: "user" },
	{ id: "notify_team", label: __( "Notify the team", 'kevlo' ), group: "Advanced", description: __( "Email your team (and optionally leave a note in the customer's inbox thread).", 'kevlo' ), icon: "bell" },
	{ id: "add_note", label: __( "Add inbox note", 'kevlo' ), group: "Advanced", description: __( "Leave an internal note on the contact's inbox thread. Customers never see notes.", 'kevlo' ), icon: "note" },
	{ id: "assign_conversation", label: __( "Assign conversation", 'kevlo' ), group: "Advanced", description: __( "Assign the contact's inbox thread to a team member.", 'kevlo' ), icon: "user-check" },
	{ id: "webhook", label: __( "Send webhook", 'kevlo' ), group: "Advanced", description: __( "POST the contact and order details as JSON to another app. Requests are signed so the receiver can verify they came from your store.", 'kevlo' ), icon: "webhook" },
];

export const PRO_RECIPES = [
	{ id: "welcome_series", trigger_type: "consent.subscribed", name: __( "Welcome series", 'kevlo' ), description: __( "Greet new subscribers with a 10% welcome coupon, tell your story, and send a friendly reminder before the coupon runs out. Stops as soon as they buy.", 'kevlo' ), category: __( "Welcome & onboard", 'kevlo' ), icon: "mail", highlights: [ __( "3 emails", 'kevlo' ), __( "10% welcome coupon", 'kevlo' ), __( "Stops when they buy", 'kevlo' ) ] },
	{ id: "post_purchase", trigger_type: "order.paid", name: __( "Post-purchase thank-you", 'kevlo' ), description: __( "Send a personal thank-you an hour after every paid order. If they order again before it goes out, it restarts for the newest order, so they only ever get one.", 'kevlo' ), category: __( "Grow loyalty", 'kevlo' ), icon: "heart", highlights: [ __( "1 email", 'kevlo' ), __( "Restarts on a newer order", 'kevlo' ) ] },
	{ id: "review_request", trigger_type: "order.completed", name: __( "Review request", 'kevlo' ), description: __( "A week after each order is completed, ask how it's going, with one button to a page where they rate every product in the order at once — no login needed. Runs separately for every order.", 'kevlo' ), category: __( "Grow loyalty", 'kevlo' ), icon: "star", highlights: [ __( "1 email per order", 'kevlo' ), __( "Review every item on one page", 'kevlo' ) ] },
	{ id: "winback", trigger_type: "winback", name: __( "Win-back", 'kevlo' ), description: __( "When a customer hasn't ordered for 90 days, send a \"we miss you\" email with 15% off, then a text a week later. Stops when they order; at most once every 90 days.", 'kevlo' ), category: __( "Recover revenue", 'kevlo' ), icon: "clock", highlights: [ __( "Email + SMS", 'kevlo' ), __( "15% coupon", 'kevlo' ), __( "Checked every morning", 'kevlo' ) ] },
	{ id: "vip", trigger_type: "customer.ltv_reached", name: __( "VIP welcome", 'kevlo' ), description: __( "When a customer's lifetime spend reaches $500, tag them VIP, send a heartfelt thank-you and let your team know.", 'kevlo' ), category: __( "Grow loyalty", 'kevlo' ), icon: "crown", highlights: [ __( "Tags them VIP", 'kevlo' ), __( "Thank-you email", 'kevlo' ), __( "Team alert", 'kevlo' ) ] },
	{ id: "first_order_followup", trigger_type: "customer.first_order", name: __( "First-order follow-up", 'kevlo' ), description: __( "Turn first-time buyers into regulars: helpful tips three days after their first order, then a friendly check-in. Stops if they order again.", 'kevlo' ), category: __( "Welcome & onboard", 'kevlo' ), icon: "star", highlights: [ __( "2 emails", 'kevlo' ), __( "Goal: a second order", 'kevlo' ) ] },
	{ id: "replenishment", trigger_type: "reorder_due", name: __( "Replenishment reminder", 'kevlo' ), description: __( "Learns each customer's buying rhythm and reminds them three days before they usually reorder. Stops when they order.", 'kevlo' ), category: __( "Recover revenue", 'kevlo' ), icon: "refresh", highlights: [ __( "1 email", 'kevlo' ), __( "Personal timing", 'kevlo' ) ] },
	{ id: "birthday", trigger_type: "birthday", name: __( "Birthday coupon", 'kevlo' ), description: __( "Wish customers a happy birthday with a 20% gift, sent in the morning on the day. Once a year, every year.", 'kevlo' ), category: __( "Grow loyalty", 'kevlo' ), icon: "gift", highlights: [ __( "1 email", 'kevlo' ), __( "20% birthday coupon", 'kevlo' ), __( "Sent 9am–8pm", 'kevlo' ) ] },
	{ id: "whatsapp_order_update", trigger_type: "order.status_changed", name: __( "Order updates on WhatsApp", 'kevlo' ), description: __( "Message customers on WhatsApp when their order is being processed and when it's completed, using your approved \"order_update\" template.", 'kevlo' ), category: __( "Order updates", 'kevlo' ), icon: "whatsapp", highlights: [ __( "WhatsApp template", 'kevlo' ), __( "One message per status", 'kevlo' ) ] },
	{ id: "failed_payment", trigger_type: "order.cancelled", name: __( "Failed payment recovery", 'kevlo' ), description: __( "When a payment fails, send a reassuring email with a link to try again, then a text the next day. Stops as soon as the order is paid.", 'kevlo' ), category: __( "Recover revenue", 'kevlo' ), icon: "warning", highlights: [ __( "Email + SMS", 'kevlo' ), __( "Payment link", 'kevlo' ), __( "Stops when paid", 'kevlo' ) ] },
	{ id: "unpaid_order", trigger_type: "order.awaiting_payment", name: __( "Unpaid order reminder", 'kevlo' ), description: __( "When an order is still pending payment or on hold, remind the customer after 1 hour and again after 12 hours, with their order and a link to pay. Each reminder checks the order is still unpaid first, and it all stops the moment they pay.", 'kevlo' ), category: __( "Recover revenue", 'kevlo' ), icon: "clock", highlights: [ __( "2 emails", 'kevlo' ), __( "Payment link", 'kevlo' ), __( "Checks it’s still unpaid", 'kevlo' ) ] },
	{ id: "high_value_alert", trigger_type: "order.paid", name: __( "High-value order alert", 'kevlo' ), description: __( "Tell your team the moment an order over $300 is paid, and pin a note on the customer's inbox thread so nobody misses the chance to say thanks.", 'kevlo' ), category: __( "Notify team", 'kevlo' ), icon: "bell", highlights: [ __( "Team email", 'kevlo' ), __( "Inbox note", 'kevlo' ) ] },
];
