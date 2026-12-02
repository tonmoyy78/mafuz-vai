<?php
/**
 * Core: roles, settings, the /pos/ screen, and WooCommerce integration.
 */

defined( 'ABSPATH' ) || exit;

class MP_POS {

	const VIA = 'mp-pos';

	public static function init() {
		if ( ! class_exists( 'WooCommerce' ) ) {
			return;
		}
		add_action( 'init', array( __CLASS__, 'rewrite' ) );
		add_filter( 'query_vars', fn( $v ) => array_merge( $v, array( 'mp_pos' ) ) );
		add_action( 'template_redirect', array( __CLASS__, 'serve' ), 0 );
		add_action( 'rest_api_init', array( 'MP_POS_REST', 'routes' ) );

		// Shop sales must not send "new order" / "order complete" emails.
		foreach ( array( 'new_order', 'customer_completed_order', 'customer_processing_order', 'customer_refunded_order', 'customer_invoice' ) as $email ) {
			add_filter( "woocommerce_email_enabled_{$email}", array( __CLASS__, 'mute_pos_emails' ), 20, 2 );
		}

		// Cashiers land on the POS after login and never see wp-admin.
		add_filter( 'login_redirect', array( __CLASS__, 'login_redirect' ), 20, 3 );
		add_action( 'admin_init', array( __CLASS__, 'keep_cashiers_out' ) );
		add_filter( 'show_admin_bar', fn( $show ) => self::is_cashier_only() ? false : $show );
		add_action( 'admin_bar_menu', array( __CLASS__, 'admin_bar' ), 80 );

		// Stock history: online orders, cancellations and refunds also go into the POS stock log.
		add_action( 'woocommerce_reduce_order_item_stock', array( __CLASS__, 'log_reduce' ), 10, 3 );
		add_action( 'woocommerce_restore_order_item_stock', array( __CLASS__, 'log_restore' ), 10, 4 );
		add_action( 'woocommerce_restock_refunded_item', array( __CLASS__, 'log_refund' ), 10, 5 );

		if ( is_admin() ) {
			MP_POS_Admin::init();
		}
		if ( get_option( 'mp_pos_db' ) !== MP_POS_VER ) {
			self::install();
		}
	}

	/* ------------------------------------------------------------------ setup */

	public static function activate() {
		self::install();
		self::rewrite();
		flush_rewrite_rules();
	}

	public static function install() {
		add_role( 'mp_pos_cashier', 'POS Cashier', array( 'read' => true, 'mp_pos_sell' => true ) );
		foreach ( array( 'administrator', 'shop_manager' ) as $r ) {
			$role = get_role( $r );
			if ( $role ) {
				$role->add_cap( 'mp_pos_sell' );
				$role->add_cap( 'mp_pos_manage' );
			}
		}
		global $wpdb;
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		dbDelta(
			"CREATE TABLE {$wpdb->prefix}mp_pos_stock_log (
				id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
				product_id bigint(20) unsigned NOT NULL,
				delta decimal(12,2) NULL,
				stock_after decimal(12,2) NULL,
				kind varchar(20) NOT NULL DEFAULT '',
				note varchar(255) NOT NULL DEFAULT '',
				user_id bigint(20) unsigned NOT NULL DEFAULT 0,
				created_at datetime NOT NULL,
				PRIMARY KEY  (id),
				KEY product_id (product_id),
				KEY created_at (created_at)
			) {$wpdb->get_charset_collate()};"
		);
		if ( false === get_option( 'mp_pos_settings' ) ) {
			add_option( 'mp_pos_settings', self::defaults(), '', false );
		}
		update_option( 'mp_pos_db', MP_POS_VER, false );
	}

	public static function rewrite() {
		add_rewrite_rule( '^pos/?$', 'index.php?mp_pos=1', 'top' );
	}

	public static function defaults() {
		return array(
			'shop_name'      => 'Moto Parlour',
			'address'        => 'In Front of Adarsh Girls School, Edward College Road, Pabna',
			'phone'          => '01722871416',
			'footer'         => 'Thank you for shopping with us!',
			'paper'          => '80',
			'auto_print'     => 1,
			'discount_limit' => 10,
			'pin_hash'       => '',
		);
	}

	public static function settings() {
		return wp_parse_args( (array) get_option( 'mp_pos_settings', array() ), self::defaults() );
	}

	/* ---------------------------------------------------------------- screen */

	public static function serve() {
		if ( ! get_query_var( 'mp_pos' ) ) {
			return;
		}
		nocache_headers();
		header( 'X-Robots-Tag: noindex, nofollow' );
		do_action( 'litespeed_control_set_nocache', 'mp-pos screen' );

		if ( ! is_user_logged_in() ) {
			wp_safe_redirect( wp_login_url( home_url( '/pos/' ) ) );
			exit;
		}
		if ( ! current_user_can( 'mp_pos_sell' ) ) {
			wp_die( 'This account is not allowed to use the POS.', 'POS', array( 'response' => 403 ) );
		}
		if ( isset( $_GET['nonce'] ) ) {
			wp_send_json( array( 'nonce' => wp_create_nonce( 'wp_rest' ) ) );
		}
		include MP_POS_DIR . 'app/screen.php';
		exit;
	}

	public static function config() {
		$s    = self::settings();
		$user = wp_get_current_user();
		return array(
			'rest'     => esc_url_raw( rest_url( 'mp-pos/v1/' ) ),
			'nonce'    => wp_create_nonce( 'wp_rest' ),
			'nonceUrl' => home_url( '/pos/?nonce=1' ),
			'logout'   => wp_logout_url( home_url( '/pos/' ) ),
			'admin'    => current_user_can( 'manage_woocommerce' ) ? admin_url( 'admin.php?page=mp-pos' ) : '',
			'user'     => array(
				'id'      => $user->ID,
				'name'    => $user->display_name,
				'manager' => current_user_can( 'mp_pos_manage' ),
			),
			'shop'     => array(
				'name'          => $s['shop_name'],
				'address'       => $s['address'],
				'phone'         => $s['phone'],
				'footer'        => $s['footer'],
				'paper'         => $s['paper'],
				'autoPrint'     => (bool) $s['auto_print'],
				'discountLimit' => (float) $s['discount_limit'],
				'hasPin'        => '' !== $s['pin_hash'],
				'logo'          => self::logo_url(),
			),
		);
	}

	private static function logo_url() {
		$id = (int) get_theme_mod( 'custom_logo' );
		if ( ! $id ) {
			$id = (int) get_option( 'site_icon' );
		}
		return $id ? (string) wp_get_attachment_image_url( $id, 'medium' ) : '';
	}

	/* ----------------------------------------------------------- integration */

	public static function is_pos_order( $order ) {
		return $order instanceof WC_Order && self::VIA === $order->get_created_via();
	}

	public static function mute_pos_emails( $enabled, $order ) {
		return self::is_pos_order( $order ) ? false : $enabled;
	}

	public static function is_cashier_only( $user = null ) {
		$user = $user ?: wp_get_current_user();
		return $user instanceof WP_User && $user->exists()
			&& user_can( $user, 'mp_pos_sell' ) && ! user_can( $user, 'edit_posts' ) && ! user_can( $user, 'manage_woocommerce' );
	}

	public static function login_redirect( $to, $requested, $user ) {
		return ( $user instanceof WP_User && self::is_cashier_only( $user ) ) ? home_url( '/pos/' ) : $to;
	}

	public static function keep_cashiers_out() {
		if ( self::is_cashier_only() && ! wp_doing_ajax() && 'profile.php' !== $GLOBALS['pagenow'] ) {
			wp_safe_redirect( home_url( '/pos/' ) );
			exit;
		}
	}

	public static function admin_bar( $bar ) {
		if ( current_user_can( 'mp_pos_sell' ) ) {
			$bar->add_node( array( 'id' => 'mp-pos', 'title' => '🧾 POS', 'href' => home_url( '/pos/' ) ) );
		}
	}

	public static function log_reduce( $item, $change, $order ) {
		if ( empty( $change['product'] ) ) {
			return;
		}
		$label = self::is_pos_order( $order ) ? 'Shop sale' : 'Online order';
		self::log_stock( $change['product']->get_id(), (float) $change['to'] - (float) $change['from'], (float) $change['to'], self::is_pos_order( $order ) ? 'pos-sale' : 'online', $label . ' #' . $order->get_order_number() );
	}

	public static function log_restore( $item, $new_stock, $old_stock, $order ) {
		$pid = $item->get_variation_id() ?: $item->get_product_id();
		self::log_stock( $pid, (float) $new_stock - (float) $old_stock, (float) $new_stock, 'restore', 'Order cancelled #' . $order->get_order_number() );
	}

	public static function log_refund( $product_id, $old_stock, $new_stock, $order, $product = null ) {
		self::log_stock( $product_id, (float) $new_stock - (float) $old_stock, (float) $new_stock, 'return', 'Return #' . $order->get_order_number() );
	}

	/* --------------------------------------------------------------- helpers */

	public static function check_pin( $pin ) {
		$s   = self::settings();
		$pin = trim( (string) $pin );
		if ( '' === $s['pin_hash'] || '' === $pin ) {
			return false;
		}
		$key   = 'mp_pos_pin_fail_' . get_current_user_id();
		$fails = (int) get_transient( $key );
		if ( $fails >= 5 ) {
			return false;
		}
		if ( wp_check_password( $pin, $s['pin_hash'] ) ) {
			delete_transient( $key );
			return true;
		}
		set_transient( $key, $fails + 1, 5 * MINUTE_IN_SECONDS );
		return false;
	}

	public static function log_stock( $product_id, $delta, $after, $kind, $note = '' ) {
		global $wpdb;
		$wpdb->insert(
			$wpdb->prefix . 'mp_pos_stock_log',
			array(
				'product_id'  => $product_id,
				'delta'       => $delta,
				'stock_after' => $after,
				'kind'        => $kind,
				'note'        => mb_substr( (string) $note, 0, 250 ),
				'user_id'     => get_current_user_id(),
				'created_at'  => current_time( 'mysql' ),
			)
		);
	}
}
