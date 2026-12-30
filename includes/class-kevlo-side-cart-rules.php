<?php
/**
 * Conditions for offers: free gifts, cart upsells, order bumps and the
 * after-payment offer ("show only when the cart has a camera and no strap,
 * for returning customers in the US"), plus their start and end dates.
 *
 * Rules are { match: all|any, rules: [ { field, op, value } ] }, the shape
 * Kevlo's rule builder edits. They're checked against a cart, or against an
 * order for offers made after payment.
 *
 * Kevlo Cart and Kevlo Checkout each carry this class under their own name
 * (they install separately); keep the two the same.
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * Offer conditions.
 */
class KEVLO_Side_Cart_Rules {

	/**
	 * Register hooks.
	 */
	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
	}

	/**
	 * GET /rules/fields: what the rule builder offers.
	 */
	public static function routes() {
		register_rest_route(
			KEVLO_Side_Cart_REST::NS,
			'/rules/fields',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => static function () {
					return rest_ensure_response( array( 'groups' => self::fields() ) );
				},
				'permission_callback' => array( 'KEVLO_Side_Cart_REST', 'can_manage' ),
			)
		);
	}

	/**
	 * The conditions, for the builder.
	 *
	 * @return array[]
	 */
	public static function fields() {
		$has   = array(
			array( 'id' => 'has', 'label' => __( 'has any of', 'kevlo-cart' ), 'value' => 'list' ),
			array( 'id' => 'not_has', 'label' => __( 'has none of', 'kevlo-cart' ), 'value' => 'list' ),
		);
		$roles = array();
		foreach ( wp_roles()->get_names() as $role => $name ) {
			$roles[] = array( 'value' => $role, 'label' => translate_user_role( $name ) );
		}
		return array(
			array(
				'label'  => __( 'Cart', 'kevlo-cart' ),
				'fields' => array(
					array( 'id' => 'products', 'label' => __( 'Cart products', 'kevlo-cart' ), 'lookup' => 'any_products', 'operators' => $has, 'help' => __( 'A product with sizes or colours counts for all of them.', 'kevlo-cart' ) ),
					array( 'id' => 'categories', 'label' => __( 'Cart categories', 'kevlo-cart' ), 'lookup' => 'categories', 'operators' => $has ),
					array(
						'id'        => 'subtotal',
						'label'     => __( 'Cart amount', 'kevlo-cart' ),
						'type'      => 'money',
						'operators' => array(
							array( 'id' => 'gte', 'label' => __( 'is at least', 'kevlo-cart' ), 'value' => 'number' ),
							array( 'id' => 'lt', 'label' => __( 'is less than', 'kevlo-cart' ), 'value' => 'number' ),
						),
					),
					array(
						'id'        => 'items',
						'label'     => __( 'Number of items', 'kevlo-cart' ),
						'operators' => array(
							array( 'id' => 'gte', 'label' => __( 'is at least', 'kevlo-cart' ), 'value' => 'number' ),
							array( 'id' => 'lte', 'label' => __( 'is at most', 'kevlo-cart' ), 'value' => 'number' ),
						),
					),
				),
			),
			array(
				'label'  => __( 'Customer', 'kevlo-cart' ),
				'fields' => array(
					array(
						'id'        => 'customer',
						'label'     => __( 'Customer', 'kevlo-cart' ),
						'operators' => array( array( 'id' => 'is', 'label' => __( 'is', 'kevlo-cart' ), 'value' => 'text' ) ),
						'options'   => array(
							array( 'value' => 'new', 'label' => __( 'a first-time buyer', 'kevlo-cart' ) ),
							array( 'value' => 'returning', 'label' => __( 'a returning customer', 'kevlo-cart' ) ),
							array( 'value' => 'logged_in', 'label' => __( 'logged in', 'kevlo-cart' ) ),
							array( 'value' => 'guest', 'label' => __( 'a guest', 'kevlo-cart' ) ),
						),
					),
					array(
						'id'        => 'role',
						'label'     => __( 'Account role', 'kevlo-cart' ),
						'options'   => $roles,
						'operators' => array(
							array( 'id' => 'in', 'label' => __( 'is one of', 'kevlo-cart' ), 'value' => 'list' ),
							array( 'id' => 'not_in', 'label' => __( 'is none of', 'kevlo-cart' ), 'value' => 'list' ),
						),
					),
					array(
						'id'        => 'country',
						'label'     => __( 'Shipping country', 'kevlo-cart' ),
						'lookup'    => 'countries',
						'operators' => array(
							array( 'id' => 'in', 'label' => __( 'is one of', 'kevlo-cart' ), 'value' => 'list' ),
							array( 'id' => 'not_in', 'label' => __( 'is none of', 'kevlo-cart' ), 'value' => 'list' ),
						),
						'help'      => __( 'Known once the shopper enters an address or estimates shipping; until then, “is none of” holds and “is one of” doesn’t.', 'kevlo-cart' ),
					),
				),
			),
		);
	}

	/**
	 * Clean rules as given.
	 *
	 * @param mixed $tree Rules.
	 * @return array
	 */
	public static function clean( $tree ) {
		$out = array(
			'match' => is_array( $tree ) && isset( $tree['match'] ) && 'any' === $tree['match'] ? 'any' : 'all',
			'rules' => array(),
		);
		$ops = array(
			'products'   => array( 'has', 'not_has' ),
			'categories' => array( 'has', 'not_has' ),
			'subtotal'   => array( 'gte', 'lt' ),
			'items'      => array( 'gte', 'lte' ),
			'customer'   => array( 'is' ),
			'role'       => array( 'in', 'not_in' ),
			'country'    => array( 'in', 'not_in' ),
		);
		$rules = is_array( $tree ) && isset( $tree['rules'] ) && is_array( $tree['rules'] ) ? $tree['rules'] : array();
		foreach ( $rules as $rule ) {
			$field = is_array( $rule ) && isset( $rule['field'] ) ? (string) $rule['field'] : '';
			$op    = isset( $rule['op'] ) ? (string) $rule['op'] : '';
			if ( ! isset( $ops[ $field ] ) || ! in_array( $op, $ops[ $field ], true ) ) {
				continue;
			}
			$value = isset( $rule['value'] ) ? $rule['value'] : '';
			switch ( $field ) {
				case 'products':
				case 'categories':
					$value = array_values( array_unique( array_filter( array_map( 'absint', (array) $value ) ) ) );
					break;
				case 'subtotal':
					$value = is_numeric( $value ) ? max( 0.0, round( (float) $value, 2 ) ) : null;
					break;
				case 'items':
					$value = is_numeric( $value ) ? max( 0, (int) $value ) : null;
					break;
				case 'customer':
					$value = in_array( $value, array( 'new', 'returning', 'logged_in', 'guest' ), true ) ? $value : null;
					break;
				case 'role':
					$value = array_values( array_filter( array_map( 'sanitize_key', (array) $value ) ) );
					break;
				case 'country':
					$value = array_values( array_filter( array_map( static function ( $code ) {
						return preg_match( '/^[A-Za-z]{2}$/', (string) $code ) ? strtoupper( (string) $code ) : '';
					}, (array) $value ) ) );
					break;
			}
			if ( null === $value || array() === $value ) {
				continue;
			}
			$out['rules'][] = array(
				'field' => $field,
				'op'    => $op,
				'value' => $value,
			);
		}
		return $out;
	}

	/**
	 * Fold an offer's older quick rules ("only when the cart has these
	 * products", "at least $X") into its conditions, so there's one place
	 * for them. Only when the conditions are "all of these" (or empty), so
	 * what the offer does doesn't change.
	 *
	 * @param array   $tree     Rules (cleaned).
	 * @param int[]   $products Products the cart must have (any of).
	 * @param float   $minimum  Amount the cart must reach (0: none).
	 * @return array [ rules, whether both were folded in ].
	 */
	public static function absorb( array $tree, array $products, $minimum ) {
		if ( ( ! $products && $minimum <= 0 ) || ( $tree['rules'] && 'all' !== $tree['match'] ) ) {
			return array( $tree, ! $products && $minimum <= 0 );
		}
		$add = array();
		if ( $products ) {
			$add[] = array(
				'field' => 'products',
				'op'    => 'has',
				'value' => array_values( array_map( 'intval', $products ) ),
			);
		}
		if ( $minimum > 0 ) {
			$add[] = array(
				'field' => 'subtotal',
				'op'    => 'gte',
				'value' => round( (float) $minimum, 2 ),
			);
		}
		$tree['match'] = 'all';
		$tree['rules'] = array_merge( $add, $tree['rules'] );
		return array( $tree, true );
	}

	/**
	 * A date (Y-m-d) as given, or ''.
	 *
	 * @param mixed $date Date.
	 * @return string
	 */
	public static function clean_date( $date ) {
		$date = is_string( $date ) ? trim( $date ) : '';
		return preg_match( '/^\d{4}-\d{2}-\d{2}$/', $date ) && checkdate( (int) substr( $date, 5, 2 ), (int) substr( $date, 8, 2 ), (int) substr( $date, 0, 4 ) ) ? $date : '';
	}

	/**
	 * Whether today (in the store's time zone) is within an offer's dates.
	 * Either can be empty; the end date is the last day it runs.
	 *
	 * @param array $offer Offer with starts and ends.
	 * @return bool
	 */
	public static function in_dates( array $offer ) {
		$today  = wp_date( 'Y-m-d' );
		$starts = isset( $offer['starts'] ) ? (string) $offer['starts'] : '';
		$ends   = isset( $offer['ends'] ) ? (string) $offer['ends'] : '';
		return ( '' === $starts || $today >= $starts ) && ( '' === $ends || $today <= $ends );
	}

	/**
	 * What the rules look at, for a cart.
	 *
	 * @param WC_Cart       $cart Cart.
	 * @param callable|null $skip Lines to leave out (gifts, accepted offers).
	 * @return array
	 */
	public static function cart_context( $cart, $skip = null ) {
		$lines = array();
		foreach ( $cart ? $cart->get_cart() : array() as $item ) {
			if ( $skip && call_user_func( $skip, $item ) ) {
				continue;
			}
			$lines[] = array(
				'product_id'   => (int) $item['product_id'],
				'variation_id' => isset( $item['variation_id'] ) ? (int) $item['variation_id'] : 0,
				'quantity'     => (int) $item['quantity'],
				'total'        => (float) $item['data']->get_price() * (int) $item['quantity'],
			);
		}
		$customer = function_exists( 'WC' ) && WC()->customer ? WC()->customer : null;
		$country  = $customer ? ( $customer->get_shipping_country() ? $customer->get_shipping_country() : $customer->get_billing_country() ) : '';
		// The country WooCommerce assumes before an address is entered isn't the shopper's.
		if ( $customer && ! $customer->get_shipping_postcode() && ! $customer->get_billing_postcode() && ! $customer->get_shipping_city() && ! $customer->get_billing_city() && ! $customer->get_shipping_state() && ! $customer->get_billing_state() ) {
			$country = '';
		}
		return self::context( $lines, get_current_user_id(), $customer ? (string) $customer->get_billing_email() : '', $country, 0 );
	}

	/**
	 * What the rules look at, for an order (offers after payment).
	 *
	 * @param WC_Order $order Order.
	 * @return array
	 */
	public static function order_context( WC_Order $order ) {
		$lines = array();
		foreach ( $order->get_items() as $item ) {
			$lines[] = array(
				'product_id'   => (int) $item->get_product_id(),
				'variation_id' => (int) $item->get_variation_id(),
				'quantity'     => (int) $item->get_quantity(),
				'total'        => (float) $item->get_total(),
			);
		}
		$country = $order->get_shipping_country() ? $order->get_shipping_country() : $order->get_billing_country();
		return self::context( $lines, (int) $order->get_customer_id(), (string) $order->get_billing_email(), (string) $country, $order->get_id() );
	}

	/**
	 * The context from lines and the customer.
	 *
	 * @param array[] $lines    Lines: product_id, variation_id, quantity, total.
	 * @param int     $user_id  Customer's account.
	 * @param string  $email    Customer's email (for guests).
	 * @param string  $country  Shipping country.
	 * @param int     $order_id The order itself (not counted as a past order).
	 * @return array
	 */
	private static function context( array $lines, $user_id, $email, $country, $order_id ) {
		$products   = array();
		$categories = array();
		$subtotal   = 0.0;
		$items      = 0;
		foreach ( $lines as $line ) {
			$products[] = $line['product_id'];
			if ( $line['variation_id'] ) {
				$products[] = $line['variation_id'];
			}
			foreach ( wc_get_product_term_ids( $line['product_id'], 'product_cat' ) as $term ) {
				$categories[] = (int) $term;
				foreach ( get_ancestors( $term, 'product_cat', 'taxonomy' ) as $parent ) {
					$categories[] = (int) $parent;
				}
			}
			$subtotal += $line['total'];
			$items    += $line['quantity'];
		}
		$user = $user_id ? get_userdata( $user_id ) : null;
		return array(
			'products'   => array_values( array_unique( array_filter( $products ) ) ),
			'categories' => array_values( array_unique( $categories ) ),
			'subtotal'   => $subtotal,
			'items'      => $items,
			'user_id'    => (int) $user_id,
			'roles'      => $user ? (array) $user->roles : array(),
			'email'      => sanitize_email( $email ),
			'country'    => strtoupper( (string) $country ),
			'order_id'   => (int) $order_id,
		);
	}

	/**
	 * Whether the customer has paid for an order before (this one aside).
	 *
	 * @param array $context Context.
	 * @return bool
	 */
	public static function has_ordered( array $context ) {
		static $seen = array();
		$who = $context['user_id'] ? 'u' . $context['user_id'] : 'e' . strtolower( $context['email'] );
		$key = $who . '|' . $context['order_id'];
		if ( ! isset( $seen[ $key ] ) ) {
			if ( ! $context['user_id'] && '' === $context['email'] ) {
				$seen[ $key ] = false;
			} else {
				$query = array(
					'limit'   => 2,
					'return'  => 'ids',
					'status'  => wc_get_is_paid_statuses(),
					'exclude' => $context['order_id'] ? array( $context['order_id'] ) : array(),
				);
				if ( $context['user_id'] ) {
					$query['customer_id'] = $context['user_id'];
				} else {
					$query['billing_email'] = $context['email'];
				}
				$seen[ $key ] = (bool) wc_get_orders( $query );
			}
		}
		return $seen[ $key ];
	}

	/**
	 * Whether rules hold for a context. No rules: always.
	 *
	 * @param array $tree    Rules (cleaned).
	 * @param array $context From cart_context() or order_context().
	 * @return bool
	 */
	public static function matches( $tree, array $context ) {
		$rules = is_array( $tree ) && ! empty( $tree['rules'] ) ? $tree['rules'] : array();
		if ( ! $rules ) {
			return true;
		}
		$any = 'any' === $tree['match'];
		foreach ( $rules as $rule ) {
			$ok = self::rule( $rule, $context );
			if ( $any && $ok ) {
				return true;
			}
			if ( ! $any && ! $ok ) {
				return false;
			}
		}
		return ! $any;
	}

	/**
	 * One rule.
	 *
	 * @param array $rule    Rule.
	 * @param array $context Context.
	 * @return bool
	 */
	private static function rule( array $rule, array $context ) {
		$value = $rule['value'];
		switch ( $rule['field'] ) {
			case 'products':
			case 'categories':
				$found = (bool) array_intersect( $context[ $rule['field'] ], array_map( 'intval', (array) $value ) );
				return 'has' === $rule['op'] ? $found : ! $found;
			case 'subtotal':
				return 'gte' === $rule['op'] ? $context['subtotal'] >= (float) $value : $context['subtotal'] < (float) $value;
			case 'items':
				return 'gte' === $rule['op'] ? $context['items'] >= (int) $value : $context['items'] <= (int) $value;
			case 'customer':
				switch ( $value ) {
					case 'logged_in':
						return $context['user_id'] > 0;
					case 'guest':
						return 0 === $context['user_id'];
					case 'new':
						return ! self::has_ordered( $context );
					case 'returning':
						return self::has_ordered( $context );
				}
				return false;
			case 'role':
				$found = (bool) array_intersect( $context['roles'], (array) $value );
				return 'in' === $rule['op'] ? $found : ! $found;
			case 'country':
				$found = '' !== $context['country'] && in_array( $context['country'], (array) $value, true );
				return 'in' === $rule['op'] ? $found : ! $found;
		}
		return false;
	}
}
