<?php
/**
 * The Kevlo family of plugins, for the "More from Kevlo" screen.
 *
 * Each Kevlo plugin ships the same catalog (Kevlo has the original in
 * KEVLO_Family) and works out, on this site, whether each one is
 * active, installed or missing, so the screen can say "Open", "Activate"
 * or "Get it free". Paid add-ons link to their plans.
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * Kevlo's plugins.
 */
class KEVLO_Side_Cart_Family {

	/**
	 * The catalog. Keep in sync with KEVLO_Family::items().
	 *
	 * @return array[]
	 */
	public static function items() {
		return array(
			array(
				'slug'      => 'kevlo',
				'file'      => 'kevlo/kevlo.php',
				'name'      => 'Kevlo Marketing',
				'tagline'   => __( 'Email marketing, automations and a shared inbox', 'kevlo-cart' ),
				'features'  => array( __( 'Abandoned cart recovery', 'kevlo-cart' ), __( 'Campaigns and pop-ups', 'kevlo-cart' ), __( 'Live chat and email in one inbox', 'kevlo-cart' ) ),
				'type'      => 'free',
				'page'      => 'kevlo-dashboard',
				'available' => true,
			),
			array(
				'slug'      => 'kevlo-checkout',
				'file'      => 'kevlo-checkout/kevlo-checkout.php',
				'name'      => 'Kevlo Checkout',
				'tagline'   => __( 'A fast, distraction-free checkout on any device', 'kevlo-cart' ),
				'features'  => array( __( 'Short, step-by-step checkout', 'kevlo-cart' ), __( 'Order summary with quantities', 'kevlo-cart' ), __( 'Your own checkout questions', 'kevlo-cart' ) ),
				'type'      => 'free',
				'page'      => 'kevlo-checkout',
				'available' => true,
			),
			array(
				'slug'      => 'kevlo-cart',
				'file'      => 'kevlo-cart/kevlo-cart.php',
				'name'      => 'Kevlo Cart',
				'tagline'   => __( 'A slide-out cart that sells more', 'kevlo-cart' ),
				'features'  => array( __( 'Opens as they add to cart', 'kevlo-cart' ), __( 'Free-shipping and free-gift goals', 'kevlo-cart' ), __( '“You may also like” suggestions', 'kevlo-cart' ) ),
				'type'      => 'free',
				'page'      => 'kevlo-cart',
				'available' => true,
			),
			array(
				'slug'      => 'kevlo-rewards',
				'file'      => 'kevlo-rewards/kevlo-rewards.php',
				'name'      => 'Kevlo Rewards',
				'tagline'   => __( 'Loyalty points and refer-a-friend', 'kevlo-cart' ),
				'features'  => array( __( 'Points for orders and reviews', 'kevlo-cart' ), __( 'Refer-a-friend rewards', 'kevlo-cart' ), __( 'Free products or shipping as rewards', 'kevlo-cart' ) ),
				'type'      => 'free',
				'page'      => 'kevlo-rewards',
				'available' => true,
			),
			array(
				'slug'      => 'kevlo-affiliates',
				'file'      => 'kevlo-affiliates/kevlo-affiliates.php',
				'name'      => 'Kevlo Affiliates',
				'tagline'   => __( 'Your own affiliate program', 'kevlo-cart' ),
				'features'  => array( __( 'Unlimited affiliates, free', 'kevlo-cart' ), __( 'A sign-up page and a dashboard for affiliates', 'kevlo-cart' ), __( 'Approvals, payouts and banners to share', 'kevlo-cart' ) ),
				'type'      => 'free',
				'page'      => 'kevlo-affiliates',
				'available' => true,
			),
			array(
				'slug'      => 'kevlo-orders',
				'file'      => 'kevlo-orders/kevlo-orders.php',
				'name'      => 'Kevlo Orders',
				'tagline'   => __( 'Invoices, quotes and a cleaner orders screen', 'kevlo-cart' ),
				'features'  => array( __( 'PDF invoices for every order', 'kevlo-cart' ), __( 'Quotes customers accept online', 'kevlo-cart' ), __( 'Payment reminders by email', 'kevlo-cart' ) ),
				'type'      => 'free',
				'page'      => 'kevlo-orders',
				'available' => true,
			),
			array(
				'slug'      => 'kevlo-pro',
				'file'      => 'kevlo-pro/kevlo-pro.php',
				'name'      => 'Kevlo Marketing Pro',
				'tagline'   => __( 'Every automation, SMS and WhatsApp, Write with AI', 'kevlo-cart' ),
				'features'  => array( __( 'All automation triggers and branching', 'kevlo-cart' ), __( 'Texts, WhatsApp and Messenger', 'kevlo-cart' ), __( 'Advanced pop-ups', 'kevlo-cart' ) ),
				'type'      => 'pro',
				'page'      => 'kevlo-dashboard',
				'url'       => 'https://kevlowp.com/pricing/',
				'available' => true,
			),
			array(
				'slug'      => 'kevlo-checkout-pro',
				'file'      => 'kevlo-checkout-pro/kevlo-checkout-pro.php',
				'name'      => 'Kevlo Checkout Pro',
				'tagline'   => __( 'More designs, order bumps and one-click offers', 'kevlo-cart' ),
				'features'  => array( __( 'Bold, Focus and Luxe designs', 'kevlo-cart' ), __( 'Order bumps with A/B tests', 'kevlo-cart' ), __( 'One-click offer after payment', 'kevlo-cart' ) ),
				'type'      => 'pro',
				'page'      => 'kevlo-checkout',
				'url'       => 'https://kevlowp.com/kevlo-checkout/#pricing',
				'available' => true,
			),
			array(
				'slug'      => 'kevlo-cart-pro',
				'file'      => 'kevlo-cart-pro/kevlo-cart-pro.php',
				'name'      => 'Kevlo Cart Pro',
				'tagline'   => __( 'Upsell offers in the cart', 'kevlo-cart' ),
				'features'  => array( __( 'Offers for certain products or cart amounts', 'kevlo-cart' ), __( 'A discount just for the offer', 'kevlo-cart' ), __( 'A/B test your offers', 'kevlo-cart' ) ),
				'type'      => 'pro',
				'page'      => 'kevlo-cart',
				'url'       => 'https://kevlowp.com/kevlo-cart/#pricing',
				'available' => true,
			),
			array(
				'slug'      => 'kevlo-rewards-pro',
				'file'      => 'kevlo-rewards-pro/kevlo-rewards-pro.php',
				'name'      => 'Kevlo Rewards Pro',
				'tagline'   => __( 'VIP tiers, birthday points and more', 'kevlo-cart' ),
				'features'  => array( __( 'VIP tiers with bonus points', 'kevlo-cart' ), __( 'Birthday points', 'kevlo-cart' ), __( 'Bonus-points days', 'kevlo-cart' ) ),
				'type'      => 'pro',
				'page'      => 'kevlo-rewards',
				'url'       => 'https://kevlowp.com/kevlo-rewards/#pricing',
				'available' => true,
			),
			array(
				'slug'      => 'kevlo-affiliates-pro',
				'file'      => 'kevlo-affiliates-pro/kevlo-affiliates-pro.php',
				'name'      => 'Kevlo Affiliates Pro',
				'tagline'   => __( 'Coupons, tiers, bonuses and automatic payouts', 'kevlo-cart' ),
				'features'  => array( __( 'Coupon codes for affiliates', 'kevlo-cart' ), __( 'Tiers and performance bonuses', 'kevlo-cart' ), __( 'PayPal and Stripe payouts on a schedule', 'kevlo-cart' ) ),
				'type'      => 'pro',
				'page'      => 'kevlo-affiliates',
				'url'       => 'https://kevlowp.com/kevlo-affiliates/#pricing',
				'available' => true,
			),
		);
	}

	/**
	 * The catalog with this site's status and the right button for each.
	 *
	 * @param string $from Which plugin is asking (for link tracking).
	 * @return array[]
	 */
	public static function catalog( $from = 'kevlo-cart' ) {
		if ( ! function_exists( 'get_plugins' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		$installed = get_plugins();
		$out       = array();

		foreach ( self::items() as $item ) {
			$status = 'missing';
			if ( isset( $installed[ $item['file'] ] ) ) {
				$status = is_plugin_active( $item['file'] ) ? 'active' : 'installed';
			}

			$action = '';
			if ( 'active' === $status ) {
				$action = admin_url( 'admin.php?page=' . $item['page'] );
			} elseif ( 'installed' === $status && current_user_can( 'activate_plugins' ) ) {
				$action = wp_nonce_url( admin_url( 'plugins.php?action=activate&plugin=' . rawurlencode( $item['file'] ) ), 'activate-plugin_' . $item['file'] );
			} elseif ( 'pro' === $item['type'] ) {
				$action = add_query_arg( array( 'utm_source' => $from, 'utm_medium' => 'plugin', 'utm_campaign' => 'more-from-kevlo' ), $item['url'] );
			} elseif ( $item['available'] && current_user_can( 'install_plugins' ) ) {
				$action = admin_url( 'plugin-install.php?tab=search&type=term&s=' . rawurlencode( $item['name'] ) );
			}

			$out[] = array(
				'slug'      => $item['slug'],
				'name'      => $item['name'],
				'tagline'   => $item['tagline'],
				'features'  => $item['features'],
				'type'      => $item['type'],
				'available' => $item['available'],
				'status'    => $status,
				'action'    => $action,
			);
		}

		return $out;
	}
}
