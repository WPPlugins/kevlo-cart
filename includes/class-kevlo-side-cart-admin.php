<?php
/**
 * Kevlo Cart admin: its own top-level menu and React screens.
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * Admin menu and screens.
 */
class KEVLO_Side_Cart_Admin {

	/**
	 * Register hooks.
	 */
	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'enqueue' ) );
		add_filter( 'admin_body_class', array( __CLASS__, 'body_class' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( KEVLO_CART_FILE ), array( __CLASS__, 'action_links' ) );
	}

	/**
	 * The screens: page slug => [ title, menu label, route ].
	 *
	 * @return array
	 */
	public static function pages() {
		/**
		 * Filters Kevlo Cart's admin screens.
		 *
		 * @param array $pages Slug => [ title, menu, route ].
		 */
		return apply_filters(
			'kevlo_side_cart_admin_pages',
			array(
				'kevlo-cart' => array( __( 'Kevlo Cart', 'kevlo-cart' ), __( 'Settings', 'kevlo-cart' ), 'settings' ),
			)
		) + array(
			// Always last.
			'kevlo-cart-more' => array( __( 'More from Kevlo', 'kevlo-cart' ), __( 'More from Kevlo', 'kevlo-cart' ), 'more' ),
		);
	}

	/**
	 * The Kevlo Checkout menu.
	 */
	public static function menu() {
		add_menu_page(
			__( 'Kevlo Cart', 'kevlo-cart' ),
			__( 'Kevlo Cart', 'kevlo-cart' ),
			'manage_woocommerce',
			'kevlo-cart',
			array( __CLASS__, 'render' ),
			self::menu_icon(),
			57
		);

		foreach ( self::pages() as $slug => $page ) {
			add_submenu_page( 'kevlo-cart', $page[0], $page[1], 'manage_woocommerce', $slug, array( __CLASS__, 'render' ) );
		}
	}

	/**
	 * The Kevlo "K" as a menu icon (WordPress tints it).
	 *
	 * @return string
	 */
	public static function menu_icon() {
		$svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path fill="black" d="M3 3.5A1.5 1.5 0 0 1 4.5 2h2A1.5 1.5 0 0 1 8 3.5v13A1.5 1.5 0 0 1 6.5 18h-2A1.5 1.5 0 0 1 3 16.5zM9.4 9.2 13 4.6c.3-.4.7-.6 1.2-.6h2.3c.8 0 1.3 1 .8 1.6L13.9 10zM9.4 10.8h4.5l3.4 4.4c.5.7 0 1.6-.8 1.6h-2.3c-.5 0-.9-.2-1.2-.6z"/></svg>';
		return 'data:image/svg+xml;base64,' . base64_encode( $svg ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- menu icon.
	}

	/**
	 * The slug of the screen being viewed, if it's one of ours.
	 *
	 * @return string
	 */
	private static function current() {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$page = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : '';
		return isset( self::pages()[ $page ] ) ? $page : '';
	}

	/**
	 * Mount point.
	 */
	public static function render() {
		$slug = self::current();
		$page = $slug ? self::pages()[ $slug ] : array( '', '', 'settings' );

		if ( ! file_exists( KEVLO_CART_DIR . 'build/index.js' ) ) {
			echo '<div class="wrap"><div class="notice notice-error"><p>' . esc_html__( 'Kevlo Cart’s admin screens have not been built. Run "npm run build".', 'kevlo-cart' ) . '</p></div></div>';
			return;
		}

		printf( '<div id="kevlo-root" class="kevlo-root" data-route="%s"></div>', esc_attr( $page[2] ) );
	}

	/**
	 * Body class so the screen gets the app's look.
	 *
	 * @param string $classes Classes.
	 * @return string
	 */
	public static function body_class( $classes ) {
		return self::current() ? $classes . ' kevlo-app-screen' : $classes;
	}

	/**
	 * Load the app on our screens.
	 */
	public static function enqueue() {
		if ( ! self::current() ) {
			return;
		}
		self::enqueue_app();
	}

	/**
	 * The app and its boot data (also for the Kevlo overview page).
	 */
	public static function enqueue_app() {
		$asset_file = KEVLO_CART_DIR . 'build/index.asset.php';
		if ( ! file_exists( $asset_file ) ) {
			return;
		}
		$asset = include $asset_file;

		wp_enqueue_media();
		// The cart's own styles, for the live preview on the settings page.
		wp_enqueue_style( 'kevlo-side-cart', KEVLO_CART_URL . 'assets/cart.css', array(), KEVLO_CART_VERSION );
		// window.kevloApp first, so scripts added below can read it.
		wp_register_script( 'kevlo-cart-config', false, array(), KEVLO_CART_VERSION, true );
		wp_enqueue_script( 'kevlo-cart-config' );

		$pages = array();
		foreach ( self::pages() as $slug => $page ) {
			$pages[ $page[2] ] = admin_url( 'admin.php?page=' . $slug );
		}

		wp_add_inline_script(
			'kevlo-cart-config',
			'window.kevloApp = ' . wp_json_encode(
				array(
					'product'    => 'cart',
					'version'    => KEVLO_CART_VERSION,
					'restRoot'   => esc_url_raw( rest_url( KEVLO_Side_Cart_REST::NS ) ),
					'kevloRestRoot' => esc_url_raw( rest_url( 'kevlo/v1' ) ),
					'nonce'      => wp_create_nonce( 'wp_rest' ),
					'pages'      => $pages,
					'upgradeUrl' => apply_filters( 'kevlo_side_cart_upgrade_url', 'https://kevlowp.com/pricing/?utm_source=kevlo-cart&utm_medium=plugin' ),
					'features'   => (object) array(),
					'adminUrl'   => admin_url(),
					'hasWoo'     => true,
					'kevlo'      => function_exists( 'kevlo' ),
					'family'     => KEVLO_Side_Cart_Family::catalog( 'kevlo-cart' ),
					'currency'   => array(
						'code'     => get_woocommerce_currency(),
						'symbol'   => html_entity_decode( get_woocommerce_currency_symbol(), ENT_QUOTES, 'UTF-8' ),
						'decimals' => wc_get_price_decimals(),
						'position' => get_option( 'woocommerce_currency_pos', 'left' ),
					),
				)
			) . ';',
			'before'
		);

		/**
		 * On Kevlo Cart's screens, after window.kevloApp and before the app
		 * (Kevlo Cart Pro adds its screens and its styles for the preview).
		 */
		do_action( 'kevlo_side_cart_admin_enqueue' );
		wp_enqueue_script( 'kevlo-cart-app', KEVLO_CART_URL . 'build/index.js', array_merge( $asset['dependencies'], array( 'kevlo-cart-config' ) ), $asset['version'], true );
		if ( file_exists( KEVLO_CART_DIR . 'build/index.css' ) ) {
			wp_enqueue_style( 'kevlo-cart-app', KEVLO_CART_URL . 'build/index.css', array(), $asset['version'] );
		}
	}

	/**
	 * "Settings" link on the Plugins screen.
	 *
	 * @param string[] $links Links.
	 * @return string[]
	 */
	public static function action_links( $links ) {
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'admin.php?page=kevlo-cart' ) ) . '">' . esc_html__( 'Settings', 'kevlo-cart' ) . '</a>' );
		return $links;
	}
}
