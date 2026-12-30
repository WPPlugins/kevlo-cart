/**
 * Kevlo Cart: open and close the drawer, quantities, suggestions and the
 * discount code. Changes come back as WooCommerce cart fragments.
 */
( function ( $ ) {
	'use strict';

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', start );
	} else {
		start();
	}

	function start() {
	var cfg = window.kevloSideCart;
	var root = document.querySelector( '.kevlo-sc' );

	if ( ! cfg || ! root || ! $ ) {
		return;
	}

	var panel = root.querySelector( '.kevlo-sc-panel' );
	var lastFocus = null;

	function open() {
		if ( ! root.hidden && root.classList.contains( 'is-open' ) ) {
			return;
		}
		lastFocus = document.activeElement;
		root.hidden = false;
		document.documentElement.classList.add( 'kevlo-sc-locked' );
		window.requestAnimationFrame( function () {
			root.classList.add( 'is-open' );
			panel.focus( { preventScroll: true } );
		} );
	}

	function close() {
		root.classList.remove( 'is-open' );
		document.documentElement.classList.remove( 'kevlo-sc-locked' );
		window.setTimeout( function () {
			root.hidden = true;
		}, 250 );
		if ( lastFocus && lastFocus.focus ) {
			lastFocus.focus( { preventScroll: true } );
		}
	}

	// The compact goals line: shows or hides the other goals, and stays
	// open when the cart is redrawn.
	var goalsOpen = false;
	function showGoals() {
		$( '.kevlo-sc [data-kevlo-sc-goals-toggle]' ).attr( 'aria-expanded', goalsOpen ? 'true' : 'false' );
		$( '.kevlo-sc .kevlo-sc-compact__more' ).prop( 'hidden', ! goalsOpen );
	}
	$( document ).on( 'click', '.kevlo-sc [data-kevlo-sc-goals-toggle]', function () {
		goalsOpen = ! goalsOpen;
		showGoals();
	} );
	// WooCommerce redraws the cart on its own after adding, too.
	$( document.body ).on( 'wc_fragments_refreshed wc_fragments_loaded added_to_cart', showGoals );

	function apply( data ) {
		if ( data && data.fragments ) {
			$.each( data.fragments, function ( key, html ) {
				$( key ).replaceWith( html );
			} );
			showGoals();
			// Let WooCommerce update its own mini-carts and stored fragments.
			$( document.body ).trigger( 'wc_fragment_refresh' );
		}
	}

	function busy( on ) {
		panel.classList.toggle( 'is-updating', on );
	}

	// The floating button, anything with class "kevlo-cart-open" (or
	// data-kevlo-cart-open), and the store's own selectors from the settings.
	var openers = '[data-kevlo-sc-open], .kevlo-cart-open, [data-kevlo-cart-open]';
	if ( cfg.openSelector ) {
		try {
			document.querySelector( cfg.openSelector ); // Throws if it isn't a valid selector.
			openers += ', ' + cfg.openSelector;
		} catch ( err ) {
			// An invalid selector: keep the others working.
		}
	}
	$( document ).on( 'click', openers, function ( e ) {
		if ( $( this ).closest( '.kevlo-sc' ).length ) {
			return;
		}
		e.preventDefault();
		open();
	} );

	$( document ).on( 'click', '[data-kevlo-sc-close]', close );

	$( document ).on( 'keydown', function ( e ) {
		if ( e.key === 'Escape' && root.classList.contains( 'is-open' ) ) {
			close();
		}
	} );

	// Theme menu links to the cart page open the drawer instead.
	if ( cfg.openFromMenu ) {
		$( document ).on( 'click', 'a[href="' + cfg.cartUrl + '"]', function ( e ) {
			if ( e.metaKey || e.ctrlKey || $( this ).closest( '.kevlo-sc' ).length ) {
				return;
			}
			e.preventDefault();
			open();
		} );
	}

	// WooCommerce's AJAX add-to-cart buttons.
	$( document.body ).on( 'added_to_cart', function () {
		if ( cfg.openOnAdd ) {
			open();
		}
	} );

	// Block themes' product buttons add through the Store API and send
	// their own event: fetch the cart's new contents, then open it.
	document.body.addEventListener( 'wc-blocks_added_to_cart', function () {
		$.post( cfg.refreshUrl ).done( function ( data ) {
			apply( data );
			if ( cfg.openOnAdd ) {
				open();
			}
		} );
	} );

	// Quantity and remove.
	$( document ).on( 'click', '.kevlo-sc [data-qty]', function () {
		var item = $( this ).closest( '[data-key]' );
		busy( true );
		$.post( cfg.updateUrl, { security: cfg.nonce, key: item.data( 'key' ), quantity: $( this ).data( 'qty' ) } )
			.done( apply )
			.always( function () {
				busy( false );
			} );
	} );

	// "You may also like": add with WooCommerce's own add-to-cart endpoint.
	$( document ).on( 'click', '.kevlo-sc [data-add]', function () {
		var id = $( this ).data( 'add' );
		busy( true );
		$.post( cfg.addUrl, { product_id: id, quantity: 1 } )
			.done( function ( data ) {
				apply( data );
				$( document.body ).trigger( 'added_to_cart', [ data && data.fragments, data && data.cart_hash ] );
			} )
			.always( function () {
				busy( false );
			} );
	} );

	function send( url, data ) {
		busy( true );
		$.post( url, $.extend( { security: cfg.nonce }, data ) )
			.done( apply )
			.always( function () {
				busy( false );
			} );
	}

	// Another size or colour: swap the line for that variation.
	$( document ).on( 'change', '.kevlo-sc-options select', function () {
		var item = $( this ).closest( '[data-key]' );
		var attributes = {};
		item.find( '.kevlo-sc-options select' ).each( function () {
			attributes[ $( this ).data( 'attribute' ) ] = $( this ).val();
		} );
		send( cfg.variationUrl, { key: item.data( 'key' ), attributes: attributes } );
	} );

	// Size or colour buttons, and the menu for longer lists: both set the
	// hidden select, which sends the change as above.
	function choose( button ) {
		var option = $( button ).closest( '[data-option]' );
		var select = option.find( 'select' );
		if ( $( button ).hasClass( 'is-on' ) ) {
			closeMenus();
			return;
		}
		option.find( '[data-value]' ).removeClass( 'is-on' ).attr( 'aria-checked', 'false' ).attr( 'aria-selected', 'false' );
		$( button ).addClass( 'is-on' ).attr( button.getAttribute( 'role' ) === 'option' ? 'aria-selected' : 'aria-checked', 'true' );
		option.find( '.kevlo-sc-menu__current' ).text( $( button ).text() );
		closeMenus();
		select.val( String( $( button ).data( 'value' ) ) ).trigger( 'change' );
	}
	function closeMenus( except ) {
		$( '.kevlo-sc-menu__list' ).not( except || [] ).prop( 'hidden', true )
			.siblings( '.kevlo-sc-menu__button' ).attr( 'aria-expanded', 'false' );
	}
	$( document ).on( 'click', '.kevlo-sc-pill, .kevlo-sc-menu__item', function () {
		choose( this );
	} );
	$( document ).on( 'click', '.kevlo-sc-menu__button', function ( e ) {
		e.stopPropagation();
		var list = $( this ).siblings( '.kevlo-sc-menu__list' );
		var open = list.prop( 'hidden' );
		closeMenus( list );
		list.prop( 'hidden', ! open );
		$( this ).attr( 'aria-expanded', open ? 'true' : 'false' );
		if ( open ) {
			( list.find( '.is-on' )[ 0 ] || list.find( '[data-value]' )[ 0 ] ).focus();
		}
	} );
	$( document ).on( 'click', function ( e ) {
		if ( ! $( e.target ).closest( '.kevlo-sc-menu' ).length ) {
			closeMenus();
		}
	} );
	// Arrow keys move through the buttons or the menu; Escape closes the menu.
	$( document ).on( 'keydown', '.kevlo-sc-pills, .kevlo-sc-menu', function ( e ) {
		var items = $( this ).find( '[data-value]' );
		var at = items.index( document.activeElement );
		if ( e.key === 'Escape' ) {
			closeMenus();
			$( this ).find( '.kevlo-sc-menu__button' ).trigger( 'focus' );
		} else if ( at > -1 && ( e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft' ) ) {
			e.preventDefault();
			items.eq( ( at + ( e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1 ) + items.length ) % items.length ).trigger( 'focus' );
		}
	} );

	// A gift with choices: swap it for the one they tap.
	$( document ).on( 'click', '.kevlo-sc [data-gift-pick]', function () {
		if ( $( this ).hasClass( 'is-on' ) ) {
			return;
		}
		send( cfg.giftPickUrl, { tier: $( this ).data( 'gift-tier' ), product: $( this ).data( 'gift-pick' ) } );
	} );

	// Save for later, move back to the cart, or remove from saved.
	$( document ).on( 'click', '.kevlo-sc [data-save-later]', function () {
		send( cfg.savedUrl, { do: 'save', key: $( this ).closest( '[data-key]' ).data( 'key' ) } );
	} );
	$( document ).on( 'click', '.kevlo-sc [data-saved-do]', function () {
		send( cfg.savedUrl, { do: $( this ).data( 'saved-do' ), index: $( this ).closest( '[data-saved]' ).data( 'saved' ) } );
	} );

	// Shipping estimate: where to.
	$( document ).on( 'click', '.kevlo-sc-ship-toggle', function () {
		var form = $( '.kevlo-sc-ship-form' );
		var open = form.prop( 'hidden' );
		form.prop( 'hidden', ! open );
		$( this ).attr( 'aria-expanded', open ? 'true' : 'false' );
		if ( open ) {
			form.find( 'input[name="postcode"]' ).trigger( 'focus' );
		}
	} );
	$( document ).on( 'submit', '.kevlo-sc-ship-form', function ( e ) {
		e.preventDefault();
		send( cfg.shippingUrl, { country: $( this ).find( '[name="country"]' ).val(), postcode: $( this ).find( '[name="postcode"]' ).val() } );
	} );

	// Discount code.
	$( document ).on( 'submit', '.kevlo-sc-coupon', function ( e ) {
		e.preventDefault();
		var code = $( this ).find( 'input[name="code"]' ).val();
		if ( ! code ) {
			return;
		}
		busy( true );
		$.post( cfg.couponUrl, { security: cfg.nonce, code: code } )
			.done( apply )
			.always( function () {
				busy( false );
			} );
	} );

	// Product pages reload after adding to cart: open on arrival.
	if ( root.getAttribute( 'data-auto-open' ) === '1' ) {
		window.setTimeout( open, 150 );
	}
	}
}( window.jQuery ) );
