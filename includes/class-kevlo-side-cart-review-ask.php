<?php
/**
 * Asks for a WordPress.org review once Kevlo has done something worth
 * reviewing on this store (once the store has taken 25 orders with it).
 *
 * Every free Kevlo plugin has its own copy of this class (this is
 * Kevlo Cart's; Kevlo Marketing's is KEVLO_Review_Ask). Only the constants, win() and is_own_screen()
 * differ; keep the rest in sync.
 *
 * The rules, which follow WordPress.org's plugin guidelines:
 * - Only administrators, only on this plugin's own screens, never site-wide.
 * - Only after a real result (win()), and no sooner than DAYS_FIRST days
 *   after the plugin was installed.
 * - Always dismissible. "Maybe later" asks again after SNOOZE_DAYS; "Leave a
 *   review" and "I already did" never ask again.
 * - Nothing is offered in return for a review, and everyone is asked the same
 *   way (no asking only happy users).
 * - One Kevlo plugin asks at a time (CURRENT, shared by every Kevlo plugin),
 *   and after any answer the others wait QUIET_DAYS (QUIET, also shared).
 *
 * @package KevloCart
 */

defined( 'ABSPATH' ) || exit;

/**
 * The review prompt.
 */
class KEVLO_Side_Cart_Review_Ask {

	const SLUG        = 'kevlo-cart';
	const OPTION      = 'kevlo_side_cart_review_ask';
	const CACHE       = 'kevlo_side_cart_review_ask_win';
	const CURRENT     = 'kevlo_review_ask_current';
	const QUIET       = 'kevlo_review_ask_quiet';
	const DAYS_FIRST  = 3;
	const SNOOZE_DAYS = 30;
	const QUIET_DAYS  = 21;

	/**
	 * Register hooks (admin only).
	 */
	public static function init() {
		add_action( 'admin_init', array( __CLASS__, 'remember_install' ) );
		add_action( 'admin_notices', array( __CLASS__, 'render' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'enqueue' ) );
		add_action( 'admin_post_' . self::OPTION, array( __CLASS__, 'answer' ) );
	}

	/**
	 * The result to mention, or '' when there isn't one worth asking about yet.
	 *
	 * @return string
	 */
	public static function win() {
		if ( ! function_exists( 'wc_get_orders' ) ) {
			return '';
		}
		$since = (int) self::state()['since'];
		if ( ! $since ) {
			return '';
		}
		$orders = count(
			wc_get_orders(
				array(
					'limit'        => 100,
					'return'       => 'ids',
					'status'       => wc_get_is_paid_statuses(),
					'date_created' => '>' . $since,
				)
			)
		);
		if ( $orders < 25 ) {
			return '';
		}
		$count = $orders >= 100 ? '100+' : number_format_i18n( $orders );

		/* translators: %s: number of orders, e.g. 40 or 100+. */
		return sprintf( __( 'Your store has taken %s orders since you added Kevlo Cart.', 'kevlo-cart' ), $count );
	}

	/**
	 * Whether this is one of this plugin's screens.
	 *
	 * @return bool
	 */
	public static function is_own_screen() {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only reads which screen this is.
		$page = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : '';
		return 0 === strpos( $page, 'kevlo-cart' ) && 0 !== strpos( $page, 'kevlo-cart-pro' );
	}

	/**
	 * The plugin's own state: when it was installed, whether it's done asking,
	 * and when it may ask again.
	 *
	 * @return array since, done, snooze.
	 */
	public static function state() {
		$state = get_option( self::OPTION, array() );
		return wp_parse_args( is_array( $state ) ? $state : array(), array( 'since' => 0, 'done' => false, 'snooze' => 0 ) );
	}

	/**
	 * Note when the plugin was first used (the clock for DAYS_FIRST).
	 */
	public static function remember_install() {
		$state = self::state();
		if ( ! $state['since'] ) {
			$state['since'] = time();
			update_option( self::OPTION, $state, false );
		}
	}

	/**
	 * The result to show, if it's time to ask on this screen; '' otherwise.
	 *
	 * @return string
	 */
	public static function due() {
		if ( ! current_user_can( 'manage_options' ) || ! self::is_own_screen() ) {
			return '';
		}

		$now   = time();
		$state = self::state();
		if ( $state['done'] || ! $state['since'] || $now - (int) $state['since'] < self::DAYS_FIRST * DAY_IN_SECONDS || $now < (int) $state['snooze'] ) {
			return '';
		}
		if ( $now < (int) get_option( self::QUIET, 0 ) ) {
			return '';
		}
		$current = get_option( self::CURRENT );
		if ( is_array( $current ) && ! empty( $current['slug'] ) && self::SLUG !== $current['slug'] && $now - (int) $current['at'] < self::SNOOZE_DAYS * DAY_IN_SECONDS ) {
			return '';
		}

		$win = get_transient( self::CACHE );
		if ( false === $win ) {
			$win = (string) self::win();
			set_transient( self::CACHE, $win, 6 * HOUR_IN_SECONDS );
		}
		return $win;
	}

	/**
	 * Where each answer goes.
	 *
	 * @param string $answer review | later | done.
	 * @return string
	 */
	public static function answer_url( $answer ) {
		return wp_nonce_url( admin_url( 'admin-post.php?action=' . self::OPTION . '&answer=' . $answer ), self::OPTION );
	}

	/**
	 * The prompt's look, and closing it once the review link is opened.
	 */
	public static function enqueue() {
		if ( '' === self::due() ) {
			return;
		}
		wp_register_style( 'kevlo-cart-review-ask', false, array(), KEVLO_CART_VERSION );
		wp_enqueue_style( 'kevlo-cart-review-ask' );
		wp_add_inline_style(
			'kevlo-cart-review-ask',
			implode(
				'',
				array(
					'.kevlo-review-ask { display: flex; gap: 18px; align-items: flex-start; margin: 20px 32px 4px !important; padding: 18px 22px !important; border: 1px solid #e3e9f2 !important; border-left: 4px solid #0052f5 !important; border-radius: 12px; background: #fff; box-shadow: 0 8px 24px -18px rgba(3, 28, 58, .5); }',
					'.kevlo-review-ask__stars { flex: none; padding-top: 2px; color: #f5a623; font-size: 20px; letter-spacing: 2px; }',
					'.kevlo-review-ask p { margin: 0 0 8px; padding: 0; font-size: 14px; line-height: 1.55; color: #3a4a63; }',
					'.kevlo-review-ask strong { color: #031c3a; font-size: 15px; }',
					'.kevlo-review-ask__actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin: 12px 0 6px !important; }',
					'.kevlo-review-ask__small { color: #6b7a90 !important; font-size: 13px !important; }',
				)
			)
		);
		wp_register_script( 'kevlo-cart-review-ask', false, array(), KEVLO_CART_VERSION, true );
		wp_enqueue_script( 'kevlo-cart-review-ask' );
		wp_add_inline_script(
			'kevlo-cart-review-ask',
			"document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-kevlo-review-ask-close]');if(a){a.closest('.kevlo-review-ask').remove();}});"
		);
	}

	/**
	 * The prompt.
	 */
	public static function render() {
		$win = self::due();
		if ( '' === $win ) {
			return;
		}

		// This plugin is the one asking for now.
		$current = get_option( self::CURRENT );
		if ( ! is_array( $current ) || self::SLUG !== ( $current['slug'] ?? '' ) ) {
			update_option( self::CURRENT, array( 'slug' => self::SLUG, 'at' => time() ), false );
		}

		?>
		<div class="notice kevlo-keep kevlo-review-ask">
			<div class="kevlo-review-ask__stars" aria-hidden="true">★★★★★</div>
			<div>
				<p><strong><?php echo esc_html( $win ); ?></strong></p>
				<p><?php esc_html_e( 'If Kevlo Cart has been useful, would you leave a quick review on WordPress.org? It takes a minute, and it’s the best way to help other store owners find Kevlo.', 'kevlo-cart' ); ?></p>
				<p class="kevlo-review-ask__actions">
					<a class="button button-primary" href="<?php echo esc_url( self::answer_url( 'review' ) ); ?>" target="_blank" rel="noopener" data-kevlo-review-ask-close><?php esc_html_e( 'Leave a review', 'kevlo-cart' ); ?></a>
					<a class="button" href="<?php echo esc_url( self::answer_url( 'later' ) ); ?>"><?php esc_html_e( 'Maybe later', 'kevlo-cart' ); ?></a>
					<a href="<?php echo esc_url( self::answer_url( 'done' ) ); ?>"><?php esc_html_e( 'I already did', 'kevlo-cart' ); ?></a>
				</p>
				<p class="kevlo-review-ask__small">
					<?php
					printf(
						/* translators: %s: link to the support forum. */
						esc_html__( 'Something not working the way you’d like? %s and we’ll help.', 'kevlo-cart' ),
						'<a href="' . esc_url( 'https://wordpress.org/support/plugin/' . self::SLUG . '/' ) . '" target="_blank" rel="noopener">' . esc_html__( 'Tell us', 'kevlo-cart' ) . '</a>'
					);
					?>
				</p>
			</div>
		</div>
		<?php
	}

	/**
	 * Record an answer, then go back (or on to the review form).
	 */
	public static function answer() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Sorry, you are not allowed to do that.', 'kevlo-cart' ), 403 );
		}
		check_admin_referer( self::OPTION );

		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- checked above.
		$answer = isset( $_GET['answer'] ) ? sanitize_key( wp_unslash( $_GET['answer'] ) ) : '';
		self::record( $answer );

		if ( 'review' === $answer ) {
			// phpcs:ignore WordPress.Security.SafeRedirect.wp_redirect_wp_redirect -- WordPress.org's review form, a fixed address.
			wp_redirect( 'https://wordpress.org/support/plugin/' . self::SLUG . '/reviews/#new-post' );
			exit;
		}
		wp_safe_redirect( wp_get_referer() ? wp_get_referer() : admin_url() );
		exit;
	}

	/**
	 * Save an answer.
	 *
	 * @param string $answer review | later | done.
	 */
	public static function record( $answer ) {
		$state = self::state();
		if ( 'later' === $answer ) {
			$state['snooze'] = time() + self::SNOOZE_DAYS * DAY_IN_SECONDS;
		} elseif ( in_array( $answer, array( 'review', 'done' ), true ) ) {
			$state['done'] = true;
		} else {
			return;
		}
		update_option( self::OPTION, $state, false );

		// Let the other Kevlo plugins have a turn, after a quiet spell.
		update_option( self::QUIET, time() + self::QUIET_DAYS * DAY_IN_SECONDS, false );
		$current = get_option( self::CURRENT );
		if ( is_array( $current ) && self::SLUG === ( $current['slug'] ?? '' ) ) {
			delete_option( self::CURRENT );
		}
	}
}
