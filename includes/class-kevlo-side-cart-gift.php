<?php
/**
 * Free gifts: "Spend $100, get a free tote bag", "Buy the camera, get a
 * free strap", or both at once ("Spend $100 with a camera in the cart").
 * Up to three. By default they add up, so a $200 cart gets the $100 and
 * $200 gifts; with "only the best gift" it gets the $200 one alone (the
 * higher gift replaces the lower as the cart grows).
 *
 * Once the cart meets a gift's rules (its amount, one of its products when
 * it has any, its conditions and dates, and, for a once-per-customer gift,
 * that this customer hasn't had it before), the gift is added at $0 as its
 * own line (marked with its tier, in its quantity, 1 to 5). It is taken out
 * again when the cart stops meeting them. If the shopper removes it
 * themselves it stays out until the cart next stops meeting them.
 *
 * The amount counts the same way as the free-shipping bar: the subtotal
 * after discounts.
 *
 * A gift can be one variation ("the blue tote"), or a product with sizes
 * or colours, which the shopper picks: it goes in as the product's default
 * (or the first one in stock), and the side cart shows the same size and
 * colour dropdowns as any other line. Their pick is remembered, so the gift
 * comes back the same if the cart drops below its amount and comes back up.
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * Free gift.
 */
class KEVLO_Side_Cart_Gift {

	const ITEM_KEY  = 'kevlo_side_cart_gift';
	const DECLINED  = 'kevlo_side_cart_gift_declined';
	const ORDER_KEY = '_kevlo_side_cart_gift';
	const CHOICE    = 'kevlo_side_cart_gift_choice';
	const PICK      = 'kevlo_side_cart_gift_pick';

	/**
	 * True while this class changes the cart, so its own changes don't
	 * count as the shopper's and don't loop.
	 *
	 * @var bool
	 */
	private static $syncing = false;

	/**
	 * Register hooks.
	 */
	public static function init() {
		add_action( 'woocommerce_before_calculate_totals', array( __CLASS__, 'zero_price' ), 20 );
		add_action( 'woocommerce_after_calculate_totals', array( __CLASS__, 'sync' ), 20 );
		add_action( 'woocommerce_remove_cart_item', array( __CLASS__, 'removed' ), 10, 2 );
		add_filter( 'woocommerce_cart_item_quantity', array( __CLASS__, 'fixed_quantity' ), 10, 3 );
		add_filter( 'woocommerce_get_item_data', array( __CLASS__, 'label' ), 10, 2 );
		add_filter( 'woocommerce_cart_item_price', array( __CLASS__, 'free_price' ), 10, 2 );
		add_filter( 'woocommerce_cart_item_subtotal', array( __CLASS__, 'free_price' ), 10, 2 );
		add_action( 'woocommerce_checkout_create_order_line_item', array( __CLASS__, 'order_item' ), 10, 3 );
		add_action( 'wc_ajax_kevlo_side_cart_gift_pick', array( __CLASS__, 'ajax_pick' ) );
	}

	/**
	 * A product that can be given: a simple product, one variation, or a
	 * variable product with something in stock (the shopper picks).
	 *
	 * @param int $id Product id.
	 * @return WC_Product|null
	 */
	private static function giftable( $id ) {
		$product = $id ? wc_get_product( $id ) : null;
		if ( ! $product || ! in_array( $product->get_type(), array( 'simple', 'variation', 'variable' ), true ) || 'publish' !== get_post_status( $product->get_parent_id() ? $product->get_parent_id() : $product->get_id() ) || ! $product->is_in_stock() ) {
			return null;
		}
		if ( $product->is_type( 'variable' ) && ! self::start_variation( $product ) ) {
			return null;
		}
		return $product;
	}

	/**
	 * Whether a variation can go in as a gift.
	 *
	 * @param WC_Product|null $variation Variation.
	 * @return bool
	 */
	private static function usable( $variation ) {
		return $variation instanceof WC_Product && $variation->is_type( 'variation' ) && $variation->is_purchasable() && $variation->is_in_stock() && 'publish' === get_post_status( $variation->get_id() );
	}

	/**
	 * Every attribute of a variation with a value: "any size" ones get the
	 * wanted value, the product's default, or its first option.
	 *
	 * @param WC_Product $parent    Variable product.
	 * @param WC_Product $variation Variation.
	 * @param array      $wanted    attribute_x => value.
	 * @return array attribute_x => value.
	 */
	private static function filled( WC_Product $parent, WC_Product $variation, array $wanted = array() ) {
		$options  = $parent->get_variation_attributes();
		$defaults = $parent->get_default_attributes();
		$out      = array();
		foreach ( $variation->get_variation_attributes() as $name => $value ) {
			if ( '' === (string) $value ) {
				$attribute = '';
				foreach ( array_keys( $options ) as $candidate ) {
					if ( 'attribute_' . sanitize_title( $candidate ) === $name ) {
						$attribute = $candidate;
					}
				}
				$choices = $attribute ? array_values( (array) $options[ $attribute ] ) : array();
				$key     = substr( $name, 10 );
				if ( isset( $wanted[ $name ] ) && in_array( (string) $wanted[ $name ], array_map( 'strval', $choices ), true ) ) {
					$value = $wanted[ $name ];
				} elseif ( isset( $defaults[ $key ] ) && in_array( (string) $defaults[ $key ], array_map( 'strval', $choices ), true ) ) {
					$value = $defaults[ $key ];
				} else {
					$value = $choices ? reset( $choices ) : '';
				}
			}
			$out[ $name ] = (string) $value;
		}
		return $out;
	}

	/**
	 * The variation a variable gift goes in as: the shopper's last pick for
	 * that gift, then the product's default, then the first in stock.
	 *
	 * @param WC_Product $parent Variable product.
	 * @param int        $tier   Gift tier (0: no remembered pick).
	 * @return array|null [ variation id, attributes ], or null when none can go.
	 */
	public static function start_variation( WC_Product $parent, $tier = 0 ) {
		$store   = WC_Data_Store::load( 'product' );
		$tries   = array();
		$choices = $tier && WC()->session ? (array) WC()->session->get( self::CHOICE, array() ) : array();
		if ( ! empty( $choices[ $tier ] ) && is_array( $choices[ $tier ] ) ) {
			$tries[] = $choices[ $tier ];
		}
		$defaults = array();
		foreach ( $parent->get_default_attributes() as $key => $value ) {
			$defaults[ 'attribute_' . sanitize_title( $key ) ] = $value;
		}
		if ( $defaults ) {
			$tries[] = $defaults;
		}
		foreach ( $tries as $wanted ) {
			$id        = (int) $store->find_matching_product_variation( $parent, $wanted );
			$variation = $id ? wc_get_product( $id ) : null;
			if ( self::usable( $variation ) ) {
				return array( $id, self::filled( $parent, $variation, $wanted ) );
			}
		}
		foreach ( $parent->get_children() as $id ) {
			$variation = wc_get_product( $id );
			if ( self::usable( $variation ) ) {
				return array( (int) $id, self::filled( $parent, $variation ) );
			}
		}
		return null;
	}

	/**
	 * Whether the shopper can pick a gift line's size or colour (its gift
	 * is a variable product, not one set variation).
	 *
	 * @param array $item Cart item.
	 * @return bool
	 */
	public static function choosable( $item ) {
		if ( ! self::is_gift( $item ) || empty( $item['variation_id'] ) ) {
			return false;
		}
		$tiers = self::tiers();
		$tier  = (int) $item[ self::ITEM_KEY ];
		return isset( $tiers[ $tier ] ) && $tiers[ $tier ]['product']->is_type( 'variable' );
	}

	/**
	 * Whether the shopper has picked a size or colour for this gift.
	 *
	 * @param array $item Cart item.
	 * @return bool
	 */
	public static function picked( $item ) {
		if ( ! self::is_gift( $item ) || ! WC()->session ) {
			return false;
		}
		$choices = (array) WC()->session->get( self::CHOICE, array() );
		return ! empty( $choices[ (int) $item[ self::ITEM_KEY ] ] );
	}

	/**
	 * The shopper picked another size or colour for a gift: swap the line,
	 * still free, and remember the pick.
	 *
	 * @param string $key        Cart item key.
	 * @param array  $attributes attribute_x => value (changed ones, or all).
	 * @return string|WP_Error New cart item key.
	 */
	public static function choose( $key, array $attributes ) {
		$cart = WC()->cart;
		$item = $cart ? $cart->get_cart_item( $key ) : null;
		if ( ! $item || ! self::choosable( $item ) ) {
			return new WP_Error( 'kevlo_side_cart', __( 'That gift isn’t in your cart any more.', 'kevlo-cart' ) );
		}
		$tier      = (int) $item[ self::ITEM_KEY ];
		$parent    = wc_get_product( $item['product_id'] );
		$wanted    = array_merge( (array) $item['variation'], array_map( 'wc_clean', $attributes ) );
		$id        = $parent ? (int) WC_Data_Store::load( 'product' )->find_matching_product_variation( $parent, $wanted ) : 0;
		$variation = $id ? wc_get_product( $id ) : null;
		if ( ! self::usable( $variation ) ) {
			return new WP_Error( 'kevlo_side_cart', __( 'Sorry, that option isn’t available.', 'kevlo-cart' ) );
		}
		$wanted = self::filled( $parent, $variation, $wanted );

		$choices          = (array) WC()->session->get( self::CHOICE, array() );
		$choices[ $tier ] = $wanted;
		WC()->session->set( self::CHOICE, $choices );

		if ( $id === (int) $item['variation_id'] && $wanted == $item['variation'] ) { // phpcs:ignore Universal.Operators.StrictComparisons.LooseEqual -- same pairs, any order.
			return $key;
		}

		self::$syncing = true;
		$cart->remove_cart_item( $key );
		$new = $cart->add_to_cart( $item['product_id'], 1, $id, $wanted, array( self::ITEM_KEY => $tier ) );
		if ( ! $new ) {
			$cart->add_to_cart( $item['product_id'], 1, $item['variation_id'], $item['variation'], array( self::ITEM_KEY => $tier ) );
		}
		self::$syncing = false;
		$cart->calculate_totals();

		return $new ? $new : new WP_Error( 'kevlo_side_cart', __( 'Sorry, that option couldn’t be added.', 'kevlo-cart' ) );
	}

	/**
	 * The gift tiers that can be given, cheapest first: tier number (from 1)
	 * => [ product, amount ].
	 *
	 * @return array
	 */
	public static function tiers() {
		$settings = KEVLO_Side_Cart_Settings::get();
		$out      = array();
		if ( ! $settings['gift'] ) {
			return $out;
		}
		$picks = function_exists( 'WC' ) && WC()->session ? (array) WC()->session->get( self::PICK, array() ) : array();
		foreach ( $settings['gifts'] as $i => $tier ) {
			// The gift and the other products they can choose instead, those
			// that can be given now; the one they picked, or the first.
			$options = array();
			foreach ( array_merge( array( $tier['product'] ), isset( $tier['choices'] ) ? (array) $tier['choices'] : array() ) as $id ) {
				$option = self::giftable( $id );
				if ( $option ) {
					$options[ $option->get_id() ] = $option;
				}
			}
			$picked   = isset( $picks[ $i + 1 ] ) ? (int) $picks[ $i + 1 ] : 0;
			$product  = isset( $options[ $picked ] ) ? $options[ $picked ] : reset( $options );
			$products = isset( $tier['products'] ) ? array_map( 'intval', (array) $tier['products'] ) : array();
			$rules    = isset( $tier['rules'] ) ? $tier['rules'] : array();
			if ( $product && ( $tier['amount'] > 0 || $products || ! empty( $rules['rules'] ) ) ) {
				$out[ $i + 1 ] = array(
					'product'  => $product,
					'options'  => array_values( $options ),
					'amount'   => (float) $tier['amount'],
					'products' => $products,
					'quantity' => isset( $tier['quantity'] ) ? max( 1, (int) $tier['quantity'] ) : 1,
					'once'     => ! empty( $tier['once'] ),
					'rules'    => $rules,
					'starts'   => isset( $tier['starts'] ) ? $tier['starts'] : '',
					'ends'     => isset( $tier['ends'] ) ? $tier['ends'] : '',
				);
			}
		}
		return $out;
	}

	/**
	 * Whether the cart has one of a gift's products (always, for a gift
	 * without any). A variable product counts for all its variations; gifts
	 * themselves don't count.
	 *
	 * @param array        $gift A tier from tiers().
	 * @param WC_Cart|null $cart Cart.
	 * @return bool
	 */
	public static function has_products( array $gift, $cart = null ) {
		if ( empty( $gift['products'] ) ) {
			return true;
		}
		$cart = $cart ? $cart : ( WC()->cart ? WC()->cart : null );
		if ( ! $cart ) {
			return false;
		}
		foreach ( $cart->get_cart() as $item ) {
			if ( ! self::is_gift( $item ) && array_intersect( array( (int) $item['product_id'], (int) ( isset( $item['variation_id'] ) ? $item['variation_id'] : 0 ) ), $gift['products'] ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Whether a gift is on offer to this cart, its amount aside: its
	 * products, conditions and dates, and once-per-customer.
	 *
	 * @param array        $gift A tier from tiers().
	 * @param WC_Cart|null $cart Cart.
	 * @return bool
	 */
	public static function available( array $gift, $cart = null ) {
		$cart = $cart ? $cart : ( WC()->cart ? WC()->cart : null );
		if ( ! self::has_products( $gift, $cart ) || ! KEVLO_Side_Cart_Rules::in_dates( $gift ) ) {
			return false;
		}
		if ( empty( $gift['rules']['rules'] ) && empty( $gift['once'] ) ) {
			return true;
		}
		$context = KEVLO_Side_Cart_Rules::cart_context( $cart, array( __CLASS__, 'is_gift' ) );
		return KEVLO_Side_Cart_Rules::matches( isset( $gift['rules'] ) ? $gift['rules'] : array(), $context )
			&& ( empty( $gift['once'] ) || ! self::had( isset( $gift['options'] ) ? $gift['options'] : $gift['product'], $context ) );
	}

	/**
	 * Whether a customer has had a gift before (an earlier paid order with
	 * it as a gift line). Guests are known by the email they've entered.
	 *
	 * @param WC_Product|WC_Product[] $product The gift, or all its choices.
	 * @param array                   $context From KEVLO_Side_Cart_Rules::cart_context().
	 * @return bool
	 */
	public static function had( $product, array $context ) {
		static $seen = array();
		if ( ! $context['user_id'] && '' === $context['email'] ) {
			return false;
		}
		$who = $context['user_id'] ? 'u' . $context['user_id'] : 'e' . strtolower( $context['email'] );
		$ids = array();
		foreach ( is_array( $product ) ? $product : array( $product ) as $option ) {
			$ids[] = $option->get_id();
			$ids[] = $option->get_parent_id();
		}
		$ids = array_values( array_unique( array_filter( $ids ) ) );
		$key = $who . '|' . implode( ',', $ids );
		if ( ! isset( $seen[ $key ] ) ) {
			$query = array(
				'limit'  => 50,
				'status' => wc_get_is_paid_statuses(),
			);
			if ( $context['user_id'] ) {
				$query['customer_id'] = $context['user_id'];
			} else {
				$query['billing_email'] = $context['email'];
			}
			$seen[ $key ] = false;
			foreach ( wc_get_orders( $query ) as $order ) {
				foreach ( $order->get_items() as $item ) {
					if ( $item->get_meta( self::ORDER_KEY ) && array_intersect( $ids, array( (int) $item->get_product_id(), (int) $item->get_variation_id() ) ) ) {
						$seen[ $key ] = true;
						break 2;
					}
				}
			}
		}
		return $seen[ $key ];
	}

	/**
	 * Whether the cart meets a gift's rules: its amount, and available().
	 *
	 * @param array        $gift   A tier from tiers().
	 * @param float        $amount The cart's amount (after discounts).
	 * @param WC_Cart|null $cart   Cart.
	 * @return bool
	 */
	public static function earned( array $gift, $amount, $cart = null ) {
		return $amount >= $gift['amount'] && self::available( $gift, $cart );
	}

	/**
	 * The tiers whose gift goes in: every one earned, or with "only the best
	 * gift" the highest earned alone.
	 *
	 * @param array   $tiers  From tiers().
	 * @param float   $amount The cart's amount.
	 * @param WC_Cart $cart   Cart.
	 * @return array tier => gift.
	 */
	public static function given( array $tiers, $amount, $cart ) {
		$earned = array();
		foreach ( $tiers as $tier => $gift ) {
			if ( self::earned( $gift, $amount, $cart ) ) {
				$earned[ $tier ] = $gift;
			}
		}
		if ( $earned && 'best' === KEVLO_Side_Cart_Settings::get()['gift_mode'] ) {
			$best = null;
			foreach ( $earned as $tier => $gift ) {
				if ( null === $best || $gift['amount'] >= $earned[ $best ]['amount'] ) {
					$best = $tier;
				}
			}
			return array( $best => $earned[ $best ] );
		}
		return $earned;
	}

	/**
	 * The first gift product (kept for code that knew one gift).
	 *
	 * @return WC_Product|null
	 */
	public static function product() {
		$tiers = self::tiers();
		return $tiers ? reset( $tiers )['product'] : null;
	}

	/**
	 * Every gift product's ids (and parents), so nothing suggests them.
	 *
	 * @return int[]
	 */
	public static function product_ids() {
		$ids = array();
		foreach ( self::tiers() as $tier ) {
			foreach ( $tier['options'] as $option ) {
				$ids[] = $option->get_id();
				$ids[] = $option->get_parent_id();
			}
		}
		return array_values( array_filter( $ids ) );
	}

	/**
	 * The amount that unlocks the first gift with an amount (0 when there's
	 * none).
	 *
	 * @return float
	 */
	public static function threshold() {
		foreach ( self::tiers() as $tier ) {
			if ( $tier['amount'] > 0 ) {
				return $tier['amount'];
			}
		}
		return 0.0;
	}

	/**
	 * Whether a cart line is a gift.
	 *
	 * @param array $item Cart item.
	 * @return bool
	 */
	public static function is_gift( $item ) {
		return is_array( $item ) && ! empty( $item[ self::ITEM_KEY ] );
	}

	/**
	 * A gift's line key in the cart (any gift, or one tier's).
	 *
	 * @param WC_Cart $cart Cart.
	 * @param int     $tier Tier number, or 0 for any.
	 * @return string
	 */
	public static function line( $cart, $tier = 0 ) {
		foreach ( $cart->get_cart() as $key => $item ) {
			if ( self::is_gift( $item ) && ( ! $tier || (int) $item[ self::ITEM_KEY ] === (int) $tier ) ) {
				return $key;
			}
		}
		return '';
	}

	/**
	 * Gifts cost nothing. A gift of one is sold individually (so checkouts,
	 * Kevlo Checkout's included, show no quantity buttons on it); larger
	 * gifts keep their quantity through sync().
	 *
	 * @param WC_Cart $cart Cart.
	 */
	public static function zero_price( $cart ) {
		$tiers = self::tiers();
		foreach ( $cart->get_cart() as $item ) {
			if ( self::is_gift( $item ) ) {
				$tier = (int) $item[ self::ITEM_KEY ];
				$item['data']->set_price( 0 );
				$item['data']->set_sold_individually( ! isset( $tiers[ $tier ] ) || 1 === $tiers[ $tier ]['quantity'] );
			}
		}
	}

	/**
	 * Add or take out each tier's gift to match the cart's total.
	 *
	 * @param WC_Cart $cart Cart.
	 */
	public static function sync( $cart ) {
		if ( self::$syncing || ! WC()->session ) {
			return;
		}

		$tiers    = self::tiers();
		$amount   = KEVLO_Side_Cart_Front::cart_amount();
		$given    = self::given( $tiers, $amount, $cart );
		$declined = (array) WC()->session->get( self::DECLINED, array() );
		$changed  = false;

		self::$syncing = true;

		// Gift lines whose tier is gone, or not given now, or now a different
		// product; the others keep their gift's quantity.
		foreach ( $cart->get_cart() as $key => $item ) {
			if ( ! self::is_gift( $item ) ) {
				continue;
			}
			$tier = (int) $item[ self::ITEM_KEY ];
			if ( ! isset( $given[ $tier ] ) || ! self::is_line_for( $item, $tiers[ $tier ]['product'] ) ) {
				$cart->remove_cart_item( $key );
				$changed = true;
			} elseif ( (int) $item['quantity'] !== $given[ $tier ]['quantity'] ) {
				$cart->set_quantity( $key, $given[ $tier ]['quantity'], false );
				$changed = true;
			}
		}

		$others = 0;
		foreach ( $cart->get_cart() as $item ) {
			if ( ! self::is_gift( $item ) ) {
				++$others;
			}
		}

		foreach ( $tiers as $tier => $gift ) {
			// Not given: the next time it is, offer it again.
			if ( ! isset( $given[ $tier ] ) ) {
				unset( $declined[ $tier ] );
				continue;
			}
			if ( ! $others || self::line( $cart, $tier ) || ! empty( $declined[ $tier ] ) ) {
				continue;
			}
			$product = $gift['product'];
			if ( $product->is_type( 'variable' ) ) {
				$start = self::start_variation( $product, $tier );
				if ( ! $start ) {
					continue;
				}
				$cart->add_to_cart( $product->get_id(), $gift['quantity'], $start[0], $start[1], array( self::ITEM_KEY => $tier ) );
			} else {
				$parent = $product->get_parent_id();
				$cart->add_to_cart(
					$parent ? $parent : $product->get_id(),
					$gift['quantity'],
					$parent ? $product->get_id() : 0,
					$parent ? $product->get_variation_attributes() : array(),
					array( self::ITEM_KEY => $tier )
				);
			}
			$changed = true;
		}

		WC()->session->set( self::DECLINED, $declined ? $declined : null );

		if ( $changed ) {
			$cart->calculate_totals();
		}
		self::$syncing = false;
	}

	/**
	 * The shopper picked one of a gift's choices: remember it, and the cart
	 * swaps the gift line for it (sync()).
	 *
	 * @param int $tier       Tier number.
	 * @param int $product_id The chosen product.
	 * @return bool Whether it's one of the gift's choices.
	 */
	public static function pick( $tier, $product_id ) {
		$tiers = self::tiers();
		if ( ! isset( $tiers[ $tier ] ) || ! WC()->session ) {
			return false;
		}
		$ids = array_map(
			static function ( $option ) {
				return $option->get_id();
			},
			$tiers[ $tier ]['options']
		);
		if ( ! in_array( (int) $product_id, $ids, true ) ) {
			return false;
		}
		$picks          = (array) WC()->session->get( self::PICK, array() );
		$picks[ $tier ] = (int) $product_id;
		WC()->session->set( self::PICK, $picks );
		// Picking one is asking for it, even after taking the gift out.
		$declined = (array) WC()->session->get( self::DECLINED, array() );
		unset( $declined[ $tier ] );
		WC()->session->set( self::DECLINED, $declined ? $declined : null );
		WC()->cart->calculate_totals();
		return true;
	}

	/**
	 * The choices for a gift line, when its gift has more than one.
	 *
	 * @param array $item Cart item.
	 * @return array [ tier, WC_Product[] ] or empty.
	 */
	public static function choices_for( $item ) {
		if ( ! self::is_gift( $item ) ) {
			return array();
		}
		$tier  = (int) $item[ self::ITEM_KEY ];
		$tiers = self::tiers();
		return isset( $tiers[ $tier ] ) && count( $tiers[ $tier ]['options'] ) > 1 ? array( $tier, $tiers[ $tier ]['options'] ) : array();
	}

	/**
	 * A gift picked in the side cart.
	 */
	public static function ajax_pick() {
		check_ajax_referer( 'kevlo-side-cart', 'security' );
		$tier    = isset( $_POST['tier'] ) ? absint( $_POST['tier'] ) : 0;
		$product = isset( $_POST['product'] ) ? absint( $_POST['product'] ) : 0;
		if ( WC()->cart ) {
			self::pick( $tier, $product );
		}
		WC_AJAX::get_refreshed_fragments();
	}

	/**
	 * Whether a gift line is for a gift's product (any of its variations,
	 * for a gift the shopper picks).
	 *
	 * @param array      $item    Cart item.
	 * @param WC_Product $product The gift's product.
	 * @return bool
	 */
	private static function is_line_for( array $item, WC_Product $product ) {
		if ( $product->is_type( 'variable' ) ) {
			return (int) $item['product_id'] === $product->get_id() && ! empty( $item['variation_id'] );
		}
		return (int) $item['data']->get_id() === $product->get_id();
	}

	/**
	 * The shopper took a gift out: leave that one out until the cart next
	 * drops below its amount.
	 *
	 * @param string  $key  Cart item key.
	 * @param WC_Cart $cart Cart.
	 */
	public static function removed( $key, $cart ) {
		$item = $cart->get_cart_item( $key );
		if ( ! self::$syncing && WC()->session && self::is_gift( $item ) ) {
			$declined = (array) WC()->session->get( self::DECLINED, array() );
			$declined[ (int) $item[ self::ITEM_KEY ] ] = 1;
			WC()->session->set( self::DECLINED, $declined );
		}
	}

	/**
	 * One gift: no quantity box on the cart page.
	 *
	 * @param string $html Quantity HTML.
	 * @param string $key  Cart item key.
	 * @param array  $item Cart item.
	 * @return string
	 */
	public static function fixed_quantity( $html, $key, $item = array() ) {
		$item = $item ? $item : WC()->cart->get_cart_item( $key );
		return self::is_gift( $item ) ? (string) (int) $item['quantity'] : $html;
	}

	/**
	 * "Free gift" under the product name in the cart and checkout.
	 *
	 * @param array $data Item data.
	 * @param array $item Cart item.
	 * @return array
	 */
	public static function label( $data, $item ) {
		if ( self::is_gift( $item ) ) {
			$data[] = array(
				'key'   => __( 'Gift', 'kevlo-cart' ),
				'value' => __( 'Free', 'kevlo-cart' ),
			);
		}
		return $data;
	}

	/**
	 * "Free" instead of $0.00.
	 *
	 * @param string $html Price HTML.
	 * @param array  $item Cart item.
	 * @return string
	 */
	public static function free_price( $html, $item ) {
		return self::is_gift( $item ) ? esc_html__( 'Free', 'kevlo-cart' ) : $html;
	}

	/**
	 * Mark the gift on the order.
	 *
	 * @param WC_Order_Item_Product $order_item Order item.
	 * @param string                $key        Cart item key.
	 * @param array                 $item       Cart item.
	 */
	public static function order_item( $order_item, $key, $item ) {
		if ( self::is_gift( $item ) ) {
			$order_item->add_meta_data( self::ORDER_KEY, 1, true );
		}
	}
}
