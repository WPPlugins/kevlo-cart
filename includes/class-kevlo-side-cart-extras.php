<?php
/**
 * Kevlo Cart: a shipping estimate, changing a product's options in the
 * cart, and saving items for later.
 *
 *   Shipping       "Shipping: $6.95 to 90210, US · Change". The cost is
 *                  WooCommerce's own for that address; shoppers can enter a
 *                  postcode and country, which is kept for checkout too.
 *   Options        A line for a variation (size, colour) gets a dropdown
 *                  for each option: picking another swaps the line for that
 *                  variation, same quantity.
 *   Save for later Moves a line out of the cart into "Saved for later" (on
 *                  the account when signed in, else the shopper's session;
 *                  saved as a guest, it joins the account on sign-in).
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * Cart extras.
 */
class KEVLO_Side_Cart_Extras {

	/**
	 * Options with this many choices or fewer show as buttons in the cart;
	 * more open a menu.
	 */
	const PILLS_UP_TO = 5;


	const SAVED = 'kevlo_side_cart_saved';

	/**
	 * Register hooks.
	 */
	public static function init() {
		add_action( 'wc_ajax_kevlo_side_cart_shipping', array( __CLASS__, 'ajax_shipping' ) );
		add_action( 'wc_ajax_kevlo_side_cart_variation', array( __CLASS__, 'ajax_variation' ) );
		add_action( 'wc_ajax_kevlo_side_cart_saved', array( __CLASS__, 'ajax_saved' ) );
		add_action( 'wp_login', array( __CLASS__, 'merge_saved' ), 10, 2 );
	}

	/*
	 * ------------------------------------------------------------------
	 * Shipping estimate
	 * ------------------------------------------------------------------
	 */

	/**
	 * The shipping line: whether to show it, the cost text and where to.
	 *
	 * @return array|null show_cost (bool), cost (HTML), where (text).
	 */
	public static function shipping() {
		$cart = WC()->cart;
		if ( ! $cart || ! $cart->needs_shipping() || ! wc_shipping_enabled() ) {
			return null;
		}
		$customer = WC()->customer;
		$where    = '';
		if ( $customer && $customer->get_shipping_country() ) {
			$where = implode( ', ', array_filter( array( $customer->get_shipping_postcode(), $customer->get_shipping_state(), $customer->get_shipping_country() ) ) );
		}

		if ( ! $cart->show_shipping() ) {
			return array(
				'show_cost' => false,
				'cost'      => '',
				'where'     => $where,
			);
		}

		$total = (float) $cart->get_shipping_total() + ( $cart->display_prices_including_tax() ? (float) $cart->get_shipping_tax() : 0 );
		$rates = 0;
		foreach ( WC()->shipping()->get_packages() as $package ) {
			$rates += isset( $package['rates'] ) ? count( $package['rates'] ) : 0;
		}

		return array(
			'show_cost' => $rates > 0,
			'cost'      => $total > 0 ? wc_price( $total ) : esc_html__( 'Free', 'kevlo-cart' ),
			'where'     => $where,
		);
	}

	/**
	 * Countries shoppers can ship to: code => name.
	 *
	 * @return array
	 */
	public static function countries() {
		return WC()->countries->get_shipping_countries();
	}

	/**
	 * Set the address to estimate shipping for (kept for checkout).
	 */
	public static function ajax_shipping() {
		check_ajax_referer( 'kevlo-side-cart', 'security' );
		$country  = isset( $_POST['country'] ) ? strtoupper( sanitize_text_field( wp_unslash( $_POST['country'] ) ) ) : '';
		$postcode = isset( $_POST['postcode'] ) ? wc_format_postcode( sanitize_text_field( wp_unslash( $_POST['postcode'] ) ), $country ) : '';

		if ( isset( self::countries()[ $country ] ) && WC()->customer ) {
			if ( '' !== $postcode && ! WC_Validation::is_postcode( $postcode, $country ) ) {
				self::message( 'error', __( 'Please enter a valid postcode.', 'kevlo-cart' ) );
			} else {
				// Same country: keep the state they had (shipping can depend on it).
				$state = WC()->customer->get_shipping_country() === $country ? WC()->customer->get_shipping_state() : '';
				WC()->customer->set_shipping_location( $country, $state, $postcode, '' );
				WC()->customer->set_billing_location( $country, $state, $postcode, '' );
				WC()->customer->set_calculated_shipping( true );
				WC()->customer->save();
				WC()->cart->calculate_totals();
			}
		}
		WC_AJAX::get_refreshed_fragments();
	}

	/*
	 * ------------------------------------------------------------------
	 * Changing options (variations)
	 * ------------------------------------------------------------------
	 */

	/**
	 * The option dropdowns for a cart line, or none.
	 *
	 * @param array $item Cart item.
	 * @return array[] Each: name (attribute_x), label, options (value => label), selected.
	 */
	public static function options( array $item ) {
		if ( empty( $item['variation_id'] ) || empty( $item['product_id'] ) ) {
			return array();
		}
		$parent = wc_get_product( $item['product_id'] );
		if ( ! $parent || ! $parent->is_type( 'variable' ) ) {
			return array();
		}

		$out = array();
		foreach ( $parent->get_variation_attributes() as $attribute => $values ) {
			$name     = 'attribute_' . sanitize_title( $attribute );
			$selected = isset( $item['variation'][ $name ] ) ? (string) $item['variation'][ $name ] : '';
			$options  = array();
			foreach ( (array) $values as $value ) {
				$label = $value;
				if ( taxonomy_exists( $attribute ) ) {
					$term  = get_term_by( 'slug', $value, $attribute );
					$label = $term ? $term->name : $value;
				}
				$options[ $value ] = $label;
			}
			if ( count( $options ) > 1 && '' !== $selected ) {
				$out[] = array(
					'name'     => $name,
					'label'    => wc_attribute_label( $attribute, $parent ),
					'options'  => $options,
					'selected' => $selected,
				);
			}
		}
		return $out;
	}

	/**
	 * Swap a line for another variation of the same product.
	 *
	 * @param string $key        Cart item key.
	 * @param array  $attributes attribute_x => value (the ones changed or all).
	 * @return string|WP_Error New cart item key.
	 */
	public static function change_variation( $key, array $attributes ) {
		$item = WC()->cart->get_cart_item( $key );
		if ( KEVLO_Side_Cart_Gift::is_gift( $item ) ) {
			return KEVLO_Side_Cart_Gift::choose( $key, $attributes );
		}
		if ( ! $item || empty( $item['variation_id'] ) ) {
			return new WP_Error( 'kevlo_side_cart', __( 'That item isn’t in your cart any more.', 'kevlo-cart' ) );
		}
		$parent = wc_get_product( $item['product_id'] );
		$wanted = array_merge( (array) $item['variation'], array_map( 'wc_clean', $attributes ) );
		$id     = $parent ? WC_Data_Store::load( 'product' )->find_matching_product_variation( $parent, $wanted ) : 0;
		$next   = $id ? wc_get_product( $id ) : null;

		if ( ! $next || ! $next->is_purchasable() || ! $next->is_in_stock() ) {
			return new WP_Error( 'kevlo_side_cart', __( 'Sorry, that option isn’t available.', 'kevlo-cart' ) );
		}
		if ( (int) $id === (int) $item['variation_id'] ) {
			return $key;
		}

		$qty  = (int) $item['quantity'];
		$data = self::item_data( $item );
		if ( ! empty( $data['kevlo_choose'] ) ) {
			$data['kevlo_chosen'] = 1; // Their pick: no more "Choose your size".
		}
		WC()->cart->remove_cart_item( $key );
		$new = WC()->cart->add_to_cart( $item['product_id'], $qty, $id, $wanted, $data );
		if ( ! $new ) {
			// Put the old one back.
			WC()->cart->add_to_cart( $item['product_id'], $qty, $item['variation_id'], $item['variation'], $data );
			return new WP_Error( 'kevlo_side_cart', __( 'Sorry, that option couldn’t be added.', 'kevlo-cart' ) );
		}
		return $new;
	}

	/**
	 * Whether the shopper picks this line's size or colour: a free gift
	 * given as a whole product, or a line another plugin marked with
	 * `kevlo_choose` (Kevlo Cart Pro's upsell offers). These show the
	 * pickers even when "Change size, colour and other options in the
	 * cart" is off.
	 *
	 * @param array $item Cart item.
	 * @return bool
	 */
	public static function shopper_picks( array $item ) {
		return ! empty( $item['variation_id'] ) && ( KEVLO_Side_Cart_Gift::choosable( $item ) || ! empty( $item['kevlo_choose'] ) );
	}

	/**
	 * Whether the shopper has picked that line's size or colour yet.
	 *
	 * @param array $item Cart item.
	 * @return bool
	 */
	public static function picked( array $item ) {
		return KEVLO_Side_Cart_Gift::is_gift( $item ) ? KEVLO_Side_Cart_Gift::picked( $item ) : ! empty( $item['kevlo_chosen'] );
	}

	/**
	 * "Choose your size", naming the line's options.
	 *
	 * @param array[] $options From options().
	 * @return string
	 */
	public static function choose_prompt( array $options ) {
		$labels = array();
		foreach ( $options as $option ) {
			$labels[] = wc_strtolower( $option['label'] );
		}
		/* translators: %s: the product's options, e.g. "size" or "size and colour". */
		return sprintf( __( 'Choose your %s', 'kevlo-cart' ), implode( ' ' . __( 'and', 'kevlo-cart' ) . ' ', $labels ) );
	}

	/**
	 * What other plugins stored on a cart line (an upsell offer's id, a
	 * gift message…), so a new size or colour keeps it.
	 *
	 * @param array $item Cart item.
	 * @return array
	 */
	private static function item_data( array $item ) {
		return array_diff_key(
			$item,
			array_flip( array( 'key', 'product_id', 'variation_id', 'variation', 'quantity', 'data', 'data_hash', 'line_tax_data', 'line_subtotal', 'line_subtotal_tax', 'line_total', 'line_tax' ) )
		);
	}

	/**
	 * Option changed in the cart.
	 */
	public static function ajax_variation() {
		check_ajax_referer( 'kevlo-side-cart', 'security' );
		$key        = isset( $_POST['key'] ) ? sanitize_text_field( wp_unslash( $_POST['key'] ) ) : '';
		$attributes = isset( $_POST['attributes'] ) && is_array( $_POST['attributes'] ) ? array_map( 'sanitize_text_field', wp_unslash( $_POST['attributes'] ) ) : array();
		$attributes = array_filter(
			$attributes,
			static function ( $name ) {
				return 0 === strpos( $name, 'attribute_' );
			},
			ARRAY_FILTER_USE_KEY
		);
		$done = self::change_variation( $key, $attributes );
		if ( is_wp_error( $done ) ) {
			self::message( 'error', $done->get_error_message() );
		}
		WC_AJAX::get_refreshed_fragments();
	}

	/*
	 * ------------------------------------------------------------------
	 * Save for later
	 * ------------------------------------------------------------------
	 */

	/**
	 * Saved items: each product_id, variation_id, variation, quantity.
	 *
	 * @return array[]
	 */
	public static function saved() {
		$list = is_user_logged_in()
			? get_user_meta( get_current_user_id(), self::SAVED, true )
			: ( WC()->session ? WC()->session->get( self::SAVED ) : array() );
		return is_array( $list ) ? array_values( $list ) : array();
	}

	/**
	 * Store the saved items.
	 *
	 * @param array[] $list Items.
	 */
	private static function store( array $list ) {
		$list = array_values( $list );
		if ( is_user_logged_in() ) {
			update_user_meta( get_current_user_id(), self::SAVED, $list );
		} elseif ( WC()->session ) {
			WC()->session->set( self::SAVED, $list );
		}
	}

	/**
	 * Move a cart line to "Saved for later".
	 *
	 * @param string $key Cart item key.
	 * @return bool
	 */
	public static function save_for_later( $key ) {
		$item = WC()->cart->get_cart_item( $key );
		if ( ! $item || KEVLO_Side_Cart_Gift::is_gift( $item ) ) {
			return false;
		}
		$list = self::saved();
		foreach ( $list as $i => $saved ) {
			if ( (int) $saved['product_id'] === (int) $item['product_id'] && (int) $saved['variation_id'] === (int) $item['variation_id'] ) {
				unset( $list[ $i ] ); // Saved again: it moves to the top.
			}
		}
		array_unshift(
			$list,
			array(
				'product_id'   => (int) $item['product_id'],
				'variation_id' => (int) $item['variation_id'],
				'variation'    => (array) $item['variation'],
				'quantity'     => (int) $item['quantity'],
			)
		);
		self::store( $list );
		WC()->cart->remove_cart_item( $key );
		return true;
	}

	/**
	 * Move a saved item back into the cart, or remove it.
	 *
	 * @param int  $index Position in the list.
	 * @param bool $to_cart Move to cart (else just remove).
	 * @return bool|WP_Error
	 */
	public static function from_saved( $index, $to_cart ) {
		$list = self::saved();
		if ( ! isset( $list[ $index ] ) ) {
			return false;
		}
		$saved = $list[ $index ];
		if ( $to_cart ) {
			$added = WC()->cart->add_to_cart( $saved['product_id'], max( 1, (int) $saved['quantity'] ), $saved['variation_id'], $saved['variation'] );
			if ( ! $added ) {
				return new WP_Error( 'kevlo_side_cart', __( 'Sorry, that item can’t be added right now.', 'kevlo-cart' ) );
			}
		}
		unset( $list[ $index ] );
		self::store( $list );
		return true;
	}

	/**
	 * Saved items that still exist, for the cart: index => [ product, quantity ].
	 *
	 * @return array
	 */
	public static function saved_products() {
		$out = array();
		foreach ( self::saved() as $i => $saved ) {
			$product = wc_get_product( $saved['variation_id'] ? $saved['variation_id'] : $saved['product_id'] );
			if ( $product && 'trash' !== $product->get_status() ) {
				$out[ $i ] = array(
					'product'  => $product,
					'quantity' => (int) $saved['quantity'],
				);
			}
		}
		return $out;
	}

	/**
	 * Save for later / move to cart / remove a saved item.
	 */
	public static function ajax_saved() {
		check_ajax_referer( 'kevlo-side-cart', 'security' );
		$do = isset( $_POST['do'] ) ? sanitize_key( wp_unslash( $_POST['do'] ) ) : '';
		if ( 'save' === $do ) {
			self::save_for_later( isset( $_POST['key'] ) ? sanitize_text_field( wp_unslash( $_POST['key'] ) ) : '' );
		} elseif ( in_array( $do, array( 'move', 'remove' ), true ) ) {
			$done = self::from_saved( isset( $_POST['index'] ) ? (int) $_POST['index'] : -1, 'move' === $do );
			if ( is_wp_error( $done ) ) {
				self::message( 'error', $done->get_error_message() );
			}
		}
		WC_AJAX::get_refreshed_fragments();
	}

	/**
	 * Saved as a guest, then signed in: the saved items join the account's.
	 *
	 * @param string  $login Login.
	 * @param WP_User $user  User.
	 */
	public static function merge_saved( $login, $user ) {
		unset( $login );
		$guest = WC()->session ? WC()->session->get( self::SAVED ) : array();
		if ( ! $guest || ! is_array( $guest ) ) {
			return;
		}
		$mine = get_user_meta( $user->ID, self::SAVED, true );
		$all  = array_merge( $guest, is_array( $mine ) ? $mine : array() );
		$seen = array();
		$out  = array();
		foreach ( $all as $saved ) {
			$id = $saved['product_id'] . ':' . $saved['variation_id'];
			if ( ! isset( $seen[ $id ] ) ) {
				$seen[ $id ] = true;
				$out[]       = $saved;
			}
		}
		update_user_meta( $user->ID, self::SAVED, $out );
		WC()->session->set( self::SAVED, null );
	}

	/**
	 * A message shown in the cart after the next refresh.
	 *
	 * @param string $type error | success.
	 * @param string $text Text.
	 */
	private static function message( $type, $text ) {
		if ( WC()->session ) {
			WC()->session->set(
				'kevlo_side_cart_message',
				array(
					'type' => $type,
					'text' => $text,
				)
			);
		}
	}
}
