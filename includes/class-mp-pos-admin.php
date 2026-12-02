<?php
/**
 * WooCommerce → Moto Parlour POS: receipt settings, manager PIN, cashier accounts.
 */

defined( 'ABSPATH' ) || exit;

class MP_POS_Admin {

	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ), 60 );
		add_action( 'admin_post_mp_pos_save', array( __CLASS__, 'save' ) );
		add_action( 'admin_post_mp_pos_cashier', array( __CLASS__, 'cashier' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( MP_POS_FILE ), array( __CLASS__, 'links' ) );
	}

	public static function links( $links ) {
		array_unshift( $links, '<a href="' . esc_url( home_url( '/pos/' ) ) . '">Open POS</a>', '<a href="' . esc_url( admin_url( 'admin.php?page=mp-pos' ) ) . '">Settings</a>' );
		return $links;
	}

	public static function menu() {
		add_submenu_page( 'woocommerce', 'Moto Parlour POS', 'POS (Shop)', 'manage_woocommerce', 'mp-pos', array( __CLASS__, 'page' ) );
	}

	public static function page() {
		$s        = MP_POS::settings();
		$cashiers = get_users( array( 'role' => 'mp_pos_cashier' ) );
		$msg      = isset( $_GET['msg'] ) ? sanitize_text_field( wp_unslash( $_GET['msg'] ) ) : '';
		?>
		<div class="wrap">
			<h1>Moto Parlour POS <a class="page-title-action" href="<?php echo esc_url( home_url( '/pos/' ) ); ?>" target="_blank">Open POS →</a></h1>
			<?php if ( $msg ) : ?><div class="notice notice-success is-dismissible"><p><?php echo esc_html( $msg ); ?></p></div><?php endif; ?>
			<p>Shop sales and online orders use the same WooCommerce stock. POS address: <code><?php echo esc_html( home_url( '/pos/' ) ); ?></code></p>

			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="mp_pos_save">
				<?php wp_nonce_field( 'mp_pos_save' ); ?>
				<h2>Receipt</h2>
				<table class="form-table">
					<tr><th>Shop name</th><td><input class="regular-text" name="shop_name" value="<?php echo esc_attr( $s['shop_name'] ); ?>"></td></tr>
					<tr><th>Address</th><td><input class="large-text" name="address" value="<?php echo esc_attr( $s['address'] ); ?>"></td></tr>
					<tr><th>Phone</th><td><input class="regular-text" name="phone" value="<?php echo esc_attr( $s['phone'] ); ?>"></td></tr>
					<tr><th>Receipt footer</th><td><input class="large-text" name="footer" value="<?php echo esc_attr( $s['footer'] ); ?>"></td></tr>
					<tr><th>Printer paper</th><td>
						<label><input type="radio" name="paper" value="80" <?php checked( $s['paper'], '80' ); ?>> 80mm</label> &nbsp;
						<label><input type="radio" name="paper" value="58" <?php checked( $s['paper'], '58' ); ?>> 58mm</label> &nbsp;
						<label><input type="radio" name="paper" value="a4" <?php checked( $s['paper'], 'a4' ); ?>> A4 / normal printer</label>
					</td></tr>
					<tr><th>Print after each sale</th><td><label><input type="checkbox" name="auto_print" value="1" <?php checked( $s['auto_print'] ); ?>> Yes</label></td></tr>
				</table>
				<h2>Controls</h2>
				<table class="form-table">
					<tr><th>Max cashier discount (%)</th><td><input type="number" min="0" max="100" step="0.5" name="discount_limit" value="<?php echo esc_attr( $s['discount_limit'] ); ?>"> <p class="description">Bigger discounts, returns and stock changes need the manager PIN when a cashier is logged in.</p></td></tr>
					<tr><th>Manager PIN</th><td><input type="password" inputmode="numeric" autocomplete="new-password" name="pin" placeholder="<?php echo $s['pin_hash'] ? 'PIN is set. Type a new one to change it' : '4 to 8 digits'; ?>"> <?php if ( $s['pin_hash'] ) : ?><label><input type="checkbox" name="pin_clear" value="1"> Remove PIN</label><?php endif; ?></td></tr>
				</table>
				<?php submit_button( 'Save' ); ?>
			</form>

			<h2>Cashiers</h2>
			<p>Cashiers can only use the POS. They cannot open the website admin.</p>
			<?php if ( $cashiers ) : ?>
				<table class="widefat striped" style="max-width:640px"><thead><tr><th>Name</th><th>Username</th><th></th></tr></thead><tbody>
				<?php foreach ( $cashiers as $c ) : ?>
					<tr><td><?php echo esc_html( $c->display_name ); ?></td><td><?php echo esc_html( $c->user_login ); ?></td>
					<td><a href="<?php echo esc_url( get_edit_user_link( $c->ID ) ); ?>">Password / edit</a></td></tr>
				<?php endforeach; ?>
				</tbody></table>
			<?php endif; ?>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" style="margin-top:12px">
				<input type="hidden" name="action" value="mp_pos_cashier">
				<?php wp_nonce_field( 'mp_pos_cashier' ); ?>
				<input name="name" placeholder="Name" required>
				<input name="login" placeholder="Username" required pattern="[A-Za-z0-9._-]{3,}">
				<input name="pass" type="password" placeholder="Password (8+ characters)" required minlength="8" autocomplete="new-password">
				<?php submit_button( 'Add cashier', 'secondary', 'submit', false ); ?>
			</form>
		</div>
		<?php
	}

	public static function save() {
		if ( ! current_user_can( 'manage_woocommerce' ) || ! check_admin_referer( 'mp_pos_save' ) ) {
			wp_die( 'Not allowed' );
		}
		$s = MP_POS::settings();
		foreach ( array( 'shop_name', 'address', 'phone', 'footer' ) as $k ) {
			$s[ $k ] = sanitize_text_field( wp_unslash( $_POST[ $k ] ?? '' ) );
		}
		$s['paper']          = in_array( $_POST['paper'] ?? '', array( '58', '80', 'a4' ), true ) ? $_POST['paper'] : '80';
		$s['auto_print']     = empty( $_POST['auto_print'] ) ? 0 : 1;
		$s['discount_limit'] = min( 100, max( 0, (float) ( $_POST['discount_limit'] ?? 10 ) ) );
		$msg                 = 'Saved.';
		$pin                 = preg_replace( '/\D/', '', (string) ( $_POST['pin'] ?? '' ) );
		if ( ! empty( $_POST['pin_clear'] ) ) {
			$s['pin_hash'] = '';
		} elseif ( '' !== $pin ) {
			if ( strlen( $pin ) < 4 || strlen( $pin ) > 8 ) {
				$msg = 'The PIN must be 4 to 8 digits. The PIN was not changed.';
			} else {
				$s['pin_hash'] = wp_hash_password( $pin );
				$msg           = 'Saved. The new PIN is active.';
			}
		}
		update_option( 'mp_pos_settings', $s, false );
		wp_safe_redirect( admin_url( 'admin.php?page=mp-pos&msg=' . rawurlencode( $msg ) ) );
		exit;
	}

	public static function cashier() {
		if ( ! current_user_can( 'create_users' ) || ! check_admin_referer( 'mp_pos_cashier' ) ) {
			wp_die( 'Not allowed' );
		}
		$login = sanitize_user( wp_unslash( $_POST['login'] ?? '' ), true );
		$id    = wp_insert_user(
			array(
				'user_login'   => $login,
				'user_pass'    => (string) wp_unslash( $_POST['pass'] ?? '' ),
				'display_name' => sanitize_text_field( wp_unslash( $_POST['name'] ?? '' ) ),
				'first_name'   => sanitize_text_field( wp_unslash( $_POST['name'] ?? '' ) ),
				'user_email'   => $login . '@cashier.invalid',
				'role'         => 'mp_pos_cashier',
			)
		);
		$msg = is_wp_error( $id ) ? 'Could not add the cashier: ' . $id->get_error_message() : 'Cashier added. Login page: ' . wp_login_url();
		wp_safe_redirect( admin_url( 'admin.php?page=mp-pos&msg=' . rawurlencode( $msg ) ) );
		exit;
	}
}
