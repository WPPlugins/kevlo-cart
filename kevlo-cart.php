<?php
/**
 * Plugin Name:       Kevlo Cart – Slide-Out Cart, Free Gifts & Free-Shipping Bar for WooCommerce
 * Plugin URI:        https://kevlowp.com/kevlo-cart/
 * Description:       A slide-out cart for WooCommerce: opens as shoppers add to cart, with a free-shipping progress bar, quantity controls and "You may also like" suggestions.
 * Version:           1.1.2
 * Requires at least: 6.6
 * Requires PHP:      7.4
 * Requires Plugins:  woocommerce
 * Author:            Kevlo
 * Author URI:        https://kevlowp.com/
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       kevlo-cart
 * WC requires at least: 8.0
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

define( 'KEVLO_CART_VERSION', '1.1.2' );
define( 'KEVLO_CART_FILE', __FILE__ );
define( 'KEVLO_CART_DIR', plugin_dir_path( __FILE__ ) );
define( 'KEVLO_CART_URL', plugin_dir_url( __FILE__ ) );

require_once KEVLO_CART_DIR . 'includes/class-kevlo-side-cart.php';

KEVLO_Side_Cart::init();
