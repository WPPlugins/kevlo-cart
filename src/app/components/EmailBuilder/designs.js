/**
 * Email designs: finished layouts that fill themselves in. Colours come
 * from Settings → Email design (the logo is in every email's header), hero
 * pictures are free stock photos that ship with Kevlo (assets/email/, CC0)
 * or the store's own product photos, and product blocks pick best sellers,
 * new arrivals or sale items when each email is sent.
 *
 * Only what the store has to decide is left open: an [END DATE], a
 * [YOUR CODE] coupon, or an image the store has no photo for. Those are
 * flagged in "Before you send", and the email can't go out until they're
 * filled in.
 */
import { __ } from '@wordpress/i18n';

import config from '../../config';
import { brand, section } from './blocks';

export const DESIGN_CATEGORIES = [
	{ id: 'all', label: __( 'All', 'kevlo' ) },
	{ id: 'welcome', label: __( 'Welcome', 'kevlo' ) },
	{ id: 'sales', label: __( 'Sales', 'kevlo' ) },
	{ id: 'products', label: __( 'Products', 'kevlo' ) },
	{ id: 'carts', label: __( 'Carts', 'kevlo' ) },
	{ id: 'orders', label: __( 'After an order', 'kevlo' ) },
	{ id: 'loyalty', label: __( 'Loyalty & win-back', 'kevlo' ) },
	{ id: 'news', label: __( 'Newsletters & seasons', 'kevlo' ) },
];

/**
 * A product photo from the store for an image block, or an empty image
 * that asks for one.
 *
 * @param {string} source bestsellers | newest | sale.
 * @param {string} hint   What the picture should show, when there's none.
 * @param {number} index  Which product.
 */
function photo( source, hint, index = 0 ) {
	const store = config.emailStore || {};
	const pick = [ source, 'bestsellers', 'newest' ].map( ( s ) => ( store[ s ] || [] )[ index ] ).find( Boolean );
	return pick && pick.image ? { src: pick.image, alt: pick.name, link: pick.url, hint: '' } : { src: '', alt: '', link: '', hint };
}

/**
 * A stock photo that ships with Kevlo, linked to the shop.
 *
 * @param {string} key Photo (assets/email/<key>.jpg).
 * @param {string} alt What it shows.
 */
function stock( key, alt ) {
	return { src: `${ config.emailStock || '' }${ key }.jpg`, alt, link: '{{shop.url}}', hint: '' };
}

/** A photo across the whole top of the email. */
const banner = ( pic ) => section( { padding: 'none' }, [ [ 'image', { ...pic, width: 100, rounded: false } ] ] );

/** A small line in capitals over a headline. */
const kicker = ( value ) => [ 'text', { html: `<p style="margin:0 0 10px;font-size:12px;line-height:1.4;font-weight:700;letter-spacing:2px;text-transform:uppercase;">${ value }</p>` } ];

const products = ( source, count, layout = 'grid', button = __( 'Shop now', 'kevlo' ) ) => [ 'product', { source, count, layout, button, ids: [] } ];
const text = ( ...paragraphs ) => [ 'text', { html: paragraphs.map( ( p ) => `<p>${ p }</p>` ).join( '' ) } ];
const heading = ( value, level = 2 ) => [ 'heading', { text: value, level } ];
const button = ( label, url = '{{shop.url}}', extra = {} ) => [ 'button', { label, url, ...extra } ];
const footerNote = ( b, note ) => section( { bg: b.soft, align: 'center', padding: 'sm' }, [ text( note ) ] );
const replyNote = __( 'Questions? Just reply to this email — a real person will answer.', 'kevlo' );

/**
 * The designs. `needs` limits a design to emails about a cart or an order.
 *
 * @return {Object[]} { id, category, label, description, needs, subject, preheader, doc }
 */
export function designs() {
	const b = brand();
	const star = photo( 'bestsellers', __( 'The product you’re featuring', 'kevlo' ) );

	return [
		{
			id: 'welcome',
			category: 'welcome',
			label: __( 'Welcome', 'kevlo' ),
			description: __( 'A warm hello, a thank-you code and your best sellers.', 'kevlo' ),
			subject: __( 'Welcome to {{shop.name}} 👋', 'kevlo' ),
			preheader: __( 'A little thank-you for joining us.', 'kevlo' ),
			doc: () => ( {
				sections: [
					banner( stock( 'welcome', __( 'Out shopping with bags in hand', 'kevlo' ) ) ),
					section( { theme: 'hero', align: 'center', padding: 'lg' }, [
						kicker( __( 'Welcome to the family', 'kevlo' ) ),
						heading( __( 'Welcome, {{contact.first_name|friend}}!', 'kevlo' ), 1 ),
						text( __( 'Thanks for joining {{shop.name}}. Here’s a little something for your first order.', 'kevlo' ) ),
					] ),
					section( { align: 'center', padding: 'md' }, [
						[ 'coupon', { label: __( 'Your code', 'kevlo' ), code: '[YOUR CODE]', note: __( 'Use it at checkout', 'kevlo' ), color: b.brand } ],
						button( __( 'Start shopping', 'kevlo' ) ),
					] ),
					section( { bg: b.soft, align: 'center', padding: 'md' }, [ heading( __( 'Our customers’ favourites', 'kevlo' ), 2 ), products( 'bestsellers', 4 ) ] ),
					footerNote( b, replyNote ),
				],
			} ),
		},
		{
			id: 'welcome_story',
			category: 'welcome',
			label: __( 'Welcome with your story', 'kevlo' ),
			description: __( 'Who you are and why you started, with a photo.', 'kevlo' ),
			subject: __( 'Hi from {{shop.name}}', 'kevlo' ),
			preheader: __( 'A little about us, and what to try first.', 'kevlo' ),
			doc: () => ( {
				sections: [
					banner( stock( 'story', __( 'A maker at work in the studio', 'kevlo' ) ) ),
					section( { padding: 'lg' }, [
						kicker( __( 'Our story', 'kevlo' ) ),
						heading( __( 'Hi {{contact.first_name|there}}, nice to meet you', 'kevlo' ), 1 ),
						text( __( '[WHY YOU STARTED] Tell them in two or three sentences why the shop exists and what you care about.', 'kevlo' ), __( 'Over the next few emails we’ll share our favourite pieces and how people use them. If you ever have a question, just hit reply.', 'kevlo' ), __( 'Thanks for being here,', 'kevlo' ) + '<br>{{shop.name}}' ),
						button( __( 'See what’s popular', 'kevlo' ) ),
					] ),
					section( { bg: b.soft, align: 'center', padding: 'md' }, [ heading( __( 'Where to start', 'kevlo' ), 2 ), products( 'bestsellers', 2 ) ] ),
				],
			} ),
		},
		{
			id: 'sale',
			category: 'sales',
			label: __( 'Big sale', 'kevlo' ),
			description: __( 'Dark hero, the discount, a code and your sale items.', 'kevlo' ),
			subject: __( 'Our biggest sale of the year starts now', 'kevlo' ),
			preheader: __( 'Up to [DISCOUNT] off — until [END DATE].', 'kevlo' ),
			doc: () => ( {
				sections: [
					banner( stock( 'sale', __( 'Shopping in a boutique', 'kevlo' ) ) ),
					section( { bg: '#111827', color: '#ffffff', align: 'center', padding: 'lg' }, [
						kicker( __( 'Limited time', 'kevlo' ) ),
						heading( __( '[DISCOUNT] off almost everything', 'kevlo' ), 1 ),
						text( __( 'Ends [END DATE] at midnight. When it’s gone, it’s gone.', 'kevlo' ) ),
						button( __( 'Shop the sale', 'kevlo' ), '{{shop.url}}', { bg: '#ffffff', fg: '#111827' } ),
					] ),
					section( { align: 'center', padding: 'md' }, [
						[ 'coupon', { label: __( 'Use code', 'kevlo' ), code: '[YOUR CODE]', note: __( 'at checkout', 'kevlo' ), color: b.brand } ],
					] ),
					section( { bg: b.soft, align: 'center', padding: 'md' }, [
						heading( __( 'On sale now', 'kevlo' ), 2 ),
						products( 'sale', 4 ),
					] ),
					footerNote( b, replyNote ),
				],
			} ),
		},
		{
			id: 'flash_sale',
			category: 'sales',
			label: __( '24-hour flash sale', 'kevlo' ),
			description: __( 'Short, urgent and bright, in your brand colour.', 'kevlo' ),
			subject: __( '⚡ 24 hours only', 'kevlo' ),
			preheader: __( 'A quick one: [DISCOUNT] off until tomorrow.', 'kevlo' ),
			doc: () => ( {
				sections: [
					section( { bg: b.brand, color: '#ffffff', align: 'center', padding: 'lg' }, [
						text( '<span style="font-size:44px;line-height:1;">⚡</span>' ),
						kicker( __( 'Flash sale · 24 hours only', 'kevlo' ) ),
						heading( __( '[DISCOUNT] off for 24 hours', 'kevlo' ), 1 ),
						text( __( 'Ends tomorrow at [END TIME].', 'kevlo' ) ),
						button( __( 'Shop before it ends', 'kevlo' ), '{{shop.url}}', { bg: '#ffffff', fg: b.brand } ),
					] ),
					section( { align: 'center', padding: 'md' }, [ heading( __( 'Grab them while they last', 'kevlo' ), 2 ), products( 'sale', 4 ) ] ),
					footerNote( b, replyNote ),
				],
			} ),
		},
		{
			id: 'last_chance',
			category: 'sales',
			label: __( 'Last chance', 'kevlo' ),
			description: __( 'A plain reminder that the sale ends tonight.', 'kevlo' ),
			subject: __( 'Last chance: the sale ends tonight', 'kevlo' ),
			preheader: __( 'A few hours left to save.', 'kevlo' ),
			doc: () => ( {
				sections: [
					section( { bg: '#111827', color: '#ffffff', align: 'center', padding: 'sm' }, [ kicker( __( '⏰ Ends tonight at midnight', 'kevlo' ) ) ] ),
					section( { padding: 'lg' }, [
						heading( __( 'Last chance to save', 'kevlo' ), 1 ),
						text( __( 'Hi {{contact.first_name|there}},', 'kevlo' ), __( 'Just a quick heads-up: our sale ends tonight at midnight. After that, prices go back to normal.', 'kevlo' ) ),
						button( __( 'Shop the sale', 'kevlo' ) ),
					] ),
					section( { bg: b.soft, padding: 'md' }, [
						heading( __( 'Still on sale', 'kevlo' ), 2 ),
						products( 'sale', 3, 'list' ),
					] ),
					section( { padding: 'md' }, [ text( __( 'Thanks,', 'kevlo' ) + '<br>{{shop.name}}' ) ] ),
				],
			} ),
		},
		{
			id: 'new_arrivals',
			category: 'products',
			label: __( 'New arrivals', 'kevlo' ),
			description: __( 'Your newest product up top, then the rest of what’s new.', 'kevlo' ),
			subject: __( 'Just in at {{shop.name}}', 'kevlo' ),
			preheader: __( 'Fresh off the shelf — see what’s new.', 'kevlo' ),
			doc: () => ( {
				sections: [
					section( { align: 'center', padding: 'md' }, [
						[ 'image', { ...photo( 'newest', __( 'Your newest product', 'kevlo' ) ), width: 100, rounded: true } ],
						kicker( __( 'Just landed', 'kevlo' ) ),
						heading( __( 'New this week', 'kevlo' ), 1 ),
						text( __( 'We’ve just added some new favourites. Here’s a first look before they’re everywhere.', 'kevlo' ) ),
						button( __( 'See everything new', 'kevlo' ) ),
					] ),
					section( { bg: b.soft, align: 'center', padding: 'md' }, [ heading( __( 'More new arrivals', 'kevlo' ), 2 ), products( 'newest', 4 ) ] ),
					footerNote( b, replyNote ),
				],
			} ),
		},
		{
			id: 'bestsellers',
			category: 'products',
			label: __( 'Best sellers', 'kevlo' ),
			description: __( 'What everyone else is buying, in a tidy list.', 'kevlo' ),
			subject: __( 'Our customers can’t get enough of these', 'kevlo' ),
			preheader: __( 'The best sellers at {{shop.name}} right now.', 'kevlo' ),
			doc: () => ( {
				sections: [
					section( { theme: 'hero', align: 'center', padding: 'lg' }, [
						text( '<span style="font-size:22px;letter-spacing:4px;color:#fbbf24;">★★★★★</span>' ),
						heading( __( 'The ones everyone’s buying', 'kevlo' ), 1 ),
						text( __( 'Our best sellers right now, picked by our customers.', 'kevlo' ) ),
					] ),
					section( { padding: 'md' }, [ products( 'bestsellers', 4, 'list', __( 'Take a look', 'kevlo' ) ) ] ),
					footerNote( b, replyNote ),
				],
			} ),
		},
		{
			id: 'spotlight',
			category: 'products',
			label: __( 'Product spotlight', 'kevlo' ),
			description: __( 'One product, big photo, three reasons to love it.', 'kevlo' ),
			subject: star.alt ? `${ __( 'Meet our favourite:', 'kevlo' ) } ${ star.alt }` : __( 'Meet our favourite: [PRODUCT]', 'kevlo' ),
			preheader: __( 'Why it’s the one we keep recommending.', 'kevlo' ),
			doc: () => {
				const pic = star;
				return {
					sections: [
						section( { padding: 'md', align: 'center' }, [
							[ 'image', { ...pic, width: 100, rounded: true } ],
							kicker( __( 'Our favourite', 'kevlo' ) ),
							heading( pic.alt || __( '[PRODUCT]', 'kevlo' ), 1 ),
							text( __( 'One sentence about the difference it makes for them.', 'kevlo' ) ),
						] ),
						section( { bg: b.soft, padding: 'md' }, [
							heading( __( 'Why people love it', 'kevlo' ), 2 ),
							[ 'list', { items: [ __( 'First reason to love it', 'kevlo' ), __( 'Second reason', 'kevlo' ), __( 'Third reason', 'kevlo' ) ], style: 'checks' } ],
							button( __( 'Get yours', 'kevlo' ), pic.link || '{{shop.url}}' ),
						] ),
						footerNote( b, replyNote ),
					],
				};
			},
		},
		{
			id: 'cart_reminder',
			category: 'carts',
			needs: 'cart',
			label: __( 'Cart reminder', 'kevlo' ),
			description: __( 'Their cart with pictures and a button straight back to it.', 'kevlo' ),
			subject: __( 'You left something behind', 'kevlo' ),
			preheader: __( 'Your cart is saved — pick up where you left off.', 'kevlo' ),
			doc: () => ( {
				sections: [
					section( { align: 'center', padding: 'lg' }, [
						text( '<span style="font-size:44px;line-height:1;">🛒</span>' ),
						heading( __( 'Still thinking it over?', 'kevlo' ), 1 ),
						text( __( 'Hi {{contact.first_name|there}}, we saved your cart so you can finish whenever you’re ready.', 'kevlo' ) ),
					] ),
					section( { padding: 'md' }, [
						[ 'text', { html: '{{cart.items_list}}' } ],
						button( __( 'Back to my cart', 'kevlo' ), '{{cart.recovery_url}}', { align: 'center' } ),
					] ),
					section( { bg: b.soft, align: 'center', padding: 'md' }, [ heading( __( 'You might also like', 'kevlo' ), 2 ), products( 'related', 2 ) ] ),
					footerNote( b, replyNote ),
				],
			} ),
		},
		{
			id: 'cart_discount',
			category: 'carts',
			needs: 'cart',
			label: __( 'Cart reminder with a code', 'kevlo' ),
			description: __( 'The last nudge: their cart plus a discount.', 'kevlo' ),
			subject: __( 'Here’s [DISCOUNT] off your cart', 'kevlo' ),
			preheader: __( 'Your cart is still waiting, now for less.', 'kevlo' ),
			doc: () => ( {
				sections: [
					section( { theme: 'hero', align: 'center', padding: 'lg' }, [
						kicker( __( 'Your cart is waiting', 'kevlo' ) ),
						heading( __( 'A little something to help you decide', 'kevlo' ), 1 ),
						text( __( 'Your cart is still saved, and this code takes [DISCOUNT] off.', 'kevlo' ) ),
					] ),
					section( { align: 'center', padding: 'md' }, [
						[ 'coupon', { label: __( 'Your code', 'kevlo' ), code: '[YOUR CODE]', note: __( 'Enter it at checkout', 'kevlo' ), color: b.brand } ],
						[ 'text', { html: '{{cart.items_list}}' } ],
						button( __( 'Use my discount', 'kevlo' ), '{{cart.recovery_url}}' ),
					] ),
				],
			} ),
		},
		{
			id: 'thank_you',
			category: 'orders',
			needs: 'order',
			label: __( 'Thank you + picks for them', 'kevlo' ),
			description: __( 'A personal thank-you and products that go with their order.', 'kevlo' ),
			subject: __( 'Thank you, {{order.billing_first_name|friend}}!', 'kevlo' ),
			preheader: __( 'Your order is in good hands.', 'kevlo' ),
			doc: () => ( {
				sections: [
					banner( stock( 'thanks', __( 'A gift box with confetti', 'kevlo' ) ) ),
					section( { theme: 'hero', align: 'center', padding: 'lg' }, [
						kicker( __( 'Order confirmed', 'kevlo' ) ),
						heading( __( 'Thank you for your order!', 'kevlo' ), 1 ),
						text( __( 'Hi {{order.billing_first_name|there}}, thanks for shopping with us. We’re getting your order ready now.', 'kevlo' ) ),
					] ),
					section( { padding: 'md' }, [ [ 'order_summary', {} ], button( __( 'View your order', 'kevlo' ), '{{order.view_url}}' ) ] ),
					section( { bg: b.soft, align: 'center', padding: 'md' }, [ heading( __( 'Goes well with your order', 'kevlo' ), 2 ), products( 'related', 2 ) ] ),
					footerNote( b, replyNote ),
				],
			} ),
		},
		{
			id: 'review_request',
			category: 'orders',
			needs: 'order',
			label: __( 'Review request', 'kevlo' ),
			description: __( 'A friendly ask with a review link for each product.', 'kevlo' ),
			subject: __( 'How are you getting on with your order?', 'kevlo' ),
			preheader: __( 'It takes a minute and helps other shoppers a lot.', 'kevlo' ),
			doc: () => ( {
				sections: [
					banner( stock( 'review', __( 'Smiling at a phone on the sofa', 'kevlo' ) ) ),
					section( { align: 'center', padding: 'lg' }, [
						text( '<span style="font-size:26px;letter-spacing:5px;color:#f59e0b;">★★★★★</span>' ),
						heading( __( 'How did we do?', 'kevlo' ), 1 ),
						text( __( 'Hi {{order.billing_first_name|there}}, we hope you’re enjoying your order. Would you tell other shoppers what you think? It only takes a minute.', 'kevlo' ) ),
					] ),
					section( { bg: b.soft, padding: 'md' }, [ [ 'text', { html: '{{order.review_links}}' } ] ] ),
					footerNote( b, __( 'Something not right? Reply to this email and let us know.', 'kevlo' ) ),
				],
			} ),
		},
		{
			id: 'winback',
			category: 'loyalty',
			label: __( 'We miss you', 'kevlo' ),
			description: __( 'A personal note, a code and what’s new since their last visit.', 'kevlo' ),
			subject: __( 'It’s been a while, {{contact.first_name|friend}}', 'kevlo' ),
			preheader: __( 'Here’s what’s new, and a little something to welcome you back.', 'kevlo' ),
			doc: () => ( {
				sections: [
					banner( stock( 'winback', __( 'Pink roses', 'kevlo' ) ) ),
					section( { align: 'center', padding: 'lg' }, [
						kicker( __( 'It’s been a while', 'kevlo' ) ),
						heading( __( 'We miss you, {{contact.first_name|friend}}!', 'kevlo' ), 1 ),
						text( __( 'It’s been a while since your last visit, and a lot has changed. Here’s a code to welcome you back.', 'kevlo' ) ),
						[ 'coupon', { label: __( 'Welcome back', 'kevlo' ), code: '[YOUR CODE]', note: __( 'Use it at checkout', 'kevlo' ), color: b.brand } ],
						button( __( 'Come and see what’s new', 'kevlo' ) ),
					] ),
					section( { bg: b.soft, align: 'center', padding: 'md' }, [ heading( __( 'New since you were here', 'kevlo' ), 2 ), products( 'newest', 4 ) ] ),
					footerNote( b, replyNote ),
				],
			} ),
		},
		{
			id: 'vip',
			category: 'loyalty',
			label: __( 'VIP thank-you', 'kevlo' ),
			description: __( 'For your best customers: early access and a personal thanks.', 'kevlo' ),
			subject: __( 'A thank-you for one of our best customers', 'kevlo' ),
			preheader: __( 'You get first look — before anyone else.', 'kevlo' ),
			doc: () => ( {
				sections: [
					banner( stock( 'vip', __( 'A gift box with a red bow', 'kevlo' ) ) ),
					section( { bg: '#111827', color: '#ffffff', align: 'center', padding: 'lg' }, [
						kicker( __( 'For our VIPs', 'kevlo' ) ),
						heading( __( 'Thank you, {{contact.first_name|friend}}', 'kevlo' ), 1 ),
						text( __( 'You’re one of the customers who keeps us going. So you get first look at what’s new, before anyone else.', 'kevlo' ) ),
						button( __( 'Get early access', 'kevlo' ), '{{shop.url}}', { bg: '#ffffff', fg: '#111827' } ),
					] ),
					section( { align: 'center', padding: 'md' }, [ heading( __( 'Yours first', 'kevlo' ), 2 ), products( 'newest', 2 ) ] ),
					footerNote( b, replyNote ),
				],
			} ),
		},
		{
			id: 'birthday',
			category: 'loyalty',
			label: __( 'Happy birthday', 'kevlo' ),
			description: __( 'A cheerful birthday wish with a gift code.', 'kevlo' ),
			subject: __( 'Happy birthday, {{contact.first_name|friend}}! 🎉', 'kevlo' ),
			preheader: __( 'A little gift from us to you.', 'kevlo' ),
			doc: () => ( {
				sections: [
					banner( stock( 'birthday', __( 'A birthday cake with candles', 'kevlo' ) ) ),
					section( { theme: 'hero', align: 'center', padding: 'lg' }, [
						kicker( __( 'It’s your day', 'kevlo' ) ),
						heading( __( 'Happy birthday, {{contact.first_name|friend}}!', 'kevlo' ), 1 ),
						text( __( 'Treat yourself — this one’s on us.', 'kevlo' ) ),
					] ),
					section( { align: 'center', padding: 'md' }, [
						[ 'coupon', { label: __( 'Your birthday gift', 'kevlo' ), code: '[YOUR CODE]', note: __( 'Use it at checkout', 'kevlo' ), color: b.brand } ],
						button( __( 'Pick something nice', 'kevlo' ) ),
					] ),
					section( { bg: b.soft, align: 'center', padding: 'md' }, [ heading( __( 'A few ideas', 'kevlo' ), 2 ), products( 'bestsellers', 2 ) ] ),
				],
			} ),
		},
		{
			id: 'newsletter',
			category: 'news',
			label: __( 'Newsletter', 'kevlo' ),
			description: __( 'A main story, two smaller ones and a few products.', 'kevlo' ),
			subject: __( 'News from {{shop.name}}', 'kevlo' ),
			preheader: __( 'What we’ve been up to, and what’s coming next.', 'kevlo' ),
			doc: () => ( {
				sections: [
					section( { padding: 'md' }, [
						kicker( __( 'News from {{shop.name}}', 'kevlo' ) ),
						[ 'image', { ...photo( 'newest', __( 'The picture for your main story', 'kevlo' ) ), width: 100, rounded: true } ],
						heading( __( 'This month’s main story', 'kevlo' ), 1 ),
						text( __( 'Hi {{contact.first_name|there}}, tell them the one thing you most want them to know this month.', 'kevlo' ) ),
						button( __( 'Read more', 'kevlo' ) ),
					] ),
					section(
						{ bg: b.soft, padding: 'md' },
						[ [ 'image', { ...photo( 'bestsellers', __( 'A picture for the first story', 'kevlo' ), 1 ), width: 100, rounded: true } ], heading( __( 'A second story', 'kevlo' ), 3 ), text( __( 'A few lines and a link.', 'kevlo' ) ) ],
						'1-1',
						[ [ 'image', { ...photo( 'bestsellers', __( 'A picture for the second story', 'kevlo' ), 2 ), width: 100, rounded: true } ], heading( __( 'A third story', 'kevlo' ), 3 ), text( __( 'A few lines and a link.', 'kevlo' ) ) ]
					),
					section( { align: 'center', padding: 'md' }, [ heading( __( 'Picked for you', 'kevlo' ), 2 ), products( 'bestsellers', 4 ) ] ),
					footerNote( b, replyNote ),
				],
			} ),
		},
		{
			id: 'gift_guide',
			category: 'news',
			label: __( 'Holiday gift guide', 'kevlo' ),
			description: __( 'Gift ideas, best sellers and your last order date.', 'kevlo' ),
			subject: __( 'The {{shop.name}} gift guide', 'kevlo' ),
			preheader: __( 'Gifts they’ll actually use — order by [LAST ORDER DATE].', 'kevlo' ),
			doc: () => ( {
				sections: [
					banner( stock( 'gifts', __( 'Wrapped presents', 'kevlo' ) ) ),
					section( { bg: '#7f1d1d', color: '#ffffff', align: 'center', padding: 'lg' }, [
						kicker( __( 'The gift guide', 'kevlo' ) ),
						heading( __( 'Gifts they’ll actually use', 'kevlo' ), 1 ),
						text( __( 'Order by [LAST ORDER DATE] for delivery in time.', 'kevlo' ) ),
						button( __( 'Shop gifts', 'kevlo' ), '{{shop.url}}', { bg: '#ffffff', fg: '#7f1d1d' } ),
					] ),
					section( { align: 'center', padding: 'md' }, [ heading( __( 'Most gifted', 'kevlo' ), 2 ), products( 'bestsellers', 4 ) ] ),
					section( { bg: b.soft, align: 'center', padding: 'sm' }, [ text( __( 'Not sure what to get? Reply and we’ll help you choose.', 'kevlo' ) ) ] ),
				],
			} ),
		},
	];
}

/** The designs that suit an email: cart and order designs only where those details exist. */
export function designsFor( { hasOrder = false, hasCart = false } = {} ) {
	return designs().filter( ( d ) => ! d.needs || ( d.needs === 'order' && hasOrder ) || ( d.needs === 'cart' && hasCart ) );
}
