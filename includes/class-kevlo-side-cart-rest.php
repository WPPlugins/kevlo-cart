<?php
/**
 * Kevlo Cart REST API (kevlo-cart/v1) for its settings screen.
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * REST routes.
 */
class KEVLO_Side_Cart_REST {

	const NS = 'kevlo-cart/v1';

	/**
	 * Register hooks.
	 */
	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
	}

	/**
	 * Who can change the cart.
	 *
	 * @return bool
	 */
	public static function can_manage() {
		return current_user_can( 'manage_woocommerce' );
	}

	/**
	 * GET|PUT /settings.
	 */
	public static function routes() {
		register_rest_route(
			self::NS,
			'/settings',
			array(
				array(
					'methods'             => WP_REST_Server::READABLE,
					'callback'            => static function () {
						return rest_ensure_response( self::payload() );
					},
					'permission_callback' => array( __CLASS__, 'can_manage' ),
				),
				array(
					'methods'             => WP_REST_Server::EDITABLE,
					'callback'            => static function ( WP_REST_Request $request ) {
						$given = $request->get_json_params();
						KEVLO_Side_Cart_Settings::save( is_array( $given ) ? $given : $request->get_params() );
						return rest_ensure_response( self::payload() );
					},
					'permission_callback' => array( __CLASS__, 'can_manage' ),
				),
			)
		);

		register_rest_route(
			self::NS,
			'/recommendations',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => static function () {
					return rest_ensure_response( self::recommendations_payload() );
				},
				'permission_callback' => array( __CLASS__, 'can_manage' ),
			)
		);

		register_rest_route(
			self::NS,
			'/recommendations/(?P<id>[a-z-]+)',
			array(
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => static function ( WP_REST_Request $request ) {
					$id = (string) $request['id'];
					if ( 'dismiss' === $request->get_param( 'do' ) ) {
						KEVLO_Side_Cart_Insights::dismiss( $id );
						return rest_ensure_response( array_merge( self::recommendations_payload(), array( 'message' => __( 'Hidden.', 'kevlo-cart' ) ) ) );
					}
					$done = KEVLO_Side_Cart_Insights::apply( $id );
					if ( is_wp_error( $done ) ) {
						return $done;
					}
					return rest_ensure_response( array_merge( self::recommendations_payload(), array( 'message' => $done, 'settings' => KEVLO_Side_Cart_Settings::get() ) ) );
				},
				'permission_callback' => array( __CLASS__, 'can_manage' ),
			)
		);

		// Products, and categories and countries for the offer conditions.
		foreach ( array( 'products', 'categories', 'countries' ) as $what ) {
			register_rest_route(
				self::NS,
				'/lookup/' . $what,
				array(
					'methods'             => WP_REST_Server::READABLE,
					'callback'            => array( __CLASS__, $what ),
					'permission_callback' => array( __CLASS__, 'can_manage' ),
				)
			);
		}
	}

	/**
	 * Product categories for the pickers: GET /lookup/categories?search= or
	 * ?ids=, each with its parents ("Home › Lighting").
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public static function categories( WP_REST_Request $request ) {
		$ids    = $request->get_param( 'ids' );
		$ids    = array_values( array_filter( array_map( 'absint', is_string( $ids ) ? explode( ',', $ids ) : (array) $ids ) ) );
		$search = trim( sanitize_text_field( (string) $request->get_param( 'search' ) ) );
		$args   = array(
			'taxonomy'   => 'product_cat',
			'hide_empty' => false,
			'orderby'    => 'name',
			'number'     => $ids ? 100 : 50,
		);
		if ( $ids ) {
			$args['include'] = $ids;
		} elseif ( '' !== $search ) {
			$args['search'] = $search;
		}

		$items = array();
		$terms = get_terms( $args );
		foreach ( is_wp_error( $terms ) ? array() : $terms as $term ) {
			$names  = array( $term->name );
			$parent = (int) $term->parent;
			for ( $i = 0; $parent && $i < 5; $i++ ) {
				$ancestor = get_term( $parent, 'product_cat' );
				if ( ! $ancestor || is_wp_error( $ancestor ) ) {
					break;
				}
				array_unshift( $names, $ancestor->name );
				$parent = (int) $ancestor->parent;
			}
			$items[] = array(
				'id'   => (int) $term->term_id,
				'name' => html_entity_decode( implode( ' › ', $names ), ENT_QUOTES, 'UTF-8' ),
			);
		}
		return rest_ensure_response( array( 'items' => $items ) );
	}

	/**
	 * Countries WooCommerce sells to.
	 *
	 * @return WP_REST_Response
	 */
	public static function countries() {
		$items = array();
		foreach ( WC()->countries->get_countries() as $code => $name ) {
			$items[] = array(
				'value' => $code,
				'label' => html_entity_decode( $name, ENT_QUOTES, 'UTF-8' ),
			);
		}
		return rest_ensure_response( array( 'items' => $items ) );
	}

	/**
	 * Products for the free-gift and upsell pickers (the shared picker's
	 * shape): GET /lookup/products?search= or ?ids=. Simple products and
	 * variations, or with ?any=1 variable products too (upsell triggers).
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public static function products( WP_REST_Request $request ) {
		$ids = $request->get_param( 'ids' );
		$ids = array_values( array_filter( array_map( 'absint', is_string( $ids ) ? explode( ',', $ids ) : (array) $ids ) ) );
		$q   = trim( sanitize_text_field( (string) $request->get_param( 'search' ) ) );
		$any = (bool) $request->get_param( 'any' );
		$ok  = $any ? array( 'simple', 'variation', 'variable' ) : array( 'simple', 'variation' );

		if ( $ids ) {
			$found = $ids;
		} elseif ( '' !== $q ) {
			$found = array_map( 'intval', (array) WC_Data_Store::load( 'product' )->search_products( $q, '', true, false, 40 ) );
		} else {
			$found = wc_get_products(
				array(
					'type'    => $ok,
					'limit'   => 20,
					'status'  => 'publish',
					'orderby' => 'title',
					'order'   => 'ASC',
					'return'  => 'ids',
				)
			);
		}

		$items = array();
		foreach ( $found as $id ) {
			$product = $id ? wc_get_product( $id ) : null;
			if ( ! $product || ! in_array( $product->get_type(), $ok, true ) || 'trash' === $product->get_status() ) {
				continue;
			}
			$items[] = self::product_item( $product );
			if ( count( $items ) >= 20 ) {
				break;
			}
		}

		return rest_ensure_response( array( 'items' => $items ) );
	}

	/**
	 * Recommendations plus the numbers behind them.
	 *
	 * @return array
	 */
	public static function recommendations_payload() {
		$stats = KEVLO_Side_Cart_Insights::stats();
		return array(
			'items'  => KEVLO_Side_Cart_Insights::recommendations(),
			'orders' => $stats['orders'],
			'aov'    => $stats['aov'],
			'needed' => KEVLO_Side_Cart_Insights::MIN_ORDERS,
		);
	}

	/**
	 * Settings plus what the screen explains.
	 *
	 * @return array
	 */
	public static function payload() {
		$auto = 0.0;
		if ( WC()->countries ) {
			$saved = KEVLO_Side_Cart_Settings::get();
			if ( 'auto' === $saved['free_mode'] ) {
				$auto = KEVLO_Side_Cart_Front::free_threshold();
			} else {
				add_filter( 'option_' . KEVLO_Side_Cart_Settings::OPTION, array( __CLASS__, 'force_auto' ) );
				$auto = KEVLO_Side_Cart_Front::free_threshold();
				remove_filter( 'option_' . KEVLO_Side_Cart_Settings::OPTION, array( __CLASS__, 'force_auto' ) );
			}
		}

		return array(
			'settings'       => KEVLO_Side_Cart_Settings::get(),
			'auto_threshold' => $auto,
			'shop_url'       => wc_get_page_permalink( 'shop' ),
			'kevlo'          => function_exists( 'kevlo' ),
			'checkout'       => class_exists( 'KEVLO_Checkout' ),
			'family'         => array_column( KEVLO_Side_Cart_Family::catalog( 'kevlo-cart' ), null, 'slug' ),
			'preview'        => self::preview_products(),
		);
	}

	/**
	 * A few of the store's products with photos, for the settings page's
	 * live preview of the cart.
	 *
	 * @return array[] Each: id, name, price, image.
	 */
	public static function preview_products() {
		$out = array();
		foreach ( wc_get_products( array( 'limit' => 20, 'status' => 'publish', 'type' => 'simple', 'orderby' => 'popularity' ) ) as $product ) {
			if ( ! $product->get_image_id() || (float) $product->get_price() <= 0 ) {
				continue;
			}
			$out[] = self::product_item( $product );
			if ( count( $out ) >= 5 ) {
				break;
			}
		}
		return $out;
	}

	/**
	 * A product for the pickers and the preview.
	 *
	 * @param WC_Product $product Product.
	 * @return array id, name, price, image.
	 */
	public static function product_item( WC_Product $product ) {
		$name = $product->get_name();
		if ( $product->is_type( 'variation' ) ) {
			$parent = wc_get_product( $product->get_parent_id() );
			$name   = ( $parent ? $parent->get_name() : $name ) . ' – ' . wc_get_formatted_variation( $product, true, false, false );
		}
		$image = $product->get_image_id() ? wp_get_attachment_image_url( $product->get_image_id(), 'thumbnail' ) : '';
		return array(
			'id'    => $product->get_id(),
			'name'  => html_entity_decode( wp_strip_all_tags( $name ), ENT_QUOTES, 'UTF-8' ),
			'price' => (float) $product->get_price(),
			'image' => $image ? $image : wc_placeholder_img_src( 'thumbnail' ),
		);
	}

	/**
	 * Read the store's own free-shipping minimum even when a custom one is set.
	 *
	 * @param mixed $value Option value.
	 * @return array
	 */
	public static function force_auto( $value ) {
		$value              = is_array( $value ) ? $value : array();
		$value['free_mode'] = 'auto';
		return $value;
	}
}
