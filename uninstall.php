<?php
/**
 * Uninstall Kevlo Cart.
 *
 * Its settings are only removed when the store owner defines
 * KEVLO_REMOVE_ALL_DATA, so reinstalling brings them back as they were.
 *
 * @package KevloCart
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

if ( ! defined( 'KEVLO_REMOVE_ALL_DATA' ) || ! KEVLO_REMOVE_ALL_DATA ) {
	return;
}

global $wpdb;

// phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
$wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE 'kevlo\_side\_cart\_%' OR option_name LIKE '\_transient\_%kevlo\_side\_cart\_%'" );
