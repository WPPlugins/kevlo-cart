<?php
/**
 * Kevlo Cart drawer contents. Replaced whole by WooCommerce's cart
 * fragments whenever the cart changes.
 *
 * @var array   $settings Kevlo Cart settings.
 * @var WC_Cart $cart     The cart.
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

$kevlo_count   = (int) $cart->get_cart_contents_count();
$kevlo_message = WC()->session ? WC()->session->get( 'kevlo_side_cart_message' ) : null;
if ( $kevlo_message ) {
	WC()->session->set( 'kevlo_side_cart_message', null );
}
?>
<?php
$kevlo_saved = $settings['save_later'] ? KEVLO_Side_Cart_Extras::saved_products() : array();
// "Saved for later", under the items (and in an empty cart).
$kevlo_saved_html = static function () use ( $kevlo_saved ) {
	if ( ! $kevlo_saved ) {
		return;
	}
	?>
	<section class="kevlo-sc-saved">
		<h3><?php echo esc_html( sprintf( /* translators: %d: items saved. */ __( 'Saved for later (%d)', 'kevlo-cart' ), count( $kevlo_saved ) ) ); ?></h3>
		<ul>
			<?php foreach ( $kevlo_saved as $kevlo_index => $kevlo_entry ) : ?>
				<li data-saved="<?php echo esc_attr( $kevlo_index ); ?>">
					<span class="kevlo-sc-saved__img"><?php echo wp_kses_post( $kevlo_entry['product']->get_image( array( 96, 96 ) ) ); ?></span>
					<span class="kevlo-sc-saved__info">
						<span class="kevlo-sc-saved__name"><?php echo esc_html( wp_strip_all_tags( $kevlo_entry['product']->get_name() ) ); ?></span>
						<span class="kevlo-sc-saved__price"><?php echo wp_kses_post( $kevlo_entry['product']->get_price_html() ); ?></span>
					</span>
					<span class="kevlo-sc-saved__actions">
						<?php if ( $kevlo_entry['product']->is_purchasable() && $kevlo_entry['product']->is_in_stock() ) : ?>
							<button type="button" class="kevlo-sc-saved__move" data-saved-do="move"><?php esc_html_e( 'Move to cart', 'kevlo-cart' ); ?></button>
						<?php else : ?>
							<span class="kevlo-sc-saved__out"><?php esc_html_e( 'Out of stock', 'kevlo-cart' ); ?></span>
						<?php endif; ?>
						<button type="button" class="kevlo-sc-saved__remove" data-saved-do="remove" aria-label="<?php esc_attr_e( 'Remove from saved', 'kevlo-cart' ); ?>">&times;</button>
					</span>
				</li>
			<?php endforeach; ?>
		</ul>
	</section>
	<?php
};
?>
<div class="kevlo-sc-inner">
	<header class="kevlo-sc-head">
		<h2 class="kevlo-sc-title">
			<?php echo esc_html( $settings['title'] ); ?>
			<?php if ( $kevlo_count ) : ?>
				<span class="kevlo-sc-title__count">(<?php echo esc_html( $kevlo_count ); ?>)</span>
			<?php endif; ?>
		</h2>
		<button type="button" class="kevlo-sc-close" data-kevlo-sc-close aria-label="<?php esc_attr_e( 'Close cart', 'kevlo-cart' ); ?>">
			<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
		</button>
	</header>

	<?php if ( $cart->is_empty() ) : ?>
		<div class="kevlo-sc-empty">
			<?php echo wp_kses( KEVLO_Side_Cart_Front::bag_icon(), KEVLO_Side_Cart_Front::allowed_html() ); ?>
			<p><?php esc_html_e( 'Your cart is empty.', 'kevlo-cart' ); ?></p>
			<a class="kevlo-sc-cta" href="<?php echo esc_url( wc_get_page_permalink( 'shop' ) ); ?>"><?php esc_html_e( 'Start shopping', 'kevlo-cart' ); ?></a>
		</div>
		<?php if ( $kevlo_saved ) : ?>
			<div class="kevlo-sc-body"><?php $kevlo_saved_html(); ?></div>
		<?php endif; ?>
	<?php else : ?>
		<?php
		/**
		 * Beside the cart, on wide screens (Kevlo Cart Pro shows "Frequently
		 * bought together" here). Placed against the cart's left edge.
		 *
		 * @param array   $settings Settings.
		 * @param WC_Cart $cart     Cart.
		 */
		do_action( 'kevlo_side_cart_beside', $settings, $cart );
		?>
		<?php echo wp_kses( KEVLO_Side_Cart_Front::goals_html( $settings ), KEVLO_Side_Cart_Front::allowed_html() ); ?>

		<div class="kevlo-sc-body">
			<ul class="kevlo-sc-items">
				<?php
				foreach ( $cart->get_cart() as $kevlo_key => $kevlo_item ) :
					$kevlo_product = apply_filters( 'woocommerce_cart_item_product', $kevlo_item['data'], $kevlo_item, $kevlo_key );
					if ( ! $kevlo_product || ! $kevlo_product->exists() || $kevlo_item['quantity'] <= 0 || ! apply_filters( 'woocommerce_widget_cart_item_visible', true, $kevlo_item, $kevlo_key ) ) {
						continue;
					}
					$kevlo_qty   = (int) $kevlo_item['quantity'];
					$kevlo_link  = $kevlo_product->is_visible() ? $kevlo_product->get_permalink( $kevlo_item ) : '';
					$kevlo_gift  = KEVLO_Side_Cart_Gift::is_gift( $kevlo_item );
					$kevlo_fixed = $kevlo_gift || $kevlo_product->is_sold_individually();
					?>
					<li class="kevlo-sc-item<?php echo $kevlo_gift ? ' is-gift' : ''; ?>" data-key="<?php echo esc_attr( $kevlo_key ); ?>">
						<a class="kevlo-sc-item__img" href="<?php echo esc_url( $kevlo_link ? $kevlo_link : '#' ); ?>" tabindex="-1"><?php echo wp_kses_post( $kevlo_product->get_image( array( 160, 160 ) ) ); ?></a>
						<div class="kevlo-sc-item__info">
							<?php if ( $kevlo_gift ) : ?>
								<span class="kevlo-sc-item__tag"><?php esc_html_e( 'Free gift', 'kevlo-cart' ); ?></span>
							<?php endif; ?>
							<a class="kevlo-sc-item__name" href="<?php echo esc_url( $kevlo_link ? $kevlo_link : '#' ); ?>"><?php echo wp_kses_post( apply_filters( 'woocommerce_cart_item_name', $kevlo_product->get_name(), $kevlo_item, $kevlo_key ) ); ?></a>
							<?php $kevlo_pick = KEVLO_Side_Cart_Extras::shopper_picks( $kevlo_item ); ?>
							<?php $kevlo_options = ( $settings['change_options'] && ! $kevlo_gift ) || $kevlo_pick ? KEVLO_Side_Cart_Extras::options( $kevlo_item ) : array(); ?>
							<?php if ( $kevlo_options ) : ?>
								<?php if ( $kevlo_pick && ! KEVLO_Side_Cart_Extras::picked( $kevlo_item ) ) : ?>
									<span class="kevlo-sc-options__prompt"><?php echo esc_html( KEVLO_Side_Cart_Extras::choose_prompt( $kevlo_options ) ); ?></span>
								<?php endif; ?>
								<?php $kevlo_choosing = $kevlo_pick && ! KEVLO_Side_Cart_Extras::picked( $kevlo_item ); ?>
								<span class="kevlo-sc-options<?php echo $kevlo_choosing ? ' is-choosing' : ''; ?>">
									<?php foreach ( $kevlo_options as $kevlo_option ) : ?>
										<?php
										// A few choices show as buttons; more open a menu. The select stays (hidden): it's what's sent.
										$kevlo_as_pills = count( $kevlo_option['options'] ) <= KEVLO_Side_Cart_Extras::PILLS_UP_TO;
										$kevlo_current  = isset( $kevlo_option['options'][ $kevlo_option['selected'] ] ) ? $kevlo_option['options'][ $kevlo_option['selected'] ] : '';
										?>
										<span class="kevlo-sc-option" data-option>
											<select class="kevlo-sc-option__native" data-attribute="<?php echo esc_attr( $kevlo_option['name'] ); ?>" aria-hidden="true" tabindex="-1">
												<?php foreach ( $kevlo_option['options'] as $kevlo_value => $kevlo_label ) : ?>
													<option value="<?php echo esc_attr( $kevlo_value ); ?>" <?php selected( $kevlo_option['selected'], $kevlo_value ); ?>><?php echo esc_html( $kevlo_label ); ?></option>
												<?php endforeach; ?>
											</select>
											<?php if ( $kevlo_as_pills ) : ?>
												<span class="kevlo-sc-pills" role="radiogroup" aria-label="<?php echo esc_attr( $kevlo_option['label'] ); ?>">
													<?php foreach ( $kevlo_option['options'] as $kevlo_value => $kevlo_label ) : ?>
														<?php $kevlo_on = ! $kevlo_choosing && (string) $kevlo_option['selected'] === (string) $kevlo_value; ?>
														<button type="button" class="kevlo-sc-pill<?php echo $kevlo_on ? ' is-on' : ''; ?>" role="radio" aria-checked="<?php echo $kevlo_on ? 'true' : 'false'; ?>" data-value="<?php echo esc_attr( $kevlo_value ); ?>"><?php echo esc_html( $kevlo_label ); ?></button>
													<?php endforeach; ?>
												</span>
											<?php else : ?>
												<span class="kevlo-sc-menu">
													<button type="button" class="kevlo-sc-menu__button" aria-haspopup="listbox" aria-expanded="false">
														<span class="screen-reader-text"><?php echo esc_html( $kevlo_option['label'] ); ?>: </span>
														<span class="kevlo-sc-menu__current"><?php echo esc_html( $kevlo_choosing ? KEVLO_Side_Cart_Extras::choose_prompt( array( $kevlo_option ) ) : $kevlo_current ); ?></span>
													</button>
													<span class="kevlo-sc-menu__list" role="listbox" aria-label="<?php echo esc_attr( $kevlo_option['label'] ); ?>" hidden>
														<?php foreach ( $kevlo_option['options'] as $kevlo_value => $kevlo_label ) : ?>
															<?php $kevlo_on = ! $kevlo_choosing && (string) $kevlo_option['selected'] === (string) $kevlo_value; ?>
															<button type="button" class="kevlo-sc-menu__item<?php echo $kevlo_on ? ' is-on' : ''; ?>" role="option" aria-selected="<?php echo $kevlo_on ? 'true' : 'false'; ?>" data-value="<?php echo esc_attr( $kevlo_value ); ?>"><?php echo esc_html( $kevlo_label ); ?></button>
														<?php endforeach; ?>
													</span>
												</span>
											<?php endif; ?>
										</span>
									<?php endforeach; ?>
								</span>
							<?php else : ?>
								<?php echo wp_kses( wc_get_formatted_cart_item_data( $kevlo_item ), KEVLO_Side_Cart_Front::allowed_html() ); ?>
							<?php endif; ?>
							<?php $kevlo_choices = KEVLO_Side_Cart_Gift::choices_for( $kevlo_item ); ?>
							<?php if ( $kevlo_choices ) : ?>
								<div class="kevlo-sc-gift-pick" role="group" aria-label="<?php esc_attr_e( 'Choose your gift', 'kevlo-cart' ); ?>">
									<span class="kevlo-sc-gift-pick__label"><?php esc_html_e( 'Choose your gift', 'kevlo-cart' ); ?></span>
									<span class="kevlo-sc-gift-pick__list">
										<?php foreach ( $kevlo_choices[1] as $kevlo_choice ) : ?>
											<?php $kevlo_on = in_array( $kevlo_choice->get_id(), array( (int) $kevlo_item['product_id'], (int) $kevlo_item['variation_id'] ), true ); ?>
											<button type="button" class="kevlo-sc-gift-pick__option<?php echo $kevlo_on ? ' is-on' : ''; ?>" data-gift-tier="<?php echo esc_attr( $kevlo_choices[0] ); ?>" data-gift-pick="<?php echo esc_attr( $kevlo_choice->get_id() ); ?>" aria-pressed="<?php echo $kevlo_on ? 'true' : 'false'; ?>" title="<?php echo esc_attr( wp_strip_all_tags( $kevlo_choice->get_name() ) ); ?>">
												<?php echo wp_kses_post( $kevlo_choice->get_image( array( 80, 80 ) ) ); ?>
												<span class="screen-reader-text"><?php echo esc_html( wp_strip_all_tags( $kevlo_choice->get_name() ) ); ?></span>
											</button>
										<?php endforeach; ?>
									</span>
								</div>
							<?php endif; ?>
							<div class="kevlo-sc-item__row">
								<span class="kevlo-sc-qty" role="group" aria-label="<?php esc_attr_e( 'Quantity', 'kevlo-cart' ); ?>">
									<?php if ( ! $kevlo_fixed ) : ?>
										<button type="button" data-qty="<?php echo esc_attr( $kevlo_qty - 1 ); ?>" aria-label="<?php esc_attr_e( 'One fewer', 'kevlo-cart' ); ?>">&minus;</button>
									<?php endif; ?>
									<span><?php echo esc_html( $kevlo_qty ); ?></span>
									<?php if ( ! $kevlo_fixed ) : ?>
										<button type="button" data-qty="<?php echo esc_attr( $kevlo_qty + 1 ); ?>" aria-label="<?php esc_attr_e( 'One more', 'kevlo-cart' ); ?>">+</button>
									<?php endif; ?>
								</span>
								<span class="kevlo-sc-item__prices">
									<span class="kevlo-sc-item__price"><?php echo wp_kses( apply_filters( 'woocommerce_cart_item_subtotal', $cart->get_product_subtotal( $kevlo_product, $kevlo_qty ), $kevlo_item, $kevlo_key ), KEVLO_Side_Cart_Front::allowed_html() ); ?></span>
									<?php if ( $kevlo_qty > 1 && ! $kevlo_gift ) : ?>
										<span class="kevlo-sc-item__each">
											<?php
											/* translators: %s: price of one item. */
											echo wp_kses( sprintf( __( '%s each', 'kevlo-cart' ), apply_filters( 'woocommerce_cart_item_price', $cart->get_product_price( $kevlo_product ), $kevlo_item, $kevlo_key ) ), KEVLO_Side_Cart_Front::allowed_html() );
											?>
										</span>
									<?php endif; ?>
								</span>
							</div>
							<span class="kevlo-sc-item__links">
								<button type="button" class="kevlo-sc-item__remove" data-qty="0"><?php esc_html_e( 'Remove', 'kevlo-cart' ); ?></button>
								<?php if ( $settings['save_later'] && ! $kevlo_gift ) : ?>
									<button type="button" class="kevlo-sc-item__remove kevlo-sc-item__save" data-save-later><?php esc_html_e( 'Save for later', 'kevlo-cart' ); ?></button>
								<?php endif; ?>
							</span>
						</div>
					</li>
				<?php endforeach; ?>
			</ul>

			<?php
			/**
			 * After the cart's items (Kevlo Cart Pro shows its offers here).
			 *
			 * @param array   $settings Settings.
			 * @param WC_Cart $cart     Cart.
			 */
			do_action( 'kevlo_side_cart_after_items', $settings, $cart );
			?>

			<?php $kevlo_saved_html(); ?>

			<?php $kevlo_suggestions = $settings['suggestions'] ? KEVLO_Side_Cart_Front::suggestions() : array(); ?>
			<?php if ( $kevlo_suggestions ) : ?>
				<section class="kevlo-sc-suggest">
					<h3><?php echo esc_html( $settings['suggestions_title'] ); ?></h3>
					<ul>
						<?php foreach ( $kevlo_suggestions as $kevlo_product ) : ?>
							<li>
								<a class="kevlo-sc-suggest__img" href="<?php echo esc_url( $kevlo_product->get_permalink() ); ?>"><?php echo wp_kses_post( $kevlo_product->get_image( array( 120, 120 ) ) ); ?></a>
								<a class="kevlo-sc-suggest__name" href="<?php echo esc_url( $kevlo_product->get_permalink() ); ?>"><?php echo esc_html( $kevlo_product->get_name() ); ?></a>
								<span class="kevlo-sc-suggest__price"><?php echo wp_kses_post( $kevlo_product->get_price_html() ); ?></span>
								<button type="button" class="kevlo-sc-suggest__add" data-add="<?php echo esc_attr( $kevlo_product->get_id() ); ?>"><?php esc_html_e( 'Add', 'kevlo-cart' ); ?></button>
							</li>
						<?php endforeach; ?>
					</ul>
				</section>
			<?php endif; ?>
		</div>

		<footer class="kevlo-sc-foot">
			<?php if ( $settings['coupon'] && wc_coupons_enabled() ) : ?>
				<form class="kevlo-sc-coupon">
					<label class="screen-reader-text" for="kevlo-sc-coupon-code"><?php esc_html_e( 'Discount code', 'kevlo-cart' ); ?></label>
					<input type="text" id="kevlo-sc-coupon-code" name="code" placeholder="<?php esc_attr_e( 'Discount code', 'kevlo-cart' ); ?>" autocomplete="off">
					<button type="submit"><?php esc_html_e( 'Apply', 'kevlo-cart' ); ?></button>
				</form>
			<?php endif; ?>
			<?php if ( $kevlo_message ) : ?>
				<p class="kevlo-sc-message is-<?php echo esc_attr( $kevlo_message['type'] ); ?>" role="status"><?php echo esc_html( $kevlo_message['text'] ); ?></p>
			<?php endif; ?>
			<?php
			/**
			 * Under the discount code, before the totals: other ways to pay
			 * (Kevlo Rewards puts its gift card box here).
			 *
			 * @param array   $settings Kevlo Cart settings.
			 * @param WC_Cart $cart     Cart.
			 */
			do_action( 'kevlo_side_cart_foot', $settings, $cart );
			?>

			<?php foreach ( $cart->get_coupons() as $kevlo_code => $kevlo_coupon ) : ?>
				<p class="kevlo-sc-line kevlo-sc-line--discount">
					<span><?php echo esc_html( sprintf( /* translators: %s: coupon code. */ __( 'Discount (%s)', 'kevlo-cart' ), strtoupper( $kevlo_code ) ) ); ?></span>
					<span>&minus;<?php echo wp_kses_post( wc_price( $cart->get_coupon_discount_amount( $kevlo_code, $cart->display_cart_ex_tax ) ) ); ?></span>
				</p>
			<?php endforeach; ?>

			<p class="kevlo-sc-line kevlo-sc-line--subtotal">
				<span><?php esc_html_e( 'Subtotal', 'kevlo-cart' ); ?></span>
				<span><?php wc_cart_totals_subtotal_html(); ?></span>
			</p>
			<?php $kevlo_off = KEVLO_Side_Cart_Front::discount_line(); ?>
			<?php if ( $kevlo_off ) : ?>
				<p class="kevlo-sc-line kevlo-sc-line--discount">
					<span><?php echo esc_html( html_entity_decode( $kevlo_off['label'], ENT_QUOTES, 'UTF-8' ) ); ?></span>
					<span>&minus;<?php echo wp_kses_post( wc_price( $kevlo_off['amount'] ) ); ?></span>
				</p>
			<?php endif; ?>
			<?php $kevlo_shipping = $settings['shipping_estimate'] ? KEVLO_Side_Cart_Extras::shipping() : null; ?>
			<?php if ( $kevlo_shipping ) : ?>
				<div class="kevlo-sc-line kevlo-sc-line--shipping">
					<span>
						<?php esc_html_e( 'Shipping', 'kevlo-cart' ); ?>
						<?php if ( '' !== $kevlo_shipping['where'] ) : ?>
							<small><?php echo esc_html( sprintf( /* translators: %s: postcode, state, country. */ __( 'to %s', 'kevlo-cart' ), $kevlo_shipping['where'] ) ); ?></small>
						<?php endif; ?>
						<button type="button" class="kevlo-sc-ship-toggle" aria-expanded="false"><?php echo $kevlo_shipping['show_cost'] ? esc_html__( 'Change', 'kevlo-cart' ) : esc_html__( 'Enter your ZIP code', 'kevlo-cart' ); ?></button>
					</span>
					<span><?php echo $kevlo_shipping['show_cost'] ? wp_kses_post( $kevlo_shipping['cost'] ) : esc_html__( 'At checkout', 'kevlo-cart' ); ?></span>
				</div>
				<form class="kevlo-sc-ship-form" hidden>
					<?php $kevlo_countries = KEVLO_Side_Cart_Extras::countries(); ?>
					<?php $kevlo_country = WC()->customer ? WC()->customer->get_shipping_country() : ''; ?>
					<?php if ( count( $kevlo_countries ) > 1 ) : ?>
						<label class="screen-reader-text" for="kevlo-sc-ship-country"><?php esc_html_e( 'Country', 'kevlo-cart' ); ?></label>
						<select id="kevlo-sc-ship-country" name="country">
							<?php foreach ( $kevlo_countries as $kevlo_code => $kevlo_name ) : ?>
								<option value="<?php echo esc_attr( $kevlo_code ); ?>" <?php selected( $kevlo_country ? $kevlo_country : WC()->countries->get_base_country(), $kevlo_code ); ?>><?php echo esc_html( $kevlo_name ); ?></option>
							<?php endforeach; ?>
						</select>
					<?php else : ?>
						<input type="hidden" name="country" value="<?php echo esc_attr( (string) key( $kevlo_countries ) ); ?>">
					<?php endif; ?>
					<label class="screen-reader-text" for="kevlo-sc-ship-postcode"><?php esc_html_e( 'ZIP / postcode', 'kevlo-cart' ); ?></label>
					<input type="text" id="kevlo-sc-ship-postcode" name="postcode" value="<?php echo esc_attr( WC()->customer ? WC()->customer->get_shipping_postcode() : '' ); ?>" placeholder="<?php esc_attr_e( 'ZIP / postcode', 'kevlo-cart' ); ?>" autocomplete="postal-code">
					<button type="submit"><?php esc_html_e( 'Update', 'kevlo-cart' ); ?></button>
				</form>
			<?php endif; ?>
			<?php if ( '' !== $settings['note'] ) : ?>
				<p class="kevlo-sc-note"><?php echo esc_html( $settings['note'] ); ?></p>
			<?php endif; ?>

			<a class="kevlo-sc-cta" href="<?php echo esc_url( wc_get_checkout_url() ); ?>"><?php echo esc_html( $settings['checkout_text'] ); ?></a>
			<?php
			// Express pay buttons from payment plugins that offer them in mini-carts
			// (PayPal Payments, for one), only when there are some.
			ob_start();
			do_action( 'woocommerce_widget_shopping_cart_after_buttons' );
			$kevlo_express = trim( (string) ob_get_clean() );
			if ( '' !== $kevlo_express ) {
				echo '<div class="kevlo-sc-express">' . wp_kses( $kevlo_express, KEVLO_Side_Cart_Front::allowed_html() ) . '</div>';
			}
			?>
			<?php if ( 'continue' === $settings['secondary_link'] ) : ?>
				<button type="button" class="kevlo-sc-view" data-kevlo-sc-close><?php echo esc_html( $settings['continue_text'] ); ?></button>
			<?php elseif ( 'cart' === $settings['secondary_link'] ) : ?>
				<a class="kevlo-sc-view" href="<?php echo esc_url( wc_get_cart_url() ); ?>"><?php esc_html_e( 'View cart', 'kevlo-cart' ); ?></a>
			<?php endif; ?>
		</footer>
	<?php endif; ?>
</div>
