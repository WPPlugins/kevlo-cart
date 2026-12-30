<?php
/**
 * Kevlo Cart settings.
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * Settings storage.
 */
class KEVLO_Side_Cart_Settings {

	const OPTION = 'kevlo_side_cart_settings';

	/** The looks the goals can take (KEVLO_Side_Cart_Front::goals_html()). */
	const GOALS_STYLES = array( 'cards', 'steps', 'rows', 'compact', 'classic' );

	/**
	 * Defaults.
	 *
	 * @return array
	 */
	public static function defaults() {
		return array(
			'enabled'          => true,
			'open_on_add'      => true,
			'stay_on_page'     => true,
			'open_from_menu'   => true,
			'button'           => true,
			'button_desktop'   => true,
			'button_mobile'    => true,
			'button_position'  => 'right',
			'open_selector'    => '',
			'free_shipping'    => true,
			'free_mode'        => 'auto',
			'free_amount'      => 50,
			'free_message'     => __( 'You’re {amount} away from free shipping', 'kevlo-cart' ),
			'free_success'     => __( 'You’ve got free shipping!', 'kevlo-cart' ),
			'gift'             => false,
			'gift_product'     => 0,
			'gift_amount'      => 100,
			'gift_message'     => __( 'You’re {amount} away from a free {product}', 'kevlo-cart' ),
			'gift_success'     => __( 'Your free {product} is in your cart', 'kevlo-cart' ),
			'gifts'            => array(),
			// Several gifts reached: give them all, or only the best one.
			'gift_mode'        => 'all',
			'discounts'        => array(),
			'discount_message' => __( 'You’re {amount} away from {percent}% off', 'kevlo-cart' ),
			'discount_success' => __( 'You’ve unlocked {percent}% off', 'kevlo-cart' ),
			// How the goals look: cards, steps, rows, compact or classic.
			'goals_style'      => 'cards',
			'suggestions'      => true,
			// How many products "You may also like" shows: 1 to 3.
			'suggestions_max'  => 2,
			'shipping_estimate' => true,
			'change_options'   => true,
			'save_later'       => true,
			'suggestions_title' => __( 'You may also like', 'kevlo-cart' ),
			'coupon'           => true,
			'title'            => __( 'Your cart', 'kevlo-cart' ),
			'checkout_text'    => __( 'Checkout', 'kevlo-cart' ),
			'note'             => __( 'Shipping and taxes are calculated at checkout.', 'kevlo-cart' ),
			'secondary_link'   => 'continue',
			'continue_text'    => __( 'Continue shopping', 'kevlo-cart' ),
			'accent'           => '#2563eb',
			'accent_text'      => '#ffffff',
			'background'       => '#ffffff',
			'text'             => '#111827',
			'muted'            => '#4b5563',
			'border'           => '#e5e7eb',
			'icon_bg'          => '#2563eb',
			'icon_color'       => '#ffffff',
			'count_bg'         => '#111827',
			'count_text'       => '#ffffff',
			'icon_size'        => 58,
			'cta_height'       => 44,
			'font'             => '',
			'width'            => 420,
		);
	}

	/**
	 * Saved settings with defaults.
	 *
	 * @return array
	 */
	public static function get() {
		$saved = get_option( self::OPTION, array() );
		return self::normalize( is_array( $saved ) ? $saved : array() );
	}

	/**
	 * One setting.
	 *
	 * @param string $key Key.
	 * @return mixed
	 */
	public static function value( $key ) {
		$settings = self::get();
		return isset( $settings[ $key ] ) ? $settings[ $key ] : null;
	}

	/**
	 * Clean settings.
	 *
	 * @param array $data Data.
	 * @return array
	 */
	public static function normalize( array $data ) {
		$d   = self::defaults();
		$out = array();

		foreach ( array( 'enabled', 'open_on_add', 'stay_on_page', 'open_from_menu', 'button', 'free_shipping', 'gift', 'suggestions', 'coupon', 'shipping_estimate', 'change_options', 'save_later' ) as $key ) {
			$out[ $key ] = array_key_exists( $key, $data ) ? ! empty( $data[ $key ] ) : $d[ $key ];
		}

		// The floating button on computers and phones (one switch, "button", before).
		foreach ( array( 'button_desktop', 'button_mobile' ) as $key ) {
			$out[ $key ] = array_key_exists( $key, $data ) ? ! empty( $data[ $key ] ) : $out['button'];
		}
		$out['button'] = $out['button_desktop'] || $out['button_mobile'];

		$out['button_position'] = isset( $data['button_position'] ) && 'left' === $data['button_position'] ? 'left' : 'right';
		$out['secondary_link']  = isset( $data['secondary_link'] ) && in_array( $data['secondary_link'], array( 'continue', 'cart', 'none' ), true ) ? $data['secondary_link'] : $d['secondary_link'];
		$out['goals_style']     = isset( $data['goals_style'] ) && in_array( $data['goals_style'], self::GOALS_STYLES, true ) ? $data['goals_style'] : $d['goals_style'];
		$out['icon_size']       = isset( $data['icon_size'] ) && is_numeric( $data['icon_size'] ) ? max( 40, min( 80, (int) $data['icon_size'] ) ) : $d['icon_size'];
		$out['suggestions_max'] = isset( $data['suggestions_max'] ) && is_numeric( $data['suggestions_max'] ) ? max( 1, min( 3, (int) $data['suggestions_max'] ) ) : $d['suggestions_max'];
		$out['cta_height']      = isset( $data['cta_height'] ) && is_numeric( $data['cta_height'] ) ? max( 40, min( 64, (int) $data['cta_height'] ) ) : $d['cta_height'];
		$out['open_selector']   = isset( $data['open_selector'] ) ? self::clean_selector( (string) $data['open_selector'] ) : '';
		$out['font']            = isset( $data['font'] ) ? mb_substr( trim( preg_replace( '/[^\p{L}\p{N} \-]/u', '', (string) $data['font'] ) ), 0, 60 ) : '';
		$out['free_mode']       = isset( $data['free_mode'] ) && 'custom' === $data['free_mode'] ? 'custom' : 'auto';
		$out['free_amount']     = isset( $data['free_amount'] ) && is_numeric( $data['free_amount'] ) ? max( 0.0, round( (float) $data['free_amount'], 2 ) ) : (float) $d['free_amount'];
		$out['gift_product']    = isset( $data['gift_product'] ) ? absint( is_array( $data['gift_product'] ) ? reset( $data['gift_product'] ) : $data['gift_product'] ) : 0;
		$out['gift_amount']     = isset( $data['gift_amount'] ) && is_numeric( $data['gift_amount'] ) ? max( 0.0, round( (float) $data['gift_amount'], 2 ) ) : (float) $d['gift_amount'];

		// Up to three gifts, each at its own amount ("gift_product" and
		// "gift_amount" were the one gift before, and stay as the first).
		if ( array_key_exists( 'gifts', $data ) ) {
			$gifts = is_array( $data['gifts'] ) ? $data['gifts'] : array();
		} else {
			// Saved before there were tiers: the one gift is the first.
			$gifts = $out['gift_product'] ? array( array( 'product' => $out['gift_product'], 'amount' => $out['gift_amount'] ) ) : array();
		}
		$out['gifts']        = self::tiers( $gifts, 'product' );
		$out['gift_mode']    = isset( $data['gift_mode'] ) && 'best' === $data['gift_mode'] ? 'best' : 'all';
		$out['gift_product'] = $out['gifts'] ? $out['gifts'][0]['product'] : 0;
		if ( $out['gifts'] ) {
			$out['gift_amount'] = $out['gifts'][0]['amount'];
		}

		// "Spend $100, get 10% off": up to three, the highest reached applies.
		$out['discounts'] = self::tiers( isset( $data['discounts'] ) && is_array( $data['discounts'] ) ? $data['discounts'] : array(), 'percent' );
		$out['width']           = isset( $data['width'] ) ? max( 320, min( 560, (int) $data['width'] ) ) : $d['width'];

		foreach ( array( 'free_message', 'free_success', 'gift_message', 'gift_success', 'discount_message', 'discount_success', 'suggestions_title', 'title', 'checkout_text', 'note', 'continue_text' ) as $key ) {
			$value       = isset( $data[ $key ] ) ? trim( sanitize_text_field( (string) $data[ $key ] ) ) : '';
			$out[ $key ] = '' !== $value ? mb_substr( $value, 0, 160 ) : ( 'note' === $key && isset( $data[ $key ] ) ? '' : $d[ $key ] );
		}

		// The floating button followed the button colours before it had its own.
		$fallback = array(
			'icon_bg'    => isset( $data['accent'] ) ? $data['accent'] : '',
			'icon_color' => isset( $data['accent_text'] ) ? $data['accent_text'] : '',
		);
		foreach ( array( 'accent', 'accent_text', 'background', 'text', 'muted', 'border', 'icon_bg', 'icon_color', 'count_bg', 'count_text' ) as $key ) {
			$given       = isset( $data[ $key ] ) ? $data[ $key ] : ( isset( $fallback[ $key ] ) ? $fallback[ $key ] : '' );
			$color       = sanitize_hex_color( (string) $given );
			$out[ $key ] = $color ? $color : $d[ $key ];
		}

		// Kevlo Cart Pro's settings (it cleans them through the filter below);
		// kept as they are while Pro is off, so nothing is lost.
		$out['pro'] = isset( $data['pro'] ) && is_array( $data['pro'] ) ? map_deep( $data['pro'], 'sanitize_text_field' ) : array();

		/**
		 * Filters Kevlo Cart's cleaned settings (Kevlo Cart Pro cleans "pro").
		 *
		 * @param array $out  Clean settings.
		 * @param array $data Settings as given.
		 */
		return (array) apply_filters( 'kevlo_side_cart_settings', $out, $data );
	}

	/**
	 * Clean goal tiers (gifts or discounts), cheapest first.
	 *
	 * A discount needs an amount above 0, and no two share an amount. A gift
	 * needs an amount above 0, or products the cart must have ("buy the
	 * camera, get a free strap"), or conditions, or any of these together.
	 * A gift also has its quantity (1 or more), more products the
	 * shopper can choose instead, whether it's once per customer, and start
	 * and end dates.
	 *
	 * @param array  $tiers Tiers as given.
	 * @param string $what  "product" (a gift) or "percent" (a discount).
	 * @return array[] Each: amount, and product and products, or percent.
	 */
	public static function tiers( array $tiers, $what ) {
		$out = array();
		foreach ( $tiers as $tier ) {
			if ( ! is_array( $tier ) ) {
				continue;
			}
			$amount = isset( $tier['amount'] ) && is_numeric( $tier['amount'] ) ? max( 0.0, round( (float) $tier['amount'], 2 ) ) : 0.0;
			if ( 'product' === $what ) {
				$value    = isset( $tier['product'] ) ? absint( is_array( $tier['product'] ) ? reset( $tier['product'] ) : $tier['product'] ) : 0;
				$products = isset( $tier['products'] ) ? array_values( array_unique( array_filter( array_map( 'absint', (array) $tier['products'] ) ) ) ) : array();
				$rules    = KEVLO_Side_Cart_Rules::clean( isset( $tier['rules'] ) ? $tier['rules'] : array() );
				// "Only when the cart has" is a condition like the others.
				list( $rules, $folded ) = KEVLO_Side_Cart_Rules::absorb( $rules, $products, 0 );
				if ( $folded ) {
					$products = array();
				}
				if ( ! $value || ( $amount <= 0 && ! $products && ! $rules['rules'] ) ) {
					continue;
				}
				$key         = sprintf( '%012.2f|%s|%d|%s', $amount, implode( ',', $products ), $value, md5( wp_json_encode( $rules ) ) );
				$out[ $key ] = array(
					'amount'   => $amount,
					'product'  => $value,
					'products' => $products,
					'quantity' => isset( $tier['quantity'] ) ? max( 1, (int) $tier['quantity'] ) : 1,
					// More products the shopper can pick instead.
					'choices'  => array_values( array_diff( array_unique( array_filter( array_map( 'absint', isset( $tier['choices'] ) ? (array) $tier['choices'] : array() ) ) ), array( $value ) ) ),
					'once'     => ! empty( $tier['once'] ) && rest_sanitize_boolean( $tier['once'] ),
					'rules'    => $rules,
					'starts'   => KEVLO_Side_Cart_Rules::clean_date( isset( $tier['starts'] ) ? $tier['starts'] : '' ),
					'ends'     => KEVLO_Side_Cart_Rules::clean_date( isset( $tier['ends'] ) ? $tier['ends'] : '' ),
				);
				continue;
			}
			$value = isset( $tier['percent'] ) ? max( 0, min( 100, (int) $tier['percent'] ) ) : 0;
			if ( $amount <= 0 || ! $value ) {
				continue;
			}
			$out[ sprintf( '%012.2f', $amount ) ] = array(
				'amount' => $amount,
				$what    => $value,
			);
		}
		ksort( $out, SORT_STRING );
		return array_values( $out );
	}

	/**
	 * CSS selectors for the store's own "open the cart" buttons: kept to
	 * characters selectors use, so they can't break out of the page's script.
	 *
	 * @param string $selector Selectors, comma separated.
	 * @return string
	 */
	public static function clean_selector( $selector ) {
		$selector = preg_replace( '/[^A-Za-z0-9_\-\.#\[\]=:,>~+\*\s"()]/', '', $selector );
		return mb_substr( trim( preg_replace( '/\s+/', ' ', $selector ) ), 0, 200 );
	}

	/**
	 * Save settings (merged over the saved ones).
	 *
	 * @param array $data Data.
	 * @return array
	 */
	public static function save( array $data ) {
		// The one-gift settings (as recommendations apply them) change the first gift.
		if ( isset( $data['gift_product'] ) && ! isset( $data['gifts'] ) ) {
			$current       = self::get()['gifts'];
			$data['gifts'] = array_merge(
				array(
					array(
						'product' => $data['gift_product'],
						'amount'  => isset( $data['gift_amount'] ) ? $data['gift_amount'] : self::get()['gift_amount'],
					),
				),
				array_slice( $current, 1 )
			);
		}
		$settings = self::normalize( array_merge( self::get(), $data ) );
		update_option( self::OPTION, $settings );
		return $settings;
	}
}
