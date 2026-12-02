<?php
/**
 * Plugin Name: Moto Parlour POS
 * Description: In-store point of sale for Moto Parlour. Shop sales and online orders use the same WooCommerce stock, so every sale (in the shop or online) reduces one shared inventory.
 * Version: 1.0.0
 * Author: Moto Parlour
 * Requires Plugins: woocommerce
 * Requires PHP: 8.0
 * Text Domain: mp-pos
 */

defined( 'ABSPATH' ) || exit;

define( 'MP_POS_VER', '1.0.0' );
define( 'MP_POS_FILE', __FILE__ );
define( 'MP_POS_DIR', plugin_dir_path( __FILE__ ) );
define( 'MP_POS_URL', plugin_dir_url( __FILE__ ) );

require MP_POS_DIR . 'includes/class-mp-pos.php';
require MP_POS_DIR . 'includes/class-mp-pos-rest.php';
require MP_POS_DIR . 'includes/class-mp-pos-admin.php';

register_activation_hook( __FILE__, array( 'MP_POS', 'activate' ) );
register_deactivation_hook( __FILE__, 'flush_rewrite_rules' );

add_action( 'plugins_loaded', array( 'MP_POS', 'init' ) );
