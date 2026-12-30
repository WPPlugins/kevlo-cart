<?php
/**
 * Made by bin/sync-overview.php from Kevlo Marketing's
 * includes/class-kevlo-overview.php: change that file, not this copy.
 *
 * The Kevlo overview: one page with the numbers from every Kevlo plugin on
 * the site (Analytics → Kevlo, or Dashboard → Kevlo without WooCommerce
 * Analytics), and a card on the WordPress Dashboard.
 *
 * Every Kevlo plugin ships a copy of this class under its own name
 * (KEVLO_Rewards_Overview…), made from this one by bin/sync-overview.php.
 * Edit this file, then run that script. Each copy offers itself as the
 * host; the newest copy (highest VERSION, then the first to load) adds the
 * page, the card and the kevlo-overview/v1 REST routes, so they appear
 * once however many Kevlo plugins are active.
 *
 * Each plugin adds its own section of numbers on the kevlo_overview_sections
 * filter (the host adds "Your store" from WooCommerce's orders):
 *
 *   $sections['rewards'] = array(
 *       'name'  => 'Kevlo Rewards',
 *       'link'  => admin_url( 'admin.php?page=kevlo-rewards' ),
 *       'order' => 40,
 *       'tiles' => array(
 *           'earned' => array(
 *               'label'  => 'Points earned',
 *               'help'   => 'What the points customers earned are worth.',
 *               'format' => 'money',                  // number | money | percent
 *               'daily'  => function ( $from, $to ) { // local Y-m-d, inclusive
 *                   return array( '2026-12-01' => 12.5, … );
 *               },
 *           ),
 *           'rate'  => array( 'label' => …, 'format' => 'percent', 'ratio' => array( 'orders', 'visits' ) ),
 *           'owed'  => array( 'label' => …, 'format' => 'money', 'now' => function () { return 98.0; } ),
 *       ),
 *   );
 *
 * Add 'default' => false to a tile to leave it off until someone picks it
 * in "Add stats", and 'lower_is_better' => true where a drop is good news.
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * The Kevlo overview.
 */
class KEVLO_Side_Cart_Overview {

	/**
	 * This copy's version. Raise it when the host changes, so the newest
	 * copy on a site is the one that runs.
	 */
	const VERSION = 1;

	/**
	 * The page's slug.
	 */
	const PAGE = 'kevlo-overview';

	/**
	 * Settings (whole site): page and card on or off.
	 */
	const OPTION = 'kevlo_overview';

	/**
	 * Each person's layout: section order and which stats they show.
	 */
	const PREFS = 'kevlo_overview_prefs';

	/**
	 * WooCommerce Analytics' menu.
	 */
	const ANALYTICS_MENU = 'wc-admin&path=/analytics/overview';

	/**
	 * The plugin this copy came with: 'enqueue' (callable that loads its
	 * admin app), 'script' (that app's script handle).
	 *
	 * @var array
	 */
	private static $plugin = array();

	/**
	 * Daily values worked out in this request, keyed by tile and range.
	 *
	 * @var array
	 */
	private static $memo = array();

	/**
	 * Offer this copy as the host. Call from the plugin's boot.
	 *
	 * @param array $plugin enqueue (callable), script (handle).
	 */
	public static function boot( array $plugin ) {
		self::$plugin = $plugin;

		add_filter(
			'kevlo_overview_hosts',
			static function ( $hosts ) {
				$hosts[] = array(
					'version' => self::VERSION,
					'class'   => __CLASS__,
				);
				return $hosts;
			}
		);

		// Every Kevlo plugin has booted by init.
		add_action( 'init', array( __CLASS__, 'claim' ), 1 );
	}

	/**
	 * Whether this copy is the one that runs.
	 *
	 * @return bool
	 */
	public static function is_host() {
		static $host = null;
		if ( null === $host ) {
			$best = null;
			foreach ( (array) apply_filters( 'kevlo_overview_hosts', array() ) as $candidate ) {
				if ( null === $best || (int) $candidate['version'] > (int) $best['version'] ) {
					$best = $candidate;
				}
			}
			$host = $best && __CLASS__ === $best['class'];
		}
		return $host;
	}

	/**
	 * Add the page, the card and the routes, if this copy is the host.
	 */
	public static function claim() {
		if ( ! self::is_host() ) {
			return;
		}

		add_filter( 'kevlo_overview_sections', array( __CLASS__, 'store_section' ), 1 );
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
		add_action( 'admin_menu', array( __CLASS__, 'menu' ), 100 );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'enqueue' ) );
		add_filter( 'admin_body_class', array( __CLASS__, 'body_class' ) );
		add_action( 'wp_dashboard_setup', array( __CLASS__, 'dashboard_card' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'card_style' ) );
	}

	/*
	 * Settings and permissions.
	 */

	/**
	 * Site settings: page, card.
	 *
	 * @return array
	 */
	public static function settings() {
		$saved = get_option( self::OPTION, array() );
		$saved = is_array( $saved ) ? $saved : array();
		return array(
			'page' => ! isset( $saved['page'] ) || (bool) $saved['page'],
			'card' => ! isset( $saved['card'] ) || (bool) $saved['card'],
		);
	}

	/**
	 * Who sees the numbers.
	 *
	 * @return bool
	 */
	public static function can_view() {
		return current_user_can( 'view_woocommerce_reports' ) || current_user_can( 'manage_options' );
	}

	/**
	 * Who switches the page and card on and off.
	 *
	 * @return bool
	 */
	public static function can_manage() {
		return current_user_can( 'manage_woocommerce' ) || current_user_can( 'manage_options' );
	}

	/**
	 * The capability the menu item needs.
	 *
	 * @return string
	 */
	private static function menu_cap() {
		return current_user_can( 'view_woocommerce_reports' ) ? 'view_woocommerce_reports' : 'manage_options';
	}

	/*
	 * Admin page.
	 */

	/**
	 * Analytics → Kevlo, or Dashboard → Kevlo when there's no Analytics menu.
	 */
	public static function menu() {
		if ( ! self::settings()['page'] ) {
			return;
		}

		global $submenu;
		$parent = isset( $submenu[ self::ANALYTICS_MENU ] ) ? self::ANALYTICS_MENU : 'index.php';

		add_submenu_page(
			$parent,
			__( 'Kevlo', 'kevlo-cart' ),
			__( 'Kevlo', 'kevlo-cart' ),
			self::menu_cap(),
			self::PAGE,
			array( __CLASS__, 'render' )
		);
	}

	/**
	 * Whether the Kevlo page is being viewed.
	 *
	 * @return bool
	 */
	private static function on_page() {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		return isset( $_GET['page'] ) && self::PAGE === sanitize_key( wp_unslash( $_GET['page'] ) );
	}

	/**
	 * Mount point for the admin app.
	 */
	public static function render() {
		echo '<div id="kevlo-root" class="kevlo-root" data-route="kevlo-overview"></div>';
	}

	/**
	 * Load the app on the page.
	 */
	public static function enqueue() {
		if ( ! self::on_page() || empty( self::$plugin['enqueue'] ) || ! is_callable( self::$plugin['enqueue'] ) ) {
			return;
		}

		call_user_func( self::$plugin['enqueue'] );

		wp_add_inline_script(
			self::$plugin['script'],
			'window.kevloApp = window.kevloApp || {}; window.kevloApp.overview = ' . wp_json_encode(
				array(
					'rest'      => esc_url_raw( rest_url( 'kevlo-overview/v1' ) ),
					'canManage' => self::can_manage(),
					'hasWoo'    => class_exists( 'WooCommerce' ),
				)
			) . ';',
			'before'
		);
	}

	/**
	 * The app's look on the page.
	 *
	 * @param string $classes Classes.
	 * @return string
	 */
	public static function body_class( $classes ) {
		return self::on_page() ? $classes . ' kevlo-app-screen' : $classes;
	}

	/*
	 * REST.
	 */

	/**
	 * kevlo-overview/v1 routes.
	 */
	public static function routes() {
		$view   = array( __CLASS__, 'can_view' );
		$manage = array( __CLASS__, 'can_manage' );

		register_rest_route(
			'kevlo-overview/v1',
			'/report',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => array( __CLASS__, 'rest_report' ),
				'permission_callback' => $view,
			)
		);
		register_rest_route(
			'kevlo-overview/v1',
			'/prefs',
			array(
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => array( __CLASS__, 'rest_prefs' ),
				'permission_callback' => $view,
			)
		);
		register_rest_route(
			'kevlo-overview/v1',
			'/settings',
			array(
				array(
					'methods'             => WP_REST_Server::READABLE,
					'callback'            => array( __CLASS__, 'rest_settings' ),
					'permission_callback' => $manage,
				),
				array(
					'methods'             => WP_REST_Server::CREATABLE,
					'callback'            => array( __CLASS__, 'rest_settings' ),
					'permission_callback' => $manage,
				),
			)
		);
	}

	/**
	 * GET /report?from=&to= — every section's numbers, and this person's layout.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public static function rest_report( WP_REST_Request $request ) {
		$today = wp_date( 'Y-m-d' );
		$from  = self::date_param( $request->get_param( 'from' ), wp_date( 'Y-m-d', time() - 29 * DAY_IN_SECONDS ) );
		$to    = self::date_param( $request->get_param( 'to' ), $today );
		if ( $from > $to ) {
			list( $from, $to ) = array( $to, $from );
		}

		$out             = self::report( $from, $to );
		$out['prefs']    = self::prefs();
		$out['settings'] = self::settings();
		return rest_ensure_response( $out );
	}

	/**
	 * POST /prefs {order: [section ids], tiles: {"section.tile": bool}}.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public static function rest_prefs( WP_REST_Request $request ) {
		$prefs = self::prefs();

		$order = $request->get_param( 'order' );
		if ( is_array( $order ) ) {
			$prefs['order'] = array_values( array_unique( array_filter( array_map( 'sanitize_key', $order ) ) ) );
		}

		$tiles = $request->get_param( 'tiles' );
		if ( is_array( $tiles ) ) {
			$clean = array();
			foreach ( $tiles as $key => $shown ) {
				if ( preg_match( '/^[a-z0-9_-]+\.[a-z0-9_-]+$/', (string) $key ) ) {
					$clean[ (string) $key ] = rest_sanitize_boolean( $shown );
				}
			}
			$prefs['tiles'] = $clean;
		}

		update_user_meta( get_current_user_id(), self::PREFS, $prefs );
		return rest_ensure_response( $prefs );
	}

	/**
	 * GET/POST /settings {page: bool, card: bool}.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public static function rest_settings( WP_REST_Request $request ) {
		if ( 'POST' === $request->get_method() ) {
			$settings = self::settings();
			foreach ( array( 'page', 'card' ) as $key ) {
				if ( null !== $request->get_param( $key ) ) {
					$settings[ $key ] = rest_sanitize_boolean( $request->get_param( $key ) );
				}
			}
			update_option( self::OPTION, $settings, false );
		}
		return rest_ensure_response(
			array_merge(
				self::settings(),
				array( 'url' => admin_url( ( self::settings()['page'] ? 'admin.php?page=' . self::PAGE : 'index.php' ) ) )
			)
		);
	}

	/**
	 * This person's layout.
	 *
	 * @param int $user_id User (0: the current one).
	 * @return array order, tiles.
	 */
	public static function prefs( $user_id = 0 ) {
		$prefs = get_user_meta( $user_id ? $user_id : get_current_user_id(), self::PREFS, true );
		$prefs = is_array( $prefs ) ? $prefs : array();
		return array(
			'order' => isset( $prefs['order'] ) && is_array( $prefs['order'] ) ? array_values( $prefs['order'] ) : array(),
			'tiles' => isset( $prefs['tiles'] ) && is_array( $prefs['tiles'] ) ? $prefs['tiles'] : array(),
		);
	}

	/**
	 * A Y-m-d parameter, or the fallback.
	 *
	 * @param mixed  $value    Value.
	 * @param string $fallback Fallback.
	 * @return string
	 */
	private static function date_param( $value, $fallback ) {
		return is_string( $value ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', $value ) ? $value : $fallback;
	}

	/*
	 * The report.
	 */

	/**
	 * Every section, as given on kevlo_overview_sections.
	 *
	 * @return array
	 */
	public static function sections() {
		/**
		 * Filters the Kevlo overview's sections. See KEVLO_Side_Cart_Overview.
		 *
		 * @param array $sections Section id => section.
		 */
		$sections = (array) apply_filters( 'kevlo_overview_sections', array() );

		foreach ( $sections as $id => $section ) {
			if ( empty( $section['tiles'] ) || ! is_array( $section['tiles'] ) ) {
				unset( $sections[ $id ] );
			}
		}

		uasort(
			$sections,
			static function ( $a, $b ) {
				return ( isset( $a['order'] ) ? (int) $a['order'] : 50 ) - ( isset( $b['order'] ) ? (int) $b['order'] : 50 );
			}
		);

		return $sections;
	}

	/**
	 * Numbers for a period and the same length of time before it.
	 *
	 * @param string $from Y-m-d (local).
	 * @param string $to   Y-m-d (local, inclusive).
	 * @return array range, previous, today, sections.
	 */
	public static function report( $from, $to ) {
		self::$memo = array();
		$days       = self::days( $from, $to );
		$length    = count( $days );
		$prev_to   = gmdate( 'Y-m-d', strtotime( $from . ' 12:00:00 UTC' ) - DAY_IN_SECONDS );
		$prev_from = gmdate( 'Y-m-d', strtotime( $prev_to . ' 12:00:00 UTC' ) - ( $length - 1 ) * DAY_IN_SECONDS );
		$prev_days = self::days( $prev_from, $prev_to );
		$today     = wp_date( 'Y-m-d' );
		$live      = $to === $today && $length > 1;

		$sections = array();
		foreach ( self::sections() as $id => $section ) {
			$tiles = array();
			foreach ( $section['tiles'] as $key => $tile ) {
				$row = self::tile( $id, $key, $tile, $section['tiles'], $days, $prev_days, $live );
				if ( $row ) {
					$tiles[] = $row;
				}
			}
			if ( ! $tiles ) {
				continue;
			}
			$sections[] = array(
				'id'    => (string) $id,
				'name'  => isset( $section['name'] ) ? (string) $section['name'] : (string) $id,
				'link'  => isset( $section['link'] ) ? (string) $section['link'] : '',
				'tiles' => $tiles,
			);
		}

		return array(
			'range'    => array(
				'from' => $from,
				'to'   => $to,
				'days' => $length,
			),
			'previous' => array(
				'from' => $prev_from,
				'to'   => $prev_to,
			),
			'live'     => $live,
			'sections' => $sections,
		);
	}

	/**
	 * One tile's numbers.
	 *
	 * @param string $section   Section id.
	 * @param string $key       Tile key.
	 * @param array  $tile      Tile.
	 * @param array  $all       The section's tiles (for ratios).
	 * @param array  $days      The period's days.
	 * @param array  $prev_days The previous period's days.
	 * @param bool   $live      The period ends today.
	 * @return array|null
	 */
	private static function tile( $section, $key, array $tile, array $all, array $days, array $prev_days, $live ) {
		$base = array(
			'key'           => $section . '.' . $key,
			'label'         => isset( $tile['label'] ) ? (string) $tile['label'] : $key,
			'help'          => isset( $tile['help'] ) ? (string) $tile['help'] : '',
			'format'        => isset( $tile['format'] ) && in_array( $tile['format'], array( 'number', 'money', 'percent' ), true ) ? $tile['format'] : 'number',
			'default'       => ! isset( $tile['default'] ) || (bool) $tile['default'],
			'lowerIsBetter' => ! empty( $tile['lower_is_better'] ),
		);

		if ( isset( $tile['now'] ) && is_callable( $tile['now'] ) ) {
			return $base + array(
				'value'    => round( (float) call_user_func( $tile['now'] ), 4 ),
				'previous' => null,
				'series'   => array(),
				'today'    => null,
				'yesterday' => null,
				'snapshot' => true,
			);
		}

		if ( isset( $tile['ratio'] ) && is_array( $tile['ratio'] ) && 2 === count( $tile['ratio'] ) ) {
			list( $num_key, $den_key ) = array_values( $tile['ratio'] );
			if ( empty( $all[ $num_key ]['daily'] ) || empty( $all[ $den_key ]['daily'] ) ) {
				return null;
			}
			$num      = self::daily( $section, $num_key, $all[ $num_key ], $days );
			$den      = self::daily( $section, $den_key, $all[ $den_key ], $days );
			$prev_num = self::daily( $section, $num_key, $all[ $num_key ], $prev_days );
			$prev_den = self::daily( $section, $den_key, $all[ $den_key ], $prev_days );

			$series = array();
			foreach ( $days as $i => $day ) {
				$series[] = $den[ $i ] > 0 ? round( $num[ $i ] / $den[ $i ], 4 ) : 0;
			}
			$n = count( $series );
			return $base + array(
				'value'     => array_sum( $den ) > 0 ? round( array_sum( $num ) / array_sum( $den ), 4 ) : 0,
				'previous'  => array_sum( $prev_den ) > 0 ? round( array_sum( $prev_num ) / array_sum( $prev_den ), 4 ) : null,
				'series'    => $series,
				'today'     => $live ? $series[ $n - 1 ] : null,
				'yesterday' => $live ? $series[ $n - 2 ] : null,
				'snapshot'  => false,
			);
		}

		if ( empty( $tile['daily'] ) || ! is_callable( $tile['daily'] ) ) {
			return null;
		}

		$series = self::daily( $section, $key, $tile, $days );
		$prev   = self::daily( $section, $key, $tile, $prev_days );
		$n      = count( $series );

		return $base + array(
			'value'     => round( array_sum( $series ), 4 ),
			'previous'  => round( array_sum( $prev ), 4 ),
			'series'    => $series,
			'today'     => $live ? $series[ $n - 1 ] : null,
			'yesterday' => $live ? $series[ $n - 2 ] : null,
			'snapshot'  => false,
		);
	}

	/**
	 * A tile's value for each day (0 where there was none).
	 *
	 * @param string $section Section id.
	 * @param string $key     Tile key.
	 * @param array  $tile    Tile.
	 * @param array  $days    Days, Y-m-d.
	 * @return float[]
	 */
	private static function daily( $section, $key, array $tile, array $days ) {
		$from = reset( $days );
		$to   = end( $days );
		$memo = $section . '.' . $key . '|' . $from . '|' . $to;

		if ( ! isset( self::$memo[ $memo ] ) ) {
			$values = (array) call_user_func( $tile['daily'], $from, $to );
			$out    = array();
			foreach ( $days as $day ) {
				$out[] = isset( $values[ $day ] ) ? (float) $values[ $day ] : 0.0;
			}
			self::$memo[ $memo ] = $out;
		}

		return self::$memo[ $memo ];
	}

	/**
	 * Every day from one date to another, inclusive (at most 400).
	 *
	 * @param string $from Y-m-d.
	 * @param string $to   Y-m-d.
	 * @return string[]
	 */
	public static function days( $from, $to ) {
		$out = array();
		for ( $t = strtotime( $from . ' 12:00:00 UTC' ), $end = strtotime( $to . ' 12:00:00 UTC' ); $t <= $end && count( $out ) < 400; $t += DAY_IN_SECONDS ) {
			$out[] = gmdate( 'Y-m-d', $t );
		}
		return $out ? $out : array( $from );
	}

	/*
	 * Helpers for sections.
	 */

	/**
	 * A local date range as UTC datetimes, [ start, end ).
	 *
	 * @param string $from Y-m-d (local).
	 * @param string $to   Y-m-d (local, inclusive).
	 * @return string[]
	 */
	public static function utc_range( $from, $to ) {
		return array(
			get_gmt_from_date( $from . ' 00:00:00' ),
			get_gmt_from_date( gmdate( 'Y-m-d', strtotime( $to . ' 12:00:00 UTC' ) + DAY_IN_SECONDS ) . ' 00:00:00' ),
		);
	}

	/**
	 * SQL for the local day of a UTC datetime column.
	 *
	 * @param string $column Column.
	 * @return string
	 */
	public static function local_day_sql( $column ) {
		global $wpdb;
		return $wpdb->prepare( "DATE( DATE_ADD( {$column}, INTERVAL %d SECOND ) )", (int) round( (float) get_option( 'gmt_offset' ) * HOUR_IN_SECONDS ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- a column name from our own code.
	}

	/**
	 * Rows of (d, v…) as day => value.
	 *
	 * @param array  $rows  Rows (arrays).
	 * @param string $field Value field.
	 * @return array
	 */
	public static function by_day( $rows, $field = 'v' ) {
		$out = array();
		foreach ( (array) $rows as $row ) {
			$row = (array) $row;
			if ( isset( $row['d'] ) ) {
				$out[ $row['d'] ] = (float) $row[ $field ];
			}
		}
		return $out;
	}

	/**
	 * WooCommerce's paid order statuses, as stored.
	 *
	 * @return string[]
	 */
	private static function paid_statuses() {
		$paid = function_exists( 'wc_get_is_paid_statuses' ) ? wc_get_is_paid_statuses() : array( 'processing', 'completed' );
		return array_map(
			static function ( $status ) {
				return 'wc-' . $status;
			},
			$paid
		);
	}

	/**
	 * Whether WooCommerce keeps orders in its own tables (HPOS).
	 *
	 * @return bool
	 */
	private static function hpos() {
		return class_exists( \Automattic\WooCommerce\Utilities\OrderUtil::class ) && \Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled();
	}

	/**
	 * Paid orders per local day: d, orders, revenue.
	 *
	 * @param string $from Y-m-d.
	 * @param string $to   Y-m-d.
	 * @return array day => [ orders, revenue ]
	 */
	public static function orders_daily( $from, $to ) {
		global $wpdb;
		$memo = 'orders|' . $from . '|' . $to;
		if ( isset( self::$memo[ $memo ] ) ) {
			return self::$memo[ $memo ];
		}

		$statuses = self::paid_statuses();
		$in       = implode( ',', array_fill( 0, count( $statuses ), '%s' ) );

		// phpcs:disable WordPress.DB.PreparedSQL, WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQLPlaceholders
		if ( self::hpos() ) {
			list( $a, $b ) = self::utc_range( $from, $to );
			$day  = self::local_day_sql( 'date_created_gmt' );
			$rows = $wpdb->get_results(
				$wpdb->prepare(
					"SELECT {$day} AS d, COUNT(*) AS orders, COALESCE( SUM( total_amount ), 0 ) AS revenue FROM {$wpdb->prefix}wc_orders
					 WHERE type = 'shop_order' AND status IN ({$in}) AND date_created_gmt >= %s AND date_created_gmt < %s GROUP BY d",
					array_merge( $statuses, array( $a, $b ) )
				),
				ARRAY_A
			);
		} else {
			$rows = $wpdb->get_results(
				$wpdb->prepare(
					"SELECT DATE( p.post_date ) AS d, COUNT(*) AS orders, COALESCE( SUM( CAST( m.meta_value AS DECIMAL(19,4) ) ), 0 ) AS revenue
					 FROM {$wpdb->posts} p LEFT JOIN {$wpdb->postmeta} m ON m.post_id = p.ID AND m.meta_key = '_order_total'
					 WHERE p.post_type = 'shop_order' AND p.post_status IN ({$in}) AND p.post_date >= %s AND p.post_date <= %s GROUP BY d",
					array_merge( $statuses, array( $from . ' 00:00:00', $to . ' 23:59:59' ) )
				),
				ARRAY_A
			);
		}
		// phpcs:enable WordPress.DB.PreparedSQL, WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQLPlaceholders

		$out = array();
		foreach ( (array) $rows as $row ) {
			$out[ $row['d'] ] = array( (int) $row['orders'], (float) $row['revenue'] );
		}
		self::$memo[ $memo ] = $out;
		return $out;
	}

	/**
	 * Paid orders' line items per local day: how many, and their total.
	 * With a meta key, only the items carrying it (a cart upsell, a gift…).
	 *
	 * @param string $from     Y-m-d.
	 * @param string $to       Y-m-d.
	 * @param string $meta_key Item meta key, or '' for every item.
	 * @return array day => [ quantity, total ]
	 */
	public static function items_daily( $from, $to, $meta_key = '' ) {
		global $wpdb;
		$memo = 'items|' . $meta_key . '|' . $from . '|' . $to;
		if ( isset( self::$memo[ $memo ] ) ) {
			return self::$memo[ $memo ];
		}

		$statuses = self::paid_statuses();
		$in       = implode( ',', array_fill( 0, count( $statuses ), '%s' ) );
		$items    = $wpdb->prefix . 'woocommerce_order_items';
		$meta     = $wpdb->prefix . 'woocommerce_order_itemmeta';
		$only     = '' === $meta_key ? '' : $wpdb->prepare( " AND EXISTS ( SELECT 1 FROM {$meta} k WHERE k.order_item_id = oi.order_item_id AND k.meta_key = %s )", $meta_key ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$lines    = "LEFT JOIN {$meta} q ON q.order_item_id = oi.order_item_id AND q.meta_key = '_qty' LEFT JOIN {$meta} t ON t.order_item_id = oi.order_item_id AND t.meta_key = '_line_total'";
		$sum      = 'COALESCE( SUM( CAST( q.meta_value AS DECIMAL(19,4) ) ), 0 ) AS qty, COALESCE( SUM( CAST( t.meta_value AS DECIMAL(19,4) ) ), 0 ) AS total';

		// phpcs:disable WordPress.DB.PreparedSQL, WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQLPlaceholders
		if ( self::hpos() ) {
			list( $a, $b ) = self::utc_range( $from, $to );
			$day  = self::local_day_sql( 'o.date_created_gmt' );
			$rows = $wpdb->get_results(
				$wpdb->prepare(
					"SELECT {$day} AS d, {$sum} FROM {$wpdb->prefix}wc_orders o JOIN {$items} oi ON oi.order_id = o.id AND oi.order_item_type = 'line_item' {$lines}
					 WHERE o.type = 'shop_order' AND o.status IN ({$in}) AND o.date_created_gmt >= %s AND o.date_created_gmt < %s{$only} GROUP BY d",
					array_merge( $statuses, array( $a, $b ) )
				),
				ARRAY_A
			);
		} else {
			$rows = $wpdb->get_results(
				$wpdb->prepare(
					"SELECT DATE( p.post_date ) AS d, {$sum} FROM {$wpdb->posts} p JOIN {$items} oi ON oi.order_id = p.ID AND oi.order_item_type = 'line_item' {$lines}
					 WHERE p.post_type = 'shop_order' AND p.post_status IN ({$in}) AND p.post_date >= %s AND p.post_date <= %s{$only} GROUP BY d",
					array_merge( $statuses, array( $from . ' 00:00:00', $to . ' 23:59:59' ) )
				),
				ARRAY_A
			);
		}
		// phpcs:enable WordPress.DB.PreparedSQL, WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQLPlaceholders

		$out = array();
		foreach ( (array) $rows as $row ) {
			$out[ $row['d'] ] = array( (float) $row['qty'], (float) $row['total'] );
		}
		self::$memo[ $memo ] = $out;
		return $out;
	}

	/**
	 * One column of a day => [ … ] map.
	 *
	 * @param array $daily Day => values.
	 * @param int   $index Column.
	 * @return array day => value
	 */
	public static function column( array $daily, $index ) {
		$out = array();
		foreach ( $daily as $day => $values ) {
			$out[ $day ] = $values[ $index ];
		}
		return $out;
	}

	/**
	 * "Your store": WooCommerce's paid orders.
	 *
	 * @param array $sections Sections.
	 * @return array
	 */
	public static function store_section( $sections ) {
		if ( ! class_exists( 'WooCommerce' ) ) {
			return $sections;
		}

		$sections['store'] = array(
			'name'  => __( 'Your store', 'kevlo-cart' ),
			'link'  => admin_url( 'admin.php?page=wc-admin&path=/analytics/overview' ),
			'order' => 0,
			'tiles' => array(
				'revenue' => array(
					'label'  => __( 'Sales', 'kevlo-cart' ),
					'help'   => __( 'The total of paid orders, with shipping and tax.', 'kevlo-cart' ),
					'format' => 'money',
					'daily'  => static function ( $from, $to ) {
						return self::column( self::orders_daily( $from, $to ), 1 );
					},
				),
				'orders'  => array(
					'label' => __( 'Orders', 'kevlo-cart' ),
					'help'  => __( 'Paid orders.', 'kevlo-cart' ),
					'daily' => static function ( $from, $to ) {
						return self::column( self::orders_daily( $from, $to ), 0 );
					},
				),
				'average' => array(
					'label'  => __( 'Average order', 'kevlo-cart' ),
					'help'   => __( 'Sales divided by orders.', 'kevlo-cart' ),
					'format' => 'money',
					'ratio'  => array( 'revenue', 'orders' ),
				),
				'items'   => array(
					'label' => __( 'Items sold', 'kevlo-cart' ),
					'help'  => __( 'How many products were bought in paid orders.', 'kevlo-cart' ),
					'daily' => static function ( $from, $to ) {
						return self::column( self::items_daily( $from, $to ), 0 );
					},
				),
			),
		);

		return $sections;
	}

	/*
	 * Dashboard card.
	 */

	/**
	 * Add the card to the WordPress Dashboard.
	 */
	public static function dashboard_card() {
		if ( ! self::settings()['card'] || ! self::can_view() ) {
			return;
		}
		wp_add_dashboard_widget( 'kevlo_overview', __( 'Kevlo · last 7 days', 'kevlo-cart' ), array( __CLASS__, 'render_card' ) );
	}

	/**
	 * The card's look, on the Dashboard only.
	 *
	 * @param string $hook The admin screen.
	 */
	public static function card_style( $hook ) {
		if ( 'index.php' !== $hook || ! self::settings()['card'] || ! self::can_view() ) {
			return;
		}
		wp_register_style( 'kevlo-overview-card', false, array(), (string) self::VERSION );
		wp_enqueue_style( 'kevlo-overview-card' );
		wp_add_inline_style( 'kevlo-overview-card', '.kevlo-card-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.kevlo-card-tile{border:1px solid #dcdcde;border-radius:6px;padding:8px 10px}.kevlo-card-tile__label{font-size:12px;color:#1d2327}.kevlo-card-tile__value{font-size:20px;font-weight:600;line-height:1.4}.kevlo-card-tile__change{font-size:11px;font-weight:600;margin-left:6px}.kevlo-card-tile__change.is-good{color:#007017}.kevlo-card-tile__change.is-bad{color:#b32d2e}.kevlo-card-tile svg{display:block;width:100%;height:20px}.kevlo-card-foot{display:flex;justify-content:space-between;margin-top:10px}' );
	}

	/**
	 * The card: the first six stats this person shows on the page, for the
	 * last 7 days.
	 */
	public static function render_card() {
		$to     = wp_date( 'Y-m-d' );
		$from   = wp_date( 'Y-m-d', time() - 6 * DAY_IN_SECONDS );
		$report = self::report( $from, $to );
		$prefs  = self::prefs();

		$sections = $report['sections'];
		$rank     = array_flip( $prefs['order'] );
		usort(
			$sections,
			static function ( $a, $b ) use ( $rank ) {
				$x = isset( $rank[ $a['id'] ] ) ? $rank[ $a['id'] ] : 1000;
				$y = isset( $rank[ $b['id'] ] ) ? $rank[ $b['id'] ] : 1000;
				return $x - $y;
			}
		);

		$tiles = array();
		foreach ( $sections as $section ) {
			foreach ( $section['tiles'] as $tile ) {
				$shown = isset( $prefs['tiles'][ $tile['key'] ] ) ? $prefs['tiles'][ $tile['key'] ] : $tile['default'];
				if ( $shown && count( $tiles ) < 6 ) {
					$tiles[] = $tile;
				}
			}
		}

		$url = self::settings()['page'] ? admin_url( 'admin.php?page=' . self::PAGE ) : '';

		if ( ! $tiles ) {
			echo '<p>' . esc_html__( 'No numbers yet. They appear here as your Kevlo plugins get to work.', 'kevlo-cart' ) . '</p>';
		} else {
			echo '<div class="kevlo-card-grid">';
			foreach ( $tiles as $tile ) {
				echo '<div class="kevlo-card-tile"><div class="kevlo-card-tile__label">' . esc_html( $tile['label'] ) . '</div><div class="kevlo-card-tile__value">' . esc_html( self::format( $tile['value'], $tile['format'] ) );
				$change = self::change( $tile );
				if ( null !== $change ) {
					$good = $tile['lowerIsBetter'] ? $change < 0 : $change > 0;
					printf( '<span class="kevlo-card-tile__change %s">%s %s%%</span>', esc_attr( $good ? 'is-good' : 'is-bad' ), $change > 0 ? '&#9650;' : '&#9660;', esc_html( number_format_i18n( abs( $change ) * 100 ) ) );
				}
				echo '</div>';
				echo wp_kses(
					self::sparkline( $tile['series'] ),
					array(
						'svg'      => array( 'viewbox' => true, 'preserveaspectratio' => true, 'aria-hidden' => true ),
						'polyline' => array( 'points' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true, 'vector-effect' => true ),
					)
				);
				echo '</div>';
			}
			echo '</div>';
		}

		echo '<div class="kevlo-card-foot">';
		if ( $url ) {
			printf( '<a href="%s">%s</a>', esc_url( $url . '#add-stats' ), esc_html__( 'Pick stats', 'kevlo-cart' ) );
			printf( '<a href="%s">%s</a>', esc_url( $url ), esc_html__( 'See everything', 'kevlo-cart' ) );
		}
		echo '</div>';
	}

	/**
	 * Change against the previous period, as a ratio (null: nothing to compare).
	 *
	 * @param array $tile Tile.
	 * @return float|null
	 */
	private static function change( array $tile ) {
		if ( null === $tile['previous'] || (float) $tile['previous'] <= 0 || (float) $tile['value'] === (float) $tile['previous'] ) {
			return null;
		}
		return round( ( $tile['value'] - $tile['previous'] ) / $tile['previous'], 2 );
	}

	/**
	 * A value for the card.
	 *
	 * @param float  $value  Value.
	 * @param string $format number | money | percent.
	 * @return string
	 */
	private static function format( $value, $format ) {
		if ( 'percent' === $format ) {
			return number_format_i18n( $value * 100, 1 ) . '%';
		}
		if ( 'money' === $format ) {
			if ( function_exists( 'wc_price' ) ) {
				return html_entity_decode( wp_strip_all_tags( wc_price( $value ) ), ENT_QUOTES, 'UTF-8' );
			}
			return '$' . number_format_i18n( $value, 2 );
		}
		return number_format_i18n( $value );
	}

	/**
	 * A small trend line.
	 *
	 * @param float[] $series Values.
	 * @return string SVG.
	 */
	private static function sparkline( array $series ) {
		if ( count( $series ) < 2 ) {
			return '';
		}
		$max    = max( $series );
		$min    = min( $series );
		$span   = $max - $min ? $max - $min : 1;
		$step   = 100 / ( count( $series ) - 1 );
		$points = array();
		foreach ( array_values( $series ) as $i => $v ) {
			$points[] = round( $i * $step, 2 ) . ',' . round( 18 - ( ( $v - $min ) / $span ) * 16, 2 );
		}
		return '<svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><polyline points="' . esc_attr( implode( ' ', $points ) ) . '" fill="none" stroke="#2271b1" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>';
	}
}
