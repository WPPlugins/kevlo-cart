<?php
/**
 * Kevlo Cart: boot.
 *
 * Classes are KEVLO_Side_Cart_* (Kevlo's abandoned-cart module already
 * uses KEVLO_Cart_*), and options and URLs use "kevlo_side_cart".
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * Plugin bootstrap.
 */
class KEVLO_Side_Cart {

	/**
	 * Start up.
	 */
	public static function init() {
		spl_autoload_register( array( __CLASS__, 'autoload' ) );

		add_action( 'before_woocommerce_init', array( __CLASS__, 'declare_compatibility' ) );
		add_action( 'plugins_loaded', array( __CLASS__, 'boot' ), 20 );
	}

	/**
	 * Load KEVLO_Side_Cart_* classes from includes/.
	 *
	 * @param string $class_name Class.
	 */
	public static function autoload( $class_name ) {
		if ( 0 !== strpos( $class_name, 'KEVLO_Side_Cart_' ) ) {
			return;
		}
		$file = KEVLO_CART_DIR . 'includes/class-' . strtolower( str_replace( '_', '-', $class_name ) ) . '.php';
		if ( is_readable( $file ) ) {
			require_once $file;
		}
	}

	/**
	 * Works with WooCommerce's order tables (HPOS) and the cart/checkout blocks.
	 */
	public static function declare_compatibility() {
		if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', KEVLO_CART_FILE, true );
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', KEVLO_CART_FILE, true );
		}
	}

	/**
	 * Once WooCommerce has loaded.
	 */
	public static function boot() {
		if ( ! class_exists( 'WooCommerce' ) ) {
			add_action( 'admin_notices', array( __CLASS__, 'notice_no_woocommerce' ) );
			return;
		}

		KEVLO_Side_Cart_Front::init();
		KEVLO_Side_Cart_Gift::init();
		KEVLO_Side_Cart_Rules::init();
		KEVLO_Side_Cart_Extras::init();
		KEVLO_Side_Cart_Insights::init();
		KEVLO_Side_Cart_REST::init();

		if ( is_admin() ) {
			KEVLO_Side_Cart_Admin::init();
			KEVLO_Side_Cart_Review_Ask::init();
		}

		// The Kevlo overview (Analytics → Kevlo), shared with the other Kevlo plugins.
		KEVLO_Side_Cart_Overview::boot(
			array(
				'enqueue' => array( 'KEVLO_Side_Cart_Admin', 'enqueue_app' ),
				'script'  => 'kevlo-cart-app',
			)
		);
		add_filter( 'kevlo_overview_sections', array( 'KEVLO_Side_Cart_Insights', 'overview_section' ) );

		/**
		 * Fires once Kevlo Cart has loaded.
		 */
		do_action( 'kevlo_side_cart_loaded' );
	}

	/**
	 * WooCommerce is missing.
	 */
	public static function notice_no_woocommerce() {
		if ( current_user_can( 'activate_plugins' ) ) {
			echo '<div class="notice notice-warning"><p>' . esc_html__( 'Kevlo Cart needs WooCommerce. Install and activate WooCommerce to use it.', 'kevlo-cart' ) . '</p></div>';
		}
	}
}
