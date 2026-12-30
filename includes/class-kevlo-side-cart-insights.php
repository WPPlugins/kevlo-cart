<?php
/**
 * "Recommended for your store": suggestions worked out from the store's own
 * orders, each with a button that applies it.
 *
 *   - Free shipping a little above the average order (updates the store's
 *     own WooCommerce free-shipping minimum, so the bar never promises
 *     something checkout doesn't give).
 *   - A free gift: a low-cost product people already buy, over an amount
 *     above the average order.
 *   - "You may also like" for best sellers that have no suggestions yet,
 *     from what customers buy together.
 *
 * Reads WooCommerce's analytics tables (wc_order_stats and
 * wc_order_product_lookup) for the last 90 days; nothing leaves the store.
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * Store-data recommendations.
 */
class KEVLO_Side_Cart_Insights {

	const DAYS       = 90;
	const MIN_ORDERS = 20;
	const CACHE      = 'kevlo_side_cart_insights';
	const DISMISSED  = 'kevlo_side_cart_dismissed';

	/**
	 * Share the recommendations with Kevlo Marketing (its AI connector and
	 * store-wide list), when it's active.
	 */
	public static function init() {
		add_filter( 'kevlo_recommendations', array( __CLASS__, 'share' ) );
		add_filter( 'kevlo_apply_recommendation', array( __CLASS__, 'apply_shared' ), 10, 2 );
	}

	/**
	 * Add Kevlo Cart's recommendations to the family's list.
	 *
	 * @param array[] $items Recommendations.
	 * @return array[]
	 */
	public static function share( $items ) {
		foreach ( self::recommendations() as $rec ) {
			$items[] = array(
				'id'      => 'cart:' . $rec['id'],
				'source'  => 'Kevlo Cart',
				'title'   => $rec['title'],
				'text'    => $rec['text'],
				'detail'  => $rec['detail'],
				'action'  => $rec['action'],
				'applies' => $rec['applies'],
				'url'     => admin_url( 'admin.php?page=kevlo-cart' ),
			);
		}
		return $items;
	}

	/**
	 * Apply one of Kevlo Cart's from the family's list.
	 *
	 * @param string|WP_Error|null $done Result so far.
	 * @param string               $id   Recommendation id.
	 * @return string|WP_Error|null
	 */
	public static function apply_shared( $done, $id ) {
		if ( null !== $done || 0 !== strpos( (string) $id, 'cart:' ) ) {
			return $done;
		}
		return self::apply( substr( $id, strlen( 'cart:' ) ) );
	}

	/**
	 * Order numbers for the last 90 days (cached for 12 hours).
	 *
	 * @param bool $fresh Skip the cache.
	 * @return array orders, aov, totals (sorted order totals).
	 */
	public static function stats( $fresh = false ) {
		$cached = $fresh ? false : get_transient( self::CACHE );
		if ( is_array( $cached ) ) {
			return $cached;
		}

		global $wpdb;
		$stats  = $wpdb->prefix . 'wc_order_stats';
		$totals = array();

		if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $stats ) ) === $stats ) {
			$paid     = array_map(
				static function ( $status ) {
					return 'wc-' . $status;
				},
				wc_get_is_paid_statuses()
			);
			$in       = implode( ',', array_fill( 0, count( $paid ), '%s' ) );
			$since    = gmdate( 'Y-m-d H:i:s', time() - self::DAYS * DAY_IN_SECONDS );
			$totals   = $wpdb->get_col( $wpdb->prepare( "SELECT total_sales FROM {$stats} WHERE parent_id = 0 AND total_sales > 0 AND date_created_gmt >= %s AND status IN ( {$in} ) ORDER BY total_sales ASC", array_merge( array( $since ), $paid ) ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.PreparedSQLPlaceholders.UnfinishedPrepare -- table name and placeholders built above.
			$totals   = array_map( 'floatval', (array) $totals );
		}

		$out = array(
			'orders' => count( $totals ),
			'aov'    => $totals ? round( array_sum( $totals ) / count( $totals ), 2 ) : 0.0,
			'totals' => $totals,
		);
		set_transient( self::CACHE, $out, 12 * HOUR_IN_SECONDS );
		return $out;
	}

	/**
	 * A tidy amount a bit above the average order: +15%, rounded up to the
	 * next 5 (or 10 above 200).
	 *
	 * @param float $aov    Average order.
	 * @param float $factor Multiplier.
	 * @return float
	 */
	public static function nice_amount( $aov, $factor ) {
		$raw  = $aov * $factor;
		$step = $raw >= 200 ? 10 : 5;
		return (float) ( ceil( $raw / $step ) * $step );
	}

	/**
	 * Share of orders at or above an amount.
	 *
	 * @param float[] $totals Order totals.
	 * @param float   $amount Amount.
	 * @return int Percent.
	 */
	public static function share_above( array $totals, $amount ) {
		if ( ! $totals ) {
			return 0;
		}
		$above = count(
			array_filter(
				$totals,
				static function ( $t ) use ( $amount ) {
					return $t >= $amount;
				}
			)
		);
		return (int) round( $above / count( $totals ) * 100 );
	}

	/**
	 * The store's WooCommerce "free shipping" methods that use a minimum.
	 *
	 * @return WC_Shipping_Method[]
	 */
	public static function free_methods() {
		$zones   = array_map(
			static function ( $zone ) {
				return WC_Shipping_Zones::get_zone( $zone['id'] );
			},
			WC_Shipping_Zones::get_zones()
		);
		$zones[] = WC_Shipping_Zones::get_zone( 0 );

		$methods = array();
		foreach ( $zones as $zone ) {
			foreach ( $zone->get_shipping_methods( true ) as $method ) {
				if ( 'free_shipping' === $method->id && in_array( $method->get_option( 'requires' ), array( 'min_amount', 'either' ), true ) ) {
					$methods[] = $method;
				}
			}
		}
		return $methods;
	}

	/**
	 * Products often bought together: for each product, the others that
	 * appear in the same orders, most often first.
	 *
	 * @param int[] $product_ids Products to look up.
	 * @return array product id => int[] related ids.
	 */
	public static function bought_together( array $product_ids ) {
		global $wpdb;
		$lookup = $wpdb->prefix . 'wc_order_product_lookup';
		if ( ! $product_ids || $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $lookup ) ) !== $lookup ) {
			return array();
		}

		$in    = implode( ',', array_map( 'absint', $product_ids ) );
		$since = gmdate( 'Y-m-d H:i:s', time() - 2 * self::DAYS * DAY_IN_SECONDS );
		$rows  = $wpdb->get_results( $wpdb->prepare( "SELECT a.product_id AS p, b.product_id AS q, COUNT(*) AS n FROM {$lookup} a JOIN {$lookup} b ON a.order_id = b.order_id AND a.product_id <> b.product_id WHERE a.product_id IN ( {$in} ) AND a.date_created >= %s GROUP BY a.product_id, b.product_id HAVING n >= 2 ORDER BY a.product_id, n DESC", $since ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- ids are absint'd, table from prefix.

		$out = array();
		foreach ( (array) $rows as $row ) {
			$out[ (int) $row->p ][] = (int) $row->q;
		}
		return $out;
	}

	/**
	 * Best sellers (last 90 days), most sold first.
	 *
	 * @param int $limit How many.
	 * @return array product id => units sold.
	 */
	public static function best_sellers( $limit = 30 ) {
		global $wpdb;
		$lookup = $wpdb->prefix . 'wc_order_product_lookup';
		if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $lookup ) ) !== $lookup ) {
			return array();
		}
		$since = gmdate( 'Y-m-d H:i:s', time() - self::DAYS * DAY_IN_SECONDS );
		$rows  = $wpdb->get_results( $wpdb->prepare( "SELECT product_id, SUM(product_qty) AS units FROM {$lookup} WHERE date_created >= %s GROUP BY product_id ORDER BY units DESC LIMIT %d", $since, $limit ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- table from prefix.
		return wp_list_pluck( (array) $rows, 'units', 'product_id' );
	}

	/**
	 * Recommendations that apply to this store right now.
	 *
	 * @return array[] Each: id, title, text, detail, action, applies (what Apply changes).
	 */
	public static function recommendations() {
		$stats     = self::stats();
		$settings  = KEVLO_Side_Cart_Settings::get();
		$dismissed = (array) get_option( self::DISMISSED, array() );
		$out       = array();

		if ( $stats['orders'] >= self::MIN_ORDERS ) {
			$aov = $stats['aov'];

			// 1. Free shipping a little above the average order.
			$suggest = self::nice_amount( $aov, 1.15 );
			$methods = self::free_methods();
			$current = $methods ? min(
				array_map(
					static function ( $m ) {
						return (float) $m->get_option( 'min_amount' );
					},
					$methods
				)
			) : 0;
			if ( $methods && ( $current < $aov * 0.9 || $current > $aov * 1.6 ) ) {
				$out[] = array(
					'id'      => 'free-shipping',
					'title'   => sprintf( /* translators: %s: amount. */ __( 'Offer free shipping over %s', 'kevlo-cart' ), self::money( $suggest ) ),
					'text'    => sprintf(
						/* translators: 1: average order, 2: suggested amount, 3: current minimum. */
						__( 'Your average order is %1$s. Free shipping just above it gives shoppers a reason to add one more thing. It starts at %3$s today — below what most orders already spend.', 'kevlo-cart' ),
						self::money( $aov ),
						self::money( $suggest ),
						self::money( $current )
					),
					'detail'  => sprintf( /* translators: 1: percent, 2: amount, 3: orders. */ __( '%1$d%% of your orders already reach %2$s (last 90 days, %3$d orders).', 'kevlo-cart' ), self::share_above( $stats['totals'], $suggest ), self::money( $suggest ), $stats['orders'] ),
					'action'  => sprintf( /* translators: %s: amount. */ __( 'Set free shipping to %s', 'kevlo-cart' ), self::money( $suggest ) ),
					'applies' => sprintf( /* translators: %s: amount. */ _n( 'Changes the minimum of your WooCommerce free-shipping method to %s, and the bar follows it.', 'Changes the minimum of your WooCommerce free-shipping methods to %s, and the bar follows them.', count( $methods ), 'kevlo-cart' ), self::money( $suggest ) ),
					'value'   => $suggest,
				);
			}

			// 2. A free gift above the average order.
			if ( ! $settings['gift'] ) {
				$gift = self::gift_candidate( $aov );
				if ( $gift ) {
					$amount = self::nice_amount( $aov, 1.4 );
					$out[]  = array(
						'id'      => 'free-gift',
						'title'   => sprintf( /* translators: 1: product, 2: amount. */ __( 'Give a free %1$s over %2$s', 'kevlo-cart' ), $gift->get_name(), self::money( $amount ) ),
						'text'    => sprintf( /* translators: 1: product, 2: price. */ __( '%1$s (%2$s) is one of your low-cost best sellers — a gift people already want, that costs you little. It shows as a second goal on the cart’s progress bar.', 'kevlo-cart' ), $gift->get_name(), self::money( (float) $gift->get_price() ) ),
						'detail'  => sprintf( /* translators: 1: percent, 2: amount. */ __( '%1$d%% of your orders already reach %2$s.', 'kevlo-cart' ), self::share_above( $stats['totals'], $amount ), self::money( $amount ) ),
						'action'  => __( 'Turn on the free gift', 'kevlo-cart' ),
						'applies' => __( 'Turns on the free gift in Kevlo Cart. You can change the product and amount below.', 'kevlo-cart' ),
						'value'   => array( 'product' => $gift->get_id(), 'amount' => $amount ),
					);
				}
			}
		}

		// 3. Suggestions for best sellers that have none.
		if ( $settings['suggestions'] ) {
			$fill = self::cross_sell_gaps();
			if ( count( $fill ) >= 2 ) {
				$out[] = array(
					'id'      => 'cross-sells',
					'title'   => sprintf( /* translators: %d: products. */ _n( 'Add “You may also like” to %d best seller', 'Add “You may also like” to %d best sellers', count( $fill ), 'kevlo-cart' ), count( $fill ) ),
					'text'    => __( 'These sell well but have nothing to suggest in the cart. Kevlo can fill them in from what your customers buy together.', 'kevlo-cart' ),
					'detail'  => implode( ', ', array_slice( wp_list_pluck( $fill, 'name' ), 0, 4 ) ) . ( count( $fill ) > 4 ? '…' : '' ),
					'action'  => __( 'Add the suggestions', 'kevlo-cart' ),
					'applies' => __( 'Sets each product’s cross-sells (Linked products) to the items most often bought with it. You can edit them on the product.', 'kevlo-cart' ),
					'value'   => count( $fill ),
				);
			}
		}

		return array_values(
			array_filter(
				$out,
				static function ( $r ) use ( $dismissed ) {
					return ! in_array( $r['id'], $dismissed, true );
				}
			)
		);
	}

	/**
	 * A low-cost best seller to give away: in stock, simple, under a fifth
	 * of the average order.
	 *
	 * @param float $aov Average order.
	 * @return WC_Product|null
	 */
	public static function gift_candidate( $aov ) {
		foreach ( array_keys( self::best_sellers( 40 ) ) as $id ) {
			$product = wc_get_product( $id );
			if ( $product && $product->is_type( 'simple' ) && 'publish' === $product->get_status() && $product->is_in_stock() && $product->get_price() > 0 && $product->get_price() <= $aov * 0.2 ) {
				return $product;
			}
		}
		return null;
	}

	/**
	 * Best sellers with no cross-sells, and what to suggest for each.
	 *
	 * @return array[] Each: id, name, suggest (int[]).
	 */
	public static function cross_sell_gaps() {
		$best  = array_keys( self::best_sellers( 30 ) );
		$empty = array();
		foreach ( $best as $id ) {
			$product = wc_get_product( $id );
			if ( $product && ! $product->get_cross_sell_ids() && 'publish' === $product->get_status() ) {
				$empty[ (int) $id ] = $product;
			}
		}

		$together = self::bought_together( array_keys( $empty ) );
		$out      = array();
		foreach ( $empty as $id => $product ) {
			$suggest = array();
			foreach ( isset( $together[ $id ] ) ? $together[ $id ] : array() as $other ) {
				$o = wc_get_product( $other );
				if ( $o && 'publish' === $o->get_status() && $o->is_purchasable() ) {
					$suggest[] = $other;
				}
				if ( count( $suggest ) >= 3 ) {
					break;
				}
			}
			if ( $suggest ) {
				$out[] = array(
					'id'      => $id,
					'name'    => $product->get_name(),
					'suggest' => $suggest,
				);
			}
		}
		return $out;
	}

	/**
	 * Apply a recommendation.
	 *
	 * @param string $id Recommendation id.
	 * @return string|WP_Error What was done.
	 */
	public static function apply( $id ) {
		$found = wp_list_filter( self::recommendations(), array( 'id' => $id ) );
		$rec   = $found ? reset( $found ) : null;
		if ( ! $rec ) {
			return new WP_Error( 'kevlo_side_cart_no_recommendation', __( 'That suggestion no longer applies.', 'kevlo-cart' ), array( 'status' => 404 ) );
		}

		switch ( $id ) {
			case 'free-shipping':
				foreach ( self::free_methods() as $method ) {
					$option                 = $method->get_instance_option_key();
					$values                 = (array) get_option( $option, array() );
					$values['min_amount']   = wc_format_decimal( $rec['value'] );
					update_option( $option, $values );
				}
				WC_Cache_Helper::get_transient_version( 'shipping', true );
				KEVLO_Side_Cart_Settings::save( array( 'free_shipping' => true, 'free_mode' => 'auto' ) );
				/* translators: %s: amount. */
				return sprintf( __( 'Free shipping now starts at %s.', 'kevlo-cart' ), self::money( $rec['value'] ) );

			case 'free-gift':
				KEVLO_Side_Cart_Settings::save(
					array(
						'gift'         => true,
						'gift_product' => $rec['value']['product'],
						'gift_amount'  => $rec['value']['amount'],
					)
				);
				return __( 'The free gift is on.', 'kevlo-cart' );

			case 'cross-sells':
				$count = 0;
				foreach ( self::cross_sell_gaps() as $gap ) {
					$product = wc_get_product( $gap['id'] );
					if ( $product ) {
						$product->set_cross_sell_ids( $gap['suggest'] );
						$product->save();
						++$count;
					}
				}
				/* translators: %d: products. */
				return sprintf( _n( 'Added suggestions to %d product.', 'Added suggestions to %d products.', $count, 'kevlo-cart' ), $count );
		}

		return new WP_Error( 'kevlo_side_cart_no_recommendation', __( 'That suggestion no longer applies.', 'kevlo-cart' ), array( 'status' => 404 ) );
	}

	/**
	 * Hide a recommendation for good.
	 *
	 * @param string $id Recommendation id.
	 */
	public static function dismiss( $id ) {
		$dismissed   = (array) get_option( self::DISMISSED, array() );
		$dismissed[] = sanitize_key( $id );
		update_option( self::DISMISSED, array_values( array_unique( $dismissed ) ), false );
	}

	/**
	 * Plain-text money.
	 *
	 * @param float $amount Amount.
	 * @return string
	 */
	public static function money( $amount ) {
		$decimals = floor( (float) $amount ) == $amount ? 0 : wc_get_price_decimals(); // phpcs:ignore Universal.Operators.StrictComparisons.LooseEqual -- whole-number check on a float.
		return html_entity_decode( wp_strip_all_tags( wc_price( $amount, array( 'decimals' => $decimals ) ) ), ENT_QUOTES, 'UTF-8' );
	}

	/**
	 * Kevlo Cart's section on the Kevlo overview (Analytics → Kevlo): what
	 * the cart's offers sold and the free gifts it gave, from paid orders.
	 *
	 * @param array $sections Sections.
	 * @return array
	 */
	public static function overview_section( $sections ) {
		$tiles = array();

		if ( class_exists( 'KEVLO_Side_Cart_Pro_Upsells' ) ) {
			$tiles['upsells']      = array(
				'label'  => __( 'Sales from cart offers', 'kevlo-cart' ),
				'help'   => __( 'What shoppers paid for items they added from an offer in the cart.', 'kevlo-cart' ),
				'format' => 'money',
				'daily'  => static function ( $from, $to ) {
					return KEVLO_Side_Cart_Overview::column( KEVLO_Side_Cart_Overview::items_daily( $from, $to, KEVLO_Side_Cart_Pro_Upsells::META ), 1 );
				},
			);
			$tiles['upsell_items'] = array(
				'label'   => __( 'Items added from offers', 'kevlo-cart' ),
				'help'    => __( 'How many items shoppers added from an offer in the cart, and then bought.', 'kevlo-cart' ),
				'default' => false,
				'daily'   => static function ( $from, $to ) {
					return KEVLO_Side_Cart_Overview::column( KEVLO_Side_Cart_Overview::items_daily( $from, $to, KEVLO_Side_Cart_Pro_Upsells::META ), 0 );
				},
			);
		}

		$tiles['gifts'] = array(
			'label' => __( 'Free gifts given', 'kevlo-cart' ),
			'help'  => __( 'Free gifts in paid orders, from your cart\'s free gift goal.', 'kevlo-cart' ),
			'daily' => static function ( $from, $to ) {
				return KEVLO_Side_Cart_Overview::column( KEVLO_Side_Cart_Overview::items_daily( $from, $to, KEVLO_Side_Cart_Gift::ORDER_KEY ), 0 );
			},
		);

		$sections['cart'] = array(
			'name'  => __( 'Kevlo Cart', 'kevlo-cart' ),
			'link'  => admin_url( 'admin.php?page=kevlo-cart' ),
			'order' => 30,
			'tiles' => $tiles,
		);
		return $sections;
	}
}
