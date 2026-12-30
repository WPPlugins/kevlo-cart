<?php
/**
 * The slide-out cart on the store.
 *
 * Printed in the footer of every page except the cart and checkout, and
 * refreshed through WooCommerce's own cart fragments, so it stays in step
 * with any other mini-cart on the page. It opens:
 *
 *   - after an add to cart (AJAX buttons straight away; on product pages,
 *     which reload, on the next page via a session flag),
 *   - from the floating cart button,
 *   - from links to the cart page in the theme's menu (optional).
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * Front end.
 */
class KEVLO_Side_Cart_Front {

	const SESSION_OPEN = 'kevlo_side_cart_open';

	/**
	 * Register hooks.
	 */
	public static function init() {
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_action( 'wp_footer', array( __CLASS__, 'render' ), 5 ); // Before the footer scripts (20).
		add_filter( 'woocommerce_add_to_cart_fragments', array( __CLASS__, 'fragments' ) );
		add_action( 'woocommerce_add_to_cart', array( __CLASS__, 'remember_open' ), 10, 0 );
		// Before Kevlo Checkout's "skip the cart" (10), which still wins.
		add_filter( 'option_woocommerce_cart_redirect_after_add', array( __CLASS__, 'stay_on_page' ), 5 );
		add_action( 'wc_ajax_kevlo_side_cart_update', array( __CLASS__, 'ajax_update' ) );
		add_action( 'wc_ajax_kevlo_side_cart_coupon', array( __CLASS__, 'ajax_coupon' ) );
		add_action( 'woocommerce_cart_calculate_fees', array( __CLASS__, 'apply_discount' ) );
	}

	/**
	 * Whether the cart shows on this page.
	 *
	 * @return bool
	 */
	public static function shows() {
		$show = KEVLO_Side_Cart_Settings::value( 'enabled' ) && ! is_admin() && ! is_cart() && ! is_checkout() && ! self::in_page_builder();

		/**
		 * Filters whether Kevlo Cart shows on this page.
		 *
		 * @param bool $show Show.
		 */
		return (bool) apply_filters( 'kevlo_side_cart_shows', $show );
	}

	/**
	 * Whether this is a page builder's editing preview (Elementor, Beaver
	 * Builder, Divi, Bricks, Oxygen, Breakdance, Brizy): the cart would
	 * cover the page being edited.
	 *
	 * @return bool
	 */
	public static function in_page_builder() {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- only checks which preview this is.
		foreach ( array( 'elementor-preview', 'fl_builder', 'et_fb', 'ct_builder', 'breakdance_iframe', 'brizy-edit-iframe' ) as $param ) {
			if ( isset( $_GET[ $param ] ) ) {
				return true;
			}
		}
		$in = isset( $_GET['bricks'] ) && 'run' === $_GET['bricks'];
		// phpcs:enable
		return $in;
	}

	/**
	 * Styles and script.
	 */
	public static function assets() {
		if ( ! self::shows() ) {
			return;
		}

		$settings = KEVLO_Side_Cart_Settings::get();

		wp_enqueue_style( 'kevlo-side-cart', KEVLO_CART_URL . 'assets/cart.css', array(), KEVLO_CART_VERSION );
		wp_add_inline_style( 'kevlo-side-cart', self::css_variables( $settings ) );

		wp_enqueue_script( 'kevlo-side-cart', KEVLO_CART_URL . 'assets/cart.js', array( 'jquery', 'wc-cart-fragments' ), KEVLO_CART_VERSION, true );
		wp_localize_script(
			'kevlo-side-cart',
			'kevloSideCart',
			array(
				'updateUrl'    => WC_AJAX::get_endpoint( 'kevlo_side_cart_update' ),
				'couponUrl'    => WC_AJAX::get_endpoint( 'kevlo_side_cart_coupon' ),
				'addUrl'       => WC_AJAX::get_endpoint( 'add_to_cart' ),
				'refreshUrl'   => WC_AJAX::get_endpoint( 'get_refreshed_fragments' ),
				'shippingUrl'  => WC_AJAX::get_endpoint( 'kevlo_side_cart_shipping' ),
				'variationUrl' => WC_AJAX::get_endpoint( 'kevlo_side_cart_variation' ),
				'giftPickUrl'  => WC_AJAX::get_endpoint( 'kevlo_side_cart_gift_pick' ),
				'savedUrl'     => WC_AJAX::get_endpoint( 'kevlo_side_cart_saved' ),
				'nonce'        => wp_create_nonce( 'kevlo-side-cart' ),
				'cartUrl'      => wc_get_cart_url(),
				'openOnAdd'    => (bool) $settings['open_on_add'],
				'openFromMenu' => (bool) $settings['open_from_menu'],
				'openSelector' => $settings['open_selector'],
			)
		);
	}

	/**
	 * The look, as CSS variables (colours are cleaned hex values).
	 *
	 * @param array $settings Settings.
	 * @return string
	 */
	public static function css_variables( array $settings ) {
		$vars = array(
			'--ksc-accent'      => $settings['accent'],
			'--ksc-accent-text' => $settings['accent_text'],
			'--ksc-bg'          => $settings['background'],
			'--ksc-text'        => $settings['text'],
			'--ksc-muted'       => $settings['muted'],
			'--ksc-line'        => $settings['border'],
			'--ksc-icon-bg'     => $settings['icon_bg'],
			'--ksc-icon'        => $settings['icon_color'],
			'--ksc-count-bg'    => $settings['count_bg'],
			'--ksc-count'       => $settings['count_text'],
			'--ksc-icon-size'   => (int) $settings['icon_size'] . 'px',
			'--ksc-cta-height'  => (int) $settings['cta_height'] . 'px',
			'--ksc-width'       => (int) $settings['width'] . 'px',
		);
		if ( '' !== $settings['font'] ) {
			$vars['--ksc-font'] = '"' . $settings['font'] . '", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
		}
		$css = '';
		foreach ( $vars as $name => $value ) {
			$css .= $name . ':' . $value . ';';
		}
		return ':root{' . $css . '}';
	}

	/**
	 * Adding to cart opens this cart instead of going to the cart page
	 * (WooCommerce's "Redirect to the cart page after successful addition").
	 *
	 * @param mixed $value WooCommerce's setting.
	 * @return mixed
	 */
	public static function stay_on_page( $value ) {
		if ( is_admin() && ! wp_doing_ajax() ) {
			return $value;
		}
		$settings = KEVLO_Side_Cart_Settings::get();
		return $settings['enabled'] && $settings['stay_on_page'] && $settings['open_on_add'] ? 'no' : $value;
	}

	/**
	 * After any add to cart, open the cart on the next page view.
	 */
	public static function remember_open() {
		if ( WC()->session && KEVLO_Side_Cart_Settings::value( 'open_on_add' ) && ! wp_doing_ajax() ) {
			WC()->session->set( self::SESSION_OPEN, 1 );
		}
	}

	/**
	 * Print the drawer (and the floating button).
	 */
	public static function render() {
		if ( ! self::shows() || ! WC()->cart ) {
			return;
		}

		$settings = KEVLO_Side_Cart_Settings::get();
		$open     = WC()->session && WC()->session->get( self::SESSION_OPEN );
		if ( $open ) {
			WC()->session->set( self::SESSION_OPEN, null );
		}

		if ( $settings['button_desktop'] || $settings['button_mobile'] ) {
			printf(
				'<button type="button" class="kevlo-sc-button is-%1$s" data-kevlo-sc-open aria-label="%2$s">%3$s%4$s</button>',
				esc_attr( $settings['button_position'] . ( $settings['button_desktop'] ? '' : ' is-phones-only' ) . ( $settings['button_mobile'] ? '' : ' is-computers-only' ) ),
				esc_attr__( 'Open cart', 'kevlo-cart' ),
				wp_kses( self::bag_icon(), self::allowed_html() ),
				wp_kses( self::count_html(), self::allowed_html() )
			);
		}

		printf(
			'<div class="kevlo-sc" data-auto-open="%1$s" hidden><div class="kevlo-sc-backdrop" data-kevlo-sc-close></div><aside class="kevlo-sc-panel" role="dialog" aria-modal="true" aria-label="%2$s" tabindex="-1">%3$s</aside></div>',
			$open ? '1' : '0',
			esc_attr( $settings['title'] ),
			wp_kses( self::panel_html(), self::allowed_html() )
		);
	}

	/**
	 * Refresh the drawer and the count with WooCommerce's cart fragments.
	 *
	 * @param array $fragments Fragments.
	 * @return array
	 */
	public static function fragments( $fragments ) {
		$fragments['div.kevlo-sc-inner'] = self::panel_html();
		$fragments['span.kevlo-sc-count'] = self::count_html();
		return $fragments;
	}

	/**
	 * Items in the cart.
	 *
	 * @return int
	 */
	public static function count() {
		return WC()->cart ? (int) WC()->cart->get_cart_contents_count() : 0;
	}

	/**
	 * The count bubble.
	 *
	 * @return string
	 */
	public static function count_html() {
		$count = self::count();
		return '<span class="kevlo-sc-count"' . ( $count ? '' : ' hidden' ) . '>' . esc_html( $count ) . '</span>';
	}

	/**
	 * Tags and attributes the drawer's HTML may have: what posts allow, plus
	 * its form fields and icons. Used to escape the drawer as it's output.
	 *
	 * @return array
	 */
	public static function allowed_html() {
		static $allowed = null;
		if ( null !== $allowed ) {
			return $allowed;
		}
		$allowed = wp_kses_allowed_html( 'post' );
		$extra   = array(
			'form'     => array( 'action' => true, 'method' => true ),
			'input'    => array( 'type' => true, 'name' => true, 'value' => true, 'placeholder' => true, 'autocomplete' => true, 'checked' => true, 'disabled' => true, 'min' => true, 'max' => true, 'step' => true, 'inputmode' => true, 'readonly' => true, 'required' => true ),
			'select'   => array( 'name' => true, 'disabled' => true, 'required' => true ),
			'option'   => array( 'value' => true, 'selected' => true, 'disabled' => true ),
			'optgroup' => array( 'label' => true ),
			'button'   => array( 'type' => true, 'name' => true, 'value' => true, 'disabled' => true ),
			'label'    => array( 'for' => true ),
			'aside'    => array(),
			'bdi'      => array(),
			'svg'      => array( 'viewbox' => true, 'width' => true, 'height' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true, 'stroke-linecap' => true, 'stroke-linejoin' => true, 'xmlns' => true, 'focusable' => true, 'preserveaspectratio' => true ),
			'g'        => array( 'fill' => true, 'stroke' => true ),
			'path'     => array( 'd' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true ),
			'circle'   => array( 'cx' => true, 'cy' => true, 'r' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true, 'stroke-dasharray' => true, 'pathlength' => true ),
			'rect'     => array( 'x' => true, 'y' => true, 'width' => true, 'height' => true, 'rx' => true, 'fill' => true ),
			'polyline' => array( 'points' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true ),
			'line'     => array( 'x1' => true, 'y1' => true, 'x2' => true, 'y2' => true ),
		);
		$common = array( 'class' => true, 'id' => true, 'style' => true, 'title' => true, 'dir' => true, 'lang' => true, 'translate' => true, 'role' => true, 'hidden' => true, 'tabindex' => true, 'data-*' => true, 'aria-label' => true, 'aria-hidden' => true, 'aria-pressed' => true, 'aria-expanded' => true, 'aria-controls' => true, 'aria-modal' => true, 'aria-live' => true, 'aria-valuemin' => true, 'aria-valuemax' => true, 'aria-valuenow' => true, 'aria-describedby' => true, 'aria-labelledby' => true );
		foreach ( $extra as $tag => $attributes ) {
			$allowed[ $tag ] = array_merge( isset( $allowed[ $tag ] ) ? $allowed[ $tag ] : array(), $attributes );
		}
		foreach ( $allowed as $tag => $attributes ) {
			$allowed[ $tag ] = array_merge( is_array( $attributes ) ? $attributes : array(), $common );
		}
		return $allowed;
	}

	/**
	 * Shopping bag icon.
	 *
	 * @return string
	 */
	public static function bag_icon() {
		return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>';
	}

	/*
	 * ------------------------------------------------------------------
	 * Free shipping
	 * ------------------------------------------------------------------
	 */

	/**
	 * The free-shipping minimum for this shopper: the store's own setting
	 * (the cheapest "free shipping" minimum in their shipping zone), or the
	 * amount set in Kevlo Cart.
	 *
	 * @return float 0 when there's none.
	 */
	public static function free_threshold() {
		$settings = KEVLO_Side_Cart_Settings::get();

		if ( 'custom' === $settings['free_mode'] ) {
			return (float) $settings['free_amount'];
		}

		$customer = WC()->customer;
		$package  = array(
			'destination' => array(
				'country'  => $customer ? $customer->get_shipping_country() : WC()->countries->get_base_country(),
				'state'    => $customer ? $customer->get_shipping_state() : WC()->countries->get_base_state(),
				'postcode' => $customer ? $customer->get_shipping_postcode() : '',
			),
		);
		if ( '' === $package['destination']['country'] ) {
			$package['destination']['country'] = WC()->countries->get_base_country();
		}

		$zone = WC_Shipping_Zones::get_zone_matching_package( $package );
		$min  = 0.0;

		foreach ( $zone->get_shipping_methods( true ) as $method ) {
			if ( 'free_shipping' !== $method->id || ! in_array( $method->get_option( 'requires' ), array( 'min_amount', 'either' ), true ) ) {
				continue;
			}
			$amount = (float) $method->get_option( 'min_amount' );
			if ( $amount > 0 && ( ! $min || $amount < $min ) ) {
				$min = $amount;
			}
		}

		return $min;
	}

	/**
	 * The amount that counts towards free shipping (after discounts, as
	 * WooCommerce counts it).
	 *
	 * @return float
	 */
	public static function cart_amount() {
		$cart  = WC()->cart;
		$total = (float) $cart->get_displayed_subtotal();
		if ( $cart->display_prices_including_tax() ) {
			$total -= (float) $cart->get_discount_tax();
		}
		return max( 0, $total - (float) $cart->get_discount_total() );
	}

	/**
	 * The goals the bar counts towards, cheapest first: free shipping and
	 * the free gift, whichever are on.
	 *
	 * @param array $settings Settings.
	 * @return array[] Each: type, amount, message, success, label.
	 */
	public static function goals( array $settings ) {
		$goals = array();

		$shipping = $settings['free_shipping'] ? self::free_threshold() : 0;
		if ( $shipping > 0 ) {
			$goals[] = array(
				'type'    => 'shipping',
				'amount'  => (float) $shipping,
				'message' => $settings['free_message'],
				'success' => $settings['free_success'],
				'label'   => __( 'Free shipping', 'kevlo-cart' ),
			);
		}

		foreach ( KEVLO_Side_Cart_Gift::tiers() as $tier ) {
			// A gift with no amount ("buy the camera, get a strap") isn't a
			// goal; one for certain products, or with conditions, shows once
			// this cart could get it.
			if ( $tier['amount'] <= 0 || ! KEVLO_Side_Cart_Gift::available( $tier ) ) {
				continue;
			}
			// A gift with choices: they pick in the cart, so the bar doesn't name one.
			$name = count( $tier['options'] ) > 1 ? __( 'gift of your choice', 'kevlo-cart' ) : wp_strip_all_tags( $tier['product']->get_name() );
			if ( $tier['quantity'] > 1 ) {
				/* translators: 1: how many, 2: product. */
				$name = sprintf( __( '%1$d × %2$s', 'kevlo-cart' ), $tier['quantity'], $name );
			}
			$goals[] = array(
				'type'    => 'gift',
				'amount'  => $tier['amount'],
				'message' => str_replace( '{product}', $name, $settings['gift_message'] ),
				'success' => str_replace( '{product}', $name, $settings['gift_success'] ),
				'label'   => __( 'Free gift', 'kevlo-cart' ),
			);
		}

		foreach ( $settings['discounts'] as $tier ) {
			$percent = (string) $tier['percent'];
			$goals[] = array(
				'type'    => 'discount',
				'amount'  => (float) $tier['amount'],
				'message' => str_replace( '{percent}', $percent, $settings['discount_message'] ),
				'success' => str_replace( '{percent}', $percent, $settings['discount_success'] ),
				/* translators: %s: percent off. */
				'label'   => sprintf( __( '%s%% off', 'kevlo-cart' ), $percent ),
			);
		}

		usort(
			$goals,
			static function ( $a, $b ) {
				return $a['amount'] <=> $b['amount'];
			}
		);

		/**
		 * Filters the goals on Kevlo Cart's progress bar.
		 *
		 * @param array[] $goals    Goals: type, amount, message, success, label.
		 * @param array   $settings Settings.
		 */
		return array_values( (array) apply_filters( 'kevlo_side_cart_goals', $goals, $settings ) );
	}

	/**
	 * Where each goal's marker sits on the bar, in percent: by its amount,
	 * but never closer than a label's width to the next one, so goals at
	 * $100 and $101 (or both at $100) each keep their own marker and label.
	 * The last goal is at the end of the bar.
	 *
	 * @param array[] $goals Goals, cheapest first.
	 * @return float[] Percent for each goal.
	 */
	public static function positions( array $goals ) {
		$count = count( $goals );
		if ( ! $count ) {
			return array();
		}
		$top = (float) $goals[ $count - 1 ]['amount'];
		$gap = min( 22.0, 88.0 / $count );
		$pos = array();
		foreach ( $goals as $goal ) {
			$pos[] = $top > 0 ? (float) $goal['amount'] / $top * 100 : 100.0;
		}
		// From the end, each at least a gap before the next…
		for ( $i = $count - 2; $i >= 0; $i-- ) {
			$pos[ $i ] = min( $pos[ $i ], $pos[ $i + 1 ] - $gap );
		}
		// …and from the start, never off the bar's left end.
		for ( $i = 0; $i < $count; $i++ ) {
			$pos[ $i ] = max( $pos[ $i ], 0 === $i ? $gap / 2 : $pos[ $i - 1 ] + $gap );
		}
		return array_map(
			static function ( $p ) {
				return round( min( 100.0, $p ), 1 );
			},
			$pos
		);
	}

	/**
	 * How full the bar is, in percent: it reaches each marker exactly when
	 * the cart reaches that goal's amount.
	 *
	 * @param array[] $goals     Goals, cheapest first.
	 * @param float[] $positions From positions().
	 * @param float   $amount    The cart's amount.
	 * @return float
	 */
	public static function fill( array $goals, array $positions, $amount ) {
		$from_amount = 0.0;
		$from_pos    = 0.0;
		foreach ( $goals as $i => $goal ) {
			$to = (float) $goal['amount'];
			if ( $amount >= $to ) {
				$from_amount = $to;
				$from_pos    = $positions[ $i ];
				continue;
			}
			$share = $to > $from_amount ? ( $amount - $from_amount ) / ( $to - $from_amount ) : 0;
			return round( $from_pos + $share * ( $positions[ $i ] - $from_pos ), 1 );
		}
		return 100.0;
	}

	/**
	 * The goals, in the look chosen in the settings: cards with a ring each
	 * (the default), a bar in steps, a row each, one compact line, or the
	 * classic bar with a marker for each goal.
	 *
	 * @param array $settings Settings.
	 * @return string
	 */
	public static function goals_html( array $settings ) {
		$goals = self::goals( $settings );
		if ( ! $goals ) {
			return '';
		}

		$amount = self::cart_amount();
		$next   = null;
		foreach ( $goals as $goal ) {
			if ( $amount < $goal['amount'] ) {
				$next = $goal;
				break;
			}
		}
		$message = $next ? self::goal_text( $next, $amount ) : $goals[ count( $goals ) - 1 ]['success'];
		$style   = isset( $settings['goals_style'] ) && in_array( $settings['goals_style'], KEVLO_Side_Cart_Settings::GOALS_STYLES, true ) ? $settings['goals_style'] : 'cards';

		switch ( $style ) {
			case 'classic':
				return self::goals_classic_html( $goals, $amount, $next, $message );
			case 'rows':
				return self::goals_rows_html( $goals, $amount, $next );
			case 'steps':
				return self::goals_steps_html( $goals, $amount, $next, $message );
			case 'compact':
				return self::goals_compact_html( $goals, $amount, $next, $message );
		}
		return self::goals_cards_html( $goals, $amount, $next, $message );
	}

	/**
	 * A goal's own words: "You're $48.00 away from free shipping", or its
	 * success message once the cart reaches it.
	 *
	 * @param array $goal   Goal.
	 * @param float $amount The cart's amount.
	 * @return string
	 */
	public static function goal_text( array $goal, $amount ) {
		if ( $amount >= $goal['amount'] ) {
			return $goal['success'];
		}
		return str_replace( '{amount}', self::goal_left( $goal, $amount ), $goal['message'] );
	}

	/**
	 * What's left to spend for a goal, as a plain price.
	 *
	 * @param array $goal   Goal.
	 * @param float $amount The cart's amount.
	 * @return string
	 */
	public static function goal_left( array $goal, $amount ) {
		return wp_strip_all_tags( wc_price( max( 0, $goal['amount'] - $amount ) ) );
	}

	/**
	 * How far from $from to $to the cart is, in whole percent.
	 *
	 * @param float $amount The cart's amount.
	 * @param float $to     The goal's amount.
	 * @param float $from   Where this stretch starts.
	 * @return int
	 */
	public static function goal_percent( $amount, $to, $from = 0.0 ) {
		if ( $amount >= $to ) {
			return 100;
		}
		if ( $to <= $from ) {
			return 0;
		}
		return (int) max( 0, min( 100, floor( ( $amount - $from ) / ( $to - $from ) * 100 ) ) );
	}

	/**
	 * The attributes that make an element a progress bar for screen readers.
	 *
	 * @param int    $percent Percent.
	 * @param string $label   What it counts towards.
	 * @return string
	 */
	private static function progress_attrs( $percent, $label ) {
		return sprintf( 'role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="%1$d" aria-label="%2$s"', $percent, esc_attr( $label ) );
	}

	/**
	 * The class for one goal: its type, and whether it's reached.
	 *
	 * @param string $base   Base class.
	 * @param array  $goal   Goal.
	 * @param float  $amount The cart's amount.
	 * @return string
	 */
	private static function goal_class( $base, array $goal, $amount ) {
		return $base . ' is-' . sanitize_html_class( $goal['type'] ) . ( $amount >= $goal['amount'] ? ' is-done' : '' );
	}

	/**
	 * The box around every look.
	 *
	 * @param string    $style  Look.
	 * @param array|null $next  The next goal, if any.
	 * @param string    $inner  Its contents, escaped.
	 * @param string    $extra  More classes.
	 * @return string
	 */
	private static function goals_box( $style, $next, $inner, $extra = '' ) {
		return sprintf(
			'<div class="kevlo-sc-free kevlo-sc-rewards kevlo-sc-rewards--%1$s%2$s%3$s">%4$s</div>',
			esc_attr( $style ),
			$next ? '' : ' is-done',
			$extra ? ' ' . esc_attr( $extra ) : '',
			$inner
		);
	}

	/**
	 * Cards: one for each goal, with a ring that fills as the cart grows.
	 * Shows three at most: the next goals to reach (or, once all are
	 * reached, the last three); the count says how many there are in all.
	 *
	 * @param array[]    $goals   Goals, cheapest first.
	 * @param float      $amount  The cart's amount.
	 * @param array|null $next    The next goal, if any.
	 * @param string     $message What the cart says.
	 * @return string
	 */
	public static function goals_cards_html( array $goals, $amount, $next, $message ) {
		$done = 0;
		foreach ( $goals as $goal ) {
			$done += $amount >= $goal['amount'] ? 1 : 0;
		}
		$start = max( 0, min( $done, count( $goals ) - 3 ) );
		$cards = '';
		foreach ( array_slice( $goals, $start, 3 ) as $goal ) {
			$percent = self::goal_percent( $amount, $goal['amount'] );
			$cards  .= sprintf(
				'<li class="%1$s"><span class="kevlo-sc-ring" %2$s><svg viewBox="0 0 44 44" width="48" height="48" aria-hidden="true"><circle class="kevlo-sc-ring__track" cx="22" cy="22" r="18" fill="none"/>%3$s</svg><span class="kevlo-sc-ring__icon">%4$s</span></span><span class="kevlo-sc-card__name">%5$s</span><span class="kevlo-sc-card__left">%6$s</span></li>',
				esc_attr( self::goal_class( 'kevlo-sc-card', $goal, $amount ) ),
				self::progress_attrs( $percent, $goal['label'] ),
				$percent > 0 ? sprintf( '<circle class="kevlo-sc-ring__fill" cx="22" cy="22" r="18" fill="none" pathlength="100" stroke-dasharray="%d 100"/>', $percent ) : '',
				self::goal_icon( $goal['type'] ), // Static SVG.
				esc_html( $goal['label'] ),
				esc_html(
					$percent >= 100
						? __( 'Unlocked', 'kevlo-cart' )
						/* translators: %s: amount left to spend. */
						: sprintf( __( '%s to go', 'kevlo-cart' ), self::goal_left( $goal, $amount ) )
				)
			);
		}

		$head = sprintf(
			'<p class="kevlo-sc-rewards__head"><span>%1$s</span><span class="kevlo-sc-rewards__count">%2$s</span></p>',
			esc_html( $message ),
			/* translators: 1: goals reached, 2: all goals. */
			esc_html( sprintf( __( '%1$d of %2$d unlocked', 'kevlo-cart' ), $done, count( $goals ) ) )
		);

		return self::goals_box( 'cards', $next, $head . '<ul class="kevlo-sc-cards">' . $cards . '</ul>' );
	}

	/**
	 * Steps: the next goal in words, over a bar in equal steps, one for each
	 * goal, so goals close together never crowd each other.
	 *
	 * @param array[]    $goals   Goals, cheapest first.
	 * @param float      $amount  The cart's amount.
	 * @param array|null $next    The next goal, if any.
	 * @param string     $message What the cart says.
	 * @return string
	 */
	public static function goals_steps_html( array $goals, $amount, $next, $message ) {
		$steps = '';
		$from  = 0.0;
		foreach ( $goals as $goal ) {
			$percent = self::goal_percent( $amount, $goal['amount'], $from );
			$from    = (float) $goal['amount'];
			$steps  .= sprintf(
				'<li class="%1$s"><span class="kevlo-sc-step__bar" %2$s><span style="width:%3$d%%"></span></span><span class="kevlo-sc-step__name">%4$s<span>%5$s</span></span><span class="kevlo-sc-step__amount">%6$s</span></li>',
				esc_attr( self::goal_class( 'kevlo-sc-step', $goal, $amount ) . ( $next === $goal ? ' is-next' : '' ) ),
				self::progress_attrs( $percent, $goal['label'] ),
				$percent,
				self::goal_icon( $goal['type'] ), // Static SVG.
				esc_html( $goal['label'] ),
				esc_html( wp_strip_all_tags( wc_price( $goal['amount'] ) ) )
			);
		}
		return self::goals_box( 'steps', $next, '<p>' . esc_html( $message ) . '</p><ol class="kevlo-sc-steps">' . $steps . '</ol>', count( $goals ) > 3 ? 'is-many' : '' );
	}

	/**
	 * Rows: each goal in its own words, with its own bar.
	 *
	 * @param array[]    $goals  Goals, cheapest first.
	 * @param float      $amount The cart's amount.
	 * @param array|null $next   The next goal, if any.
	 * @return string
	 */
	public static function goals_rows_html( array $goals, $amount, $next ) {
		$rows = '';
		foreach ( $goals as $goal ) {
			$percent = self::goal_percent( $amount, $goal['amount'] );
			$rows   .= sprintf(
				'<li class="%1$s"><span class="kevlo-sc-reward__icon">%2$s</span><span class="kevlo-sc-reward__body"><span class="kevlo-sc-reward__text">%3$s</span>%4$s</span></li>',
				esc_attr( self::goal_class( 'kevlo-sc-reward', $goal, $amount ) ),
				self::goal_icon( $percent >= 100 ? 'done' : $goal['type'] ), // Static SVG.
				esc_html( self::goal_text( $goal, $amount ) ),
				$percent >= 100 ? '' : sprintf( '<span class="kevlo-sc-reward__bar" %1$s><span style="width:%2$d%%"></span></span>', self::progress_attrs( $percent, $goal['label'] ), $percent )
			);
		}
		return self::goals_box( 'rows', $next, '<ul class="kevlo-sc-rewards__list">' . $rows . '</ul>' );
	}

	/**
	 * Compact: one line for the next goal, and a button that shows the others.
	 *
	 * @param array[]    $goals   Goals, cheapest first.
	 * @param float      $amount  The cart's amount.
	 * @param array|null $next    The next goal, if any.
	 * @param string     $message What the cart says.
	 * @return string
	 */
	public static function goals_compact_html( array $goals, $amount, $next, $message ) {
		$from = 0.0;
		foreach ( $goals as $goal ) {
			if ( $next && $goal === $next ) {
				break;
			}
			$from = (float) $goal['amount'];
		}
		$percent = $next ? self::goal_percent( $amount, $next['amount'], $from ) : 100;
		$others  = array_values(
			array_filter(
				$goals,
				static function ( $goal ) use ( $next ) {
					return $goal !== $next;
				}
			)
		);

		$more   = '';
		$toggle = '';
		if ( $others ) {
			foreach ( $others as $goal ) {
				$reached = $amount >= $goal['amount'];
				$more   .= sprintf(
					'<li class="%1$s">%2$s<span>%3$s</span><span class="kevlo-sc-compact__left">%4$s</span></li>',
					esc_attr( self::goal_class( 'kevlo-sc-compact__goal', $goal, $amount ) ),
					self::goal_icon( $reached ? 'done' : $goal['type'] ), // Static SVG.
					esc_html( $goal['label'] ),
					esc_html(
						$reached
							? __( 'Unlocked', 'kevlo-cart' )
							/* translators: %s: amount left to spend. */
							: sprintf( __( '%s to go', 'kevlo-cart' ), self::goal_left( $goal, $amount ) )
					)
				);
			}
			$toggle = sprintf(
				'<button type="button" class="kevlo-sc-compact__toggle" aria-expanded="false" aria-controls="kevlo-sc-compact-more" data-kevlo-sc-goals-toggle><span class="kevlo-sc-compact__show">%1$s</span><span class="kevlo-sc-compact__hide">%2$s</span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>',
				/* translators: %d: how many more goals. */
				esc_html( sprintf( __( '+%d more', 'kevlo-cart' ), count( $others ) ) ),
				esc_html__( 'Hide', 'kevlo-cart' )
			);
		}

		$inner = sprintf(
			'<div class="kevlo-sc-compact__row">%1$s<p>%2$s</p>%3$s</div><span class="kevlo-sc-compact__bar" %4$s><span style="width:%5$d%%"></span></span>%6$s',
			self::goal_icon( $next ? $next['type'] : 'done' ), // Static SVG.
			esc_html( $message ),
			$toggle,
			self::progress_attrs( $percent, $next ? $next['label'] : __( 'Progress towards your rewards', 'kevlo-cart' ) ),
			$percent,
			$more ? '<ul class="kevlo-sc-compact__more" id="kevlo-sc-compact-more" hidden>' . $more . '</ul>' : ''
		);
		return self::goals_box( 'compact', $next, $inner );
	}

	/**
	 * Classic: one bar, with a marker for each goal.
	 *
	 * @param array[]    $goals   Goals, cheapest first.
	 * @param float      $amount  The cart's amount.
	 * @param array|null $next    The next goal, if any.
	 * @param string     $message What the cart says.
	 * @return string
	 */
	public static function goals_classic_html( array $goals, $amount, $next, $message ) {
		$positions = self::positions( $goals );
		$percent   = self::fill( $goals, $positions, $amount );

		// A marker and label for each goal, even two at one amount.
		$markers = '';
		foreach ( $goals as $i => $goal ) {
			$markers .= sprintf(
				'<li class="kevlo-sc-goal is-%1$s%2$s%3$s" style="left:%4$s%%"><span class="kevlo-sc-goal__icons"><span class="kevlo-sc-goal__icon">%5$s</span></span><span class="kevlo-sc-goal__label">%6$s <small>%7$s</small></span></li>',
				esc_attr( $goal['type'] ),
				$amount >= $goal['amount'] ? ' is-done' : '',
				$positions[ $i ] >= 100 ? ' is-end' : '',
				esc_attr( (string) $positions[ $i ] ),
				self::goal_icon( $goal['type'] ), // Static SVG.
				esc_html( $goal['label'] ),
				esc_html( wp_strip_all_tags( wc_price( $goal['amount'] ) ) )
			);
		}

		return sprintf(
			'<div class="kevlo-sc-free kevlo-sc-goals%1$s"><p>%2$s</p><div class="kevlo-sc-goals__track"><div class="kevlo-sc-free__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="%3$d" aria-label="%4$s"><span style="width:%3$s%%"></span></div><ul class="kevlo-sc-goals__marks">%5$s</ul></div></div>',
			$next ? '' : ' is-done',
			esc_html( $message ),
			$percent,
			esc_attr__( 'Progress towards your rewards', 'kevlo-cart' ),
			$markers // Escaped while built.
		);
	}

	/**
	 * The discount goal reached (the highest), if any: [ amount, percent ].
	 *
	 * @return array|null
	 */
	public static function discount_reached() {
		$settings = KEVLO_Side_Cart_Settings::get();
		if ( ! $settings['enabled'] || ! $settings['discounts'] || ! WC()->cart ) {
			return null;
		}
		$amount = self::cart_amount();
		$best   = null;
		foreach ( $settings['discounts'] as $tier ) {
			if ( $amount >= $tier['amount'] ) {
				$best = $tier;
			}
		}
		return $best;
	}

	/**
	 * What the discount goal reached takes off, if any: [ label, amount ].
	 *
	 * @return array|null
	 */
	public static function discount_line() {
		$tier = self::discount_reached();
		if ( ! $tier ) {
			return null;
		}
		$off = round( self::cart_amount() * $tier['percent'] / 100, wc_get_price_decimals() );
		if ( $off <= 0 ) {
			return null;
		}
		return array(
			'label'  => sprintf(
				/* translators: 1: percent off, 2: amount spent. */
				__( '%1$s%% off orders over %2$s', 'kevlo-cart' ),
				$tier['percent'],
				wp_strip_all_tags( wc_price( $tier['amount'] ) )
			),
			'amount' => $off,
		);
	}

	/**
	 * "Spend $100, get 10% off": the highest discount goal reached comes off
	 * the order, as its own line in the cart, checkout and order.
	 *
	 * @param WC_Cart $cart Cart.
	 */
	public static function apply_discount( $cart ) {
		$line = self::discount_line();
		if ( $line ) {
			$cart->add_fee( $line['label'], -$line['amount'], false );
		}
	}

	/**
	 * Kept for code that called the single free-shipping bar.
	 *
	 * @param array $settings Settings.
	 * @return string
	 */
	public static function free_shipping_html( array $settings ) {
		return self::goals_html( $settings );
	}

	/**
	 * A goal's icon.
	 *
	 * @param string $type shipping | gift | discount | done (a tick).
	 * @return string
	 */
	public static function goal_icon( $type ) {
		$paths = array(
			'shipping' => '<path d="M3 6h11v10H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
			'gift'     => '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3.5-5.5-3.5-5.5-1S12 8 12 8s5.5 1.5 5.5-1S13.5 4.5 12 8"/>',
			'discount' => '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="8" cy="8" r="1.5"/>',
			'done'     => '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
		);
		return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . ( isset( $paths[ $type ] ) ? $paths[ $type ] : $paths['gift'] ) . '</svg>';
	}

	/*
	 * ------------------------------------------------------------------
	 * Suggestions
	 * ------------------------------------------------------------------
	 */

	/**
	 * Products to suggest ("You may also like"), as many as the settings say
	 * (1 to 3). In this order, and never one already in the cart or a free
	 * gift:
	 *
	 *  1. The cross-sells set on the cart's products (Linked products).
	 *  2. Their upsells.
	 *  3. Best sellers from the categories the cart's products are in, the
	 *     category most of them share first (3 of 5 in "Peptides" means
	 *     "Peptides" before the others).
	 *
	 * @return WC_Product[]
	 */
	public static function suggestions() {
		$cart = WC()->cart;
		if ( ! $cart || $cart->is_empty() ) {
			return array();
		}

		$max     = (int) KEVLO_Side_Cart_Settings::value( 'suggestions_max' );
		$max     = $max > 0 ? $max : 2;
		$in_cart = array();
		$cross   = array();
		$up      = array();
		$cats    = array();
		foreach ( $cart->get_cart() as $item ) {
			$id = (int) $item['product_id'];
			if ( in_array( $id, $in_cart, true ) ) {
				continue;
			}
			$in_cart[] = $id;
			$product   = wc_get_product( $id );
			if ( $product ) {
				$cross = array_merge( $cross, $product->get_cross_sell_ids() );
				$up    = array_merge( $up, $product->get_upsell_ids() );
				foreach ( $product->get_category_ids() as $cat ) {
					$cats[ $cat ] = ( isset( $cats[ $cat ] ) ? $cats[ $cat ] : 0 ) + 1;
				}
			}
		}

		// Never suggest a free gift: they arrive on their own.
		$skip = array_merge( $in_cart, KEVLO_Side_Cart_Gift::product_ids() );

		$out  = array();
		$take = static function ( $ids ) use ( &$out, &$skip, $max ) {
			foreach ( $ids as $id ) {
				if ( count( $out ) >= $max ) {
					return;
				}
				$id = (int) $id;
				if ( in_array( $id, $skip, true ) ) {
					continue;
				}
				$skip[]  = $id;
				$product = wc_get_product( $id );
				if ( $product && $product->is_type( 'simple' ) && $product->is_purchasable() && $product->is_in_stock() && 'publish' === $product->get_status() ) {
					$out[] = $product;
				}
			}
		};

		$take( $cross );
		$take( $up );

		// Nothing (or not enough) linked: best sellers from the same categories.
		// ("Uncategorized" says nothing about what goes together.)
		unset( $cats[ (int) get_option( 'default_product_cat' ) ] );
		if ( count( $out ) < $max && $cats ) {
			arsort( $cats );
			foreach ( array_keys( $cats ) as $cat ) {
				if ( count( $out ) >= $max ) {
					break;
				}
				$term = get_term( $cat, 'product_cat' );
				if ( ! $term || is_wp_error( $term ) ) {
					continue;
				}
				$take(
					wc_get_products(
						array(
							'status'       => 'publish',
							'type'         => 'simple',
							'category'     => array( $term->slug ),
							'stock_status' => 'instock',
							'orderby'      => 'popularity',
							'limit'        => $max + count( $skip ),
							'exclude'      => $skip,
							'return'       => 'ids',
						)
					)
				);
			}
		}

		/**
		 * Filters the products Kevlo Cart suggests.
		 *
		 * @param WC_Product[] $out Products.
		 */
		return (array) apply_filters( 'kevlo_side_cart_suggestions', $out );
	}

	/*
	 * ------------------------------------------------------------------
	 * The panel
	 * ------------------------------------------------------------------
	 */

	/**
	 * The drawer's contents.
	 *
	 * @return string
	 */
	public static function panel_html() {
		$settings = KEVLO_Side_Cart_Settings::get();
		$cart     = WC()->cart;

		ob_start();
		include KEVLO_CART_DIR . 'templates/panel.php';
		return (string) ob_get_clean();
	}

	/*
	 * ------------------------------------------------------------------
	 * AJAX
	 * ------------------------------------------------------------------
	 */

	/**
	 * Change a line's quantity (0 removes it), then send the fragments.
	 */
	public static function ajax_update() {
		check_ajax_referer( 'kevlo-side-cart', 'security' );

		$key = isset( $_POST['key'] ) ? sanitize_text_field( wp_unslash( $_POST['key'] ) ) : '';
		$qty = isset( $_POST['quantity'] ) ? max( 0, (int) $_POST['quantity'] ) : 0;

		self::set_quantity( $key, $qty );
		WC_AJAX::get_refreshed_fragments();
	}

	/**
	 * Set a line's quantity within its limits.
	 *
	 * @param string $key Cart item key.
	 * @param int    $qty Quantity.
	 * @return bool
	 */
	public static function set_quantity( $key, $qty ) {
		$item = WC()->cart->get_cart_item( $key );
		if ( ! $item ) {
			return false;
		}
		if ( 0 === $qty ) {
			return WC()->cart->remove_cart_item( $key );
		}

		$max = $item['data']->is_sold_individually() ? 1 : $item['data']->get_max_purchase_quantity();
		if ( $max > 0 ) {
			$qty = min( $qty, $max );
		}
		return WC()->cart->set_quantity( $key, $qty, true );
	}

	/**
	 * Apply a coupon, then send the fragments with a message.
	 */
	public static function ajax_coupon() {
		check_ajax_referer( 'kevlo-side-cart', 'security' );

		$code = isset( $_POST['code'] ) ? wc_format_coupon_code( sanitize_text_field( wp_unslash( $_POST['code'] ) ) ) : '';
		if ( '' !== $code ) {
			WC()->cart->apply_coupon( $code );
		}

		// Show WooCommerce's message inside the drawer instead of on the next page.
		$notices = wc_get_notices();
		wc_clear_notices();
		$messages = array();
		foreach ( array( 'error', 'success', 'notice' ) as $type ) {
			foreach ( isset( $notices[ $type ] ) ? $notices[ $type ] : array() as $notice ) {
				$messages[] = array(
					'type' => $type,
					'text' => wp_strip_all_tags( is_array( $notice ) ? $notice['notice'] : $notice ),
				);
			}
		}
		WC()->session->set( 'kevlo_side_cart_message', $messages ? $messages[0] : null );

		WC_AJAX::get_refreshed_fragments();
	}
}
