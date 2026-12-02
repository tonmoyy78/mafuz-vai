<?php
/**
 * REST API used by the POS screen (namespace mp-pos/v1).
 */

defined( 'ABSPATH' ) || exit;

class MP_POS_REST {

	const NS = 'mp-pos/v1';

	public static function routes() {
		$sell = fn() => current_user_can( 'mp_pos_sell' );
		$r    = fn( $path, $methods, $cb ) => register_rest_route(
			self::NS,
			$path,
			array( 'methods' => $methods, 'callback' => array( __CLASS__, $cb ), 'permission_callback' => $sell )
		);
		$r( '/catalog', 'GET', 'catalog' );
		$r( '/stock', 'GET', 'stock_map' );
		$r( '/stock', 'POST', 'stock_update' );
		$r( '/stock-log', 'GET', 'stock_log' );
		$r( '/sale', 'POST', 'sale' );
		$r( '/sales', 'GET', 'sales' );
		$r( '/sales/(?P<id>\d+)', 'GET', 'sale_detail' );
		$r( '/sales/(?P<id>\d+)/return', 'POST', 'sale_return' );
		$r( '/pin', 'POST', 'pin' );
		$r( '/customer', 'GET', 'customer' );
	}

	/* --------------------------------------------------------------- helpers */

	private static function no_cache() {
		do_action( 'litespeed_control_set_nocache', 'mp-pos api' );
	}

	/** Manager rights: the capability, or the manager PIN sent in X-MP-PIN. */
	private static function is_manager( WP_REST_Request $req ) {
		return current_user_can( 'mp_pos_manage' ) || MP_POS::check_pin( $req->get_header( 'x_mp_pin' ) );
	}

	private static function needs_pin( $msg = 'Manager PIN required.' ) {
		return new WP_Error( 'needs_pin', $msg, array( 'status' => 403 ) );
	}

	private static function num( $v ) {
		return '' === $v || null === $v ? null : round( (float) $v, 2 );
	}

	private static function item( WC_Product $p, ?WC_Product $parent = null ) {
		$img   = $p->get_image_id() ?: ( $parent ? $parent->get_image_id() : 0 );
		$cost  = get_post_meta( $p->get_id(), '_mp_pos_cost', true );
		$price = $p->get_price();
		return array(
			'id'  => $p->get_id(),
			'pid' => $parent ? $parent->get_id() : 0,
			'n'   => html_entity_decode( wp_strip_all_tags( $p->get_name() ), ENT_QUOTES, 'UTF-8' ),
			's'   => (string) $p->get_sku(),
			'p'   => self::num( $price ),
			'r'   => self::num( $p->get_regular_price() ),
			'st'  => $p->managing_stock() ? (float) $p->get_stock_quantity() : null,
			'bo'  => $p->backorders_allowed(),
			'out' => 'outofstock' === $p->get_stock_status(),
			'c'   => array_map( 'intval', $parent ? $parent->get_category_ids() : $p->get_category_ids() ),
			'img' => $img ? (string) wp_get_attachment_image_url( $img, 'thumbnail' ) : '',
			'cost' => '' === $cost ? null : (float) $cost,
			'pub' => 'publish' === ( $parent ?: $p )->get_status(),
		);
	}

	/* --------------------------------------------------------------- catalog */

	public static function catalog() {
		self::no_cache();
		$items    = array();
		$products = wc_get_products( array( 'limit' => -1, 'status' => array( 'publish', 'private' ), 'orderby' => 'title', 'order' => 'ASC' ) );
		foreach ( $products as $p ) {
			if ( $p->is_type( 'variable' ) ) {
				foreach ( $p->get_children() as $vid ) {
					$v = wc_get_product( $vid );
					if ( $v && 'publish' === $v->get_status() ) {
						$items[] = self::item( $v, $p );
					}
				}
			} elseif ( ! $p->is_type( array( 'grouped', 'external' ) ) ) {
				$items[] = self::item( $p );
			}
		}
		$cats = array();
		foreach ( get_terms( array( 'taxonomy' => 'product_cat', 'hide_empty' => false ) ) as $t ) {
			$cats[] = array(
				'id'    => $t->term_id,
				'n'     => html_entity_decode( $t->name, ENT_QUOTES, 'UTF-8' ),
				'p'     => $t->parent,
				'o'     => (int) get_term_meta( $t->term_id, 'order', true ),
				'count' => $t->count,
			);
		}
		return array( 'items' => $items, 'cats' => $cats, 'time' => time() );
	}

	/** Light stock refresh so online orders show up on the POS within seconds. */
	public static function stock_map() {
		self::no_cache();
		global $wpdb;
		$rows = $wpdb->get_results(
			"SELECT l.product_id, l.stock_quantity, l.stock_status FROM {$wpdb->wc_product_meta_lookup} l
			 JOIN {$wpdb->posts} p ON p.ID = l.product_id WHERE p.post_status IN ('publish','private')"
		);
		$map = array();
		foreach ( $rows as $r ) {
			$map[ $r->product_id ] = array( null === $r->stock_quantity ? null : (float) $r->stock_quantity, 'outofstock' === $r->stock_status );
		}
		return array( 'stock' => $map, 'time' => time() );
	}

	/* ------------------------------------------------------------------ sale */

	public static function sale( WP_REST_Request $req ) {
		self::no_cache();
		$uuid = sanitize_text_field( (string) $req['uuid'] );
		if ( $uuid ) {
			$dup = wc_get_orders( array( 'limit' => 1, 'return' => 'ids', 'meta_query' => array( array( 'key' => '_mp_pos_uuid', 'value' => $uuid ) ) ) );
			if ( $dup ) {
				return array( 'duplicate' => true ) + self::receipt( wc_get_order( $dup[0] ) );
			}
		}

		// Validate lines.
		$lines = array();
		foreach ( (array) $req['items'] as $row ) {
			$id    = absint( $row['id'] ?? 0 );
			$qty   = (float) ( $row['qty'] ?? 0 );
			$price = round( (float) ( $row['price'] ?? -1 ), 2 );
			$p     = $id ? wc_get_product( $id ) : null;
			if ( ! $p || $qty <= 0 || $price < 0 ) {
				return new WP_Error( 'bad_item', 'Invalid product line (ID ' . $id . ').', array( 'status' => 400 ) );
			}
			$list    = '' === $p->get_price() ? $price : max( (float) $p->get_price(), $price );
			$lines[] = compact( 'p', 'qty', 'price', 'list' );
		}
		if ( ! $lines ) {
			return new WP_Error( 'empty', 'The cart is empty.', array( 'status' => 400 ) );
		}

		$items_total = array_sum( array_map( fn( $l ) => $l['price'] * $l['qty'], $lines ) );
		$gross       = array_sum( array_map( fn( $l ) => $l['list'] * $l['qty'], $lines ) );
		$discount    = min( max( 0, round( (float) $req['discount'], 2 ) ), $items_total );
		$total       = round( $items_total - $discount, 2 );
		$manager     = null;

		// Discount above the cashier limit needs a manager.
		$limit = (float) MP_POS::settings()['discount_limit'];
		if ( $gross > 0 && ( $gross - $total ) / $gross * 100 > $limit + 0.01 ) {
			$manager = self::is_manager( $req );
			if ( ! $manager ) {
				return self::needs_pin( sprintf( 'Discounts above %s%% need the manager PIN.', $limit ) );
			}
		}

		// Stock check (only for products whose stock is tracked).
		$need = array();
		foreach ( $lines as $l ) {
			$need[ $l['p']->get_id() ] = ( $need[ $l['p']->get_id() ] ?? 0 ) + $l['qty'];
		}
		$short = array();
		foreach ( $lines as $l ) {
			$p = $l['p'];
			if ( $p->managing_stock() && ! $p->backorders_allowed() && $need[ $p->get_id() ] > (float) $p->get_stock_quantity() ) {
				$short[ $p->get_id() ] = array( 'id' => $p->get_id(), 'n' => $p->get_name(), 'have' => (float) $p->get_stock_quantity(), 'want' => $need[ $p->get_id() ] );
			}
		}
		if ( $short && ! ( $req['force'] && ( $manager ?? self::is_manager( $req ) ) ) ) {
			return new WP_Error( 'out_of_stock', 'Not enough stock for some products.', array( 'status' => 409, 'items' => array_values( $short ) ) );
		}

		// Build the WooCommerce order. The order discount is spread over the lines
		// so WooCommerce reports (line subtotal - line total) as the discount.
		$order = wc_create_order( array( 'customer_id' => 0, 'created_via' => MP_POS::VIA ) );
		if ( is_wp_error( $order ) ) {
			return $order;
		}
		$left = $discount;
		foreach ( $lines as $i => $l ) {
			$line  = $l['price'] * $l['qty'];
			$share = ( $i === count( $lines ) - 1 ) ? $left : ( $items_total > 0 ? round( $discount * $line / $items_total, 2 ) : 0 );
			$share = min( $share, $line );
			$left -= $share;
			$item_id = $order->add_product( $l['p'], $l['qty'], array( 'subtotal' => $l['list'] * $l['qty'], 'total' => $line - $share ) );
			$cost    = get_post_meta( $l['p']->get_id(), '_mp_pos_cost', true );
			if ( $item_id && '' !== $cost ) {
				wc_add_order_item_meta( $item_id, '_mp_cost', (float) $cost );
			}
		}

		$name  = sanitize_text_field( (string) ( $req['customer']['name'] ?? '' ) );
		$phone = preg_replace( '/[^0-9+]/', '', (string) ( $req['customer']['phone'] ?? '' ) );
		$order->set_billing_first_name( $name ?: 'Walk-in Customer' );
		$order->set_billing_phone( $phone );
		$order->set_billing_city( 'Pabna' );
		$order->set_billing_country( 'BD' );

		$methods = array( 'cash' => 'Cash', 'bkash' => 'bKash', 'nagad' => 'Nagad', 'card' => 'Card', 'due' => 'Due' );
		$method  = isset( $methods[ $req['method'] ] ) ? $req['method'] : 'cash';
		$order->set_payment_method( 'mp_pos_' . $method );
		$order->set_payment_method_title( $methods[ $method ] );
		$tendered = max( 0, round( (float) $req['tendered'], 2 ) );
		$order->update_meta_data( '_mp_pos_uuid', $uuid ?: wp_generate_uuid4() );
		$order->update_meta_data( '_mp_pos_cashier', get_current_user_id() );
		$order->update_meta_data( '_mp_pos_method', $method );
		$order->update_meta_data( '_mp_pos_tendered', $tendered );
		$order->update_meta_data( '_mp_pos_change', 'cash' === $method ? max( 0, round( $tendered - $total, 2 ) ) : 0 );
		$order->update_meta_data( '_mp_pos_ref', sanitize_text_field( (string) $req['ref'] ) );
		if ( $req['offline_at'] ) {
			$order->update_meta_data( '_mp_pos_offline_at', absint( $req['offline_at'] ) );
		}
		if ( $req['note'] ) {
			$order->set_customer_note( sanitize_textarea_field( (string) $req['note'] ) );
		}
		$order->calculate_totals( false );
		if ( 'due' !== $method ) {
			$order->set_date_paid( time() );
		}
		$order->save();

		$who = wp_get_current_user()->display_name;
		$order->update_status( 'due' === $method ? 'on-hold' : 'completed', sprintf( 'Shop sale (POS) by %s, paid by %s', $who, $methods[ $method ] ) );
		wc_reduce_stock_levels( $order->get_id() ); // no-op if the status change already did it
		if ( $short ) {
			$order->add_order_note( 'Sold more than the recorded stock, approved by a manager.' );
		}

		return self::receipt( wc_get_order( $order->get_id() ) );
	}

	/** Everything the screen needs to show and print a receipt. */
	private static function receipt( WC_Order $o ) {
		$items = array();
		$ids   = array();
		foreach ( $o->get_items() as $item_id => $it ) {
			$qty      = (float) $it->get_quantity();
			$refunded = abs( (float) $o->get_qty_refunded_for_item( $item_id ) );
			$pid      = $it->get_variation_id() ?: $it->get_product_id();
			$ids[]    = $pid;
			$product  = $it->get_product();
			$items[]  = array(
				'item_id'  => $item_id,
				'id'       => $pid,
				'n'        => $it->get_name(),
				's'        => $product ? $product->get_sku() : '',
				'qty'      => $qty,
				'list'     => $qty ? round( (float) $it->get_subtotal() / $qty, 2 ) : 0,
				'unit'     => $qty ? round( (float) $it->get_total() / $qty, 2 ) : 0,
				'total'    => round( (float) $it->get_total(), 2 ),
				'refunded' => $refunded,
			);
		}
		$stock = array();
		foreach ( array_unique( $ids ) as $pid ) {
			$p = wc_get_product( $pid );
			if ( $p ) {
				$stock[ $pid ] = array( $p->managing_stock() ? (float) $p->get_stock_quantity() : null, 'outofstock' === $p->get_stock_status() );
			}
		}
		$cashier = get_userdata( (int) $o->get_meta( '_mp_pos_cashier' ) );
		$created = $o->get_date_created();
		return array(
			'id'       => $o->get_id(),
			'number'   => $o->get_order_number(),
			'status'   => $o->get_status(),
			'date'     => $created ? $created->date_i18n( 'd M Y, h:i A' ) : '',
			'ts'       => $created ? $created->getTimestamp() : 0,
			'cashier'  => $cashier ? $cashier->display_name : '',
			'customer' => array( 'name' => $o->get_billing_first_name(), 'phone' => $o->get_billing_phone() ),
			'items'    => $items,
			'subtotal' => round( (float) $o->get_subtotal(), 2 ),
			'discount' => round( (float) $o->get_discount_total(), 2 ),
			'total'    => round( (float) $o->get_total(), 2 ),
			'refunded' => round( (float) $o->get_total_refunded(), 2 ),
			'method'   => (string) $o->get_meta( '_mp_pos_method' ) ?: 'cash',
			'methodTitle' => $o->get_payment_method_title(),
			'tendered' => (float) $o->get_meta( '_mp_pos_tendered' ),
			'change'   => (float) $o->get_meta( '_mp_pos_change' ),
			'ref'      => (string) $o->get_meta( '_mp_pos_ref' ),
			'note'     => $o->get_customer_note(),
			'stock'    => $stock,
		);
	}

	/* ----------------------------------------------------------------- sales */

	public static function sales( WP_REST_Request $req ) {
		self::no_cache();
		$tz   = wp_timezone();
		$from = preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $req['from'] ) ? $req['from'] : wp_date( 'Y-m-d' );
		$to   = preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $req['to'] ) ? $req['to'] : $from;
		$a    = ( new DateTimeImmutable( $from . ' 00:00:00', $tz ) )->getTimestamp();
		$b    = ( new DateTimeImmutable( $to . ' 23:59:59', $tz ) )->getTimestamp();
		$all  = self::is_manager( $req );

		$args = array(
			'limit'        => -1,
			'type'         => 'shop_order',
			'date_created' => $a . '...' . $b,
			'status'       => array( 'wc-completed', 'wc-refunded', 'wc-on-hold', 'wc-processing' ),
			'orderby'      => 'date',
			'order'        => 'DESC',
		);
		$orders = wc_get_orders( $args );

		$sum = array( 'count' => 0, 'gross' => 0, 'discount' => 0, 'net' => 0, 'refunded' => 0, 'items' => 0, 'cost' => 0, 'costKnown' => true, 'methods' => array() );
		$online = array( 'count' => 0, 'total' => 0 );
		$list   = array();
		foreach ( $orders as $o ) {
			if ( ! MP_POS::is_pos_order( $o ) ) {
				++$online['count'];
				$online['total'] += (float) $o->get_total();
				continue;
			}
			if ( ! $all && (int) $o->get_meta( '_mp_pos_cashier' ) !== get_current_user_id() ) {
				continue;
			}
			$net = (float) $o->get_total() - (float) $o->get_total_refunded();
			++$sum['count'];
			$sum['gross']    += (float) $o->get_subtotal();
			$sum['discount'] += (float) $o->get_discount_total();
			$sum['refunded'] += (float) $o->get_total_refunded();
			$sum['net']      += $net;
			$m = (string) $o->get_meta( '_mp_pos_method' ) ?: 'cash';
			$sum['methods'][ $m ] = ( $sum['methods'][ $m ] ?? 0 ) + $net;
			$qty = 0;
			foreach ( $o->get_items() as $item_id => $it ) {
				$q    = (float) $it->get_quantity() - abs( (float) $o->get_qty_refunded_for_item( $item_id ) );
				$qty += $q;
				$c    = $it->get_meta( '_mp_cost' );
				if ( '' === $c ) {
					$sum['costKnown'] = false;
				} else {
					$sum['cost'] += (float) $c * $q;
				}
			}
			$sum['items'] += $qty;
			$cashier = get_userdata( (int) $o->get_meta( '_mp_pos_cashier' ) );
			$created = $o->get_date_created();
			$list[]  = array(
				'id'       => $o->get_id(),
				'number'   => $o->get_order_number(),
				'time'     => $created ? $created->date_i18n( $from === $to ? 'h:i A' : 'd M, h:i A' ) : '',
				'customer' => trim( $o->get_billing_first_name() . ' ' . $o->get_billing_phone() ),
				'items'    => $qty,
				'total'    => round( (float) $o->get_total(), 2 ),
				'refunded' => round( (float) $o->get_total_refunded(), 2 ),
				'method'   => $o->get_payment_method_title(),
				'status'   => $o->get_status(),
				'cashier'  => $cashier ? $cashier->display_name : '',
			);
		}
		foreach ( array( 'gross', 'discount', 'net', 'refunded', 'cost' ) as $k ) {
			$sum[ $k ] = round( $sum[ $k ], 2 );
		}
		$sum['profit'] = $sum['costKnown'] ? round( $sum['net'] - $sum['cost'], 2 ) : null;
		$online['total'] = round( $online['total'], 2 );
		return array( 'from' => $from, 'to' => $to, 'all' => $all, 'summary' => $sum, 'online' => $online, 'orders' => $list );
	}

	public static function sale_detail( WP_REST_Request $req ) {
		self::no_cache();
		$o = wc_get_order( (int) $req['id'] );
		if ( ! MP_POS::is_pos_order( $o ) ) {
			return new WP_Error( 'not_found', 'Sale not found.', array( 'status' => 404 ) );
		}
		if ( ! current_user_can( 'mp_pos_manage' ) && (int) $o->get_meta( '_mp_pos_cashier' ) !== get_current_user_id() ) {
			return new WP_Error( 'forbidden', 'This sale belongs to another cashier.', array( 'status' => 403 ) );
		}
		return self::receipt( $o );
	}

	/** Return / refund items: stock goes back automatically. */
	public static function sale_return( WP_REST_Request $req ) {
		self::no_cache();
		if ( ! self::is_manager( $req ) ) {
			return self::needs_pin( 'Returns need the manager PIN.' );
		}
		$o = wc_get_order( (int) $req['id'] );
		if ( ! MP_POS::is_pos_order( $o ) ) {
			return new WP_Error( 'not_found', 'Sale not found.', array( 'status' => 404 ) );
		}
		$lines  = array();
		$amount = 0;
		foreach ( (array) $req['items'] as $row ) {
			$item_id = absint( $row['item_id'] ?? 0 );
			$qty     = (float) ( $row['qty'] ?? 0 );
			$item    = $o->get_item( $item_id );
			if ( ! $item || $qty <= 0 ) {
				continue;
			}
			$left = (float) $item->get_quantity() - abs( (float) $o->get_qty_refunded_for_item( $item_id ) );
			$qty  = min( $qty, $left );
			if ( $qty <= 0 ) {
				continue;
			}
			$money = round( (float) $item->get_total() / (float) $item->get_quantity() * $qty, 2 );
			$lines[ $item_id ] = array( 'qty' => $qty, 'refund_total' => $money, 'refund_tax' => array() );
			$amount += $money;
		}
		if ( ! $lines ) {
			return new WP_Error( 'empty', 'Nothing selected to return.', array( 'status' => 400 ) );
		}
		$amount = min( round( $amount, 2 ), (float) $o->get_remaining_refund_amount() );
		$refund = wc_create_refund(
			array(
				'order_id'       => $o->get_id(),
				'amount'         => $amount,
				'reason'         => 'POS return: ' . sanitize_text_field( (string) $req['reason'] ) . ' (' . wp_get_current_user()->display_name . ')',
				'line_items'     => $lines,
				'refund_payment' => false,
				'restock_items'  => true,
			)
		);
		if ( is_wp_error( $refund ) ) {
			return $refund;
		}
		return array( 'refund' => $amount ) + self::receipt( wc_get_order( $o->get_id() ) );
	}

	/* ----------------------------------------------------------------- stock */

	/**
	 * Stock count / stock-in / price & cost edits.
	 * items: [{id, set?: n, add?: n, price?: n, cost?: n}], note
	 */
	public static function stock_update( WP_REST_Request $req ) {
		self::no_cache();
		if ( ! self::is_manager( $req ) ) {
			return self::needs_pin( 'Changing stock needs the manager PIN.' );
		}
		$note = sanitize_text_field( (string) $req['note'] );
		$done = array();
		foreach ( (array) $req['items'] as $row ) {
			$p = wc_get_product( absint( $row['id'] ?? 0 ) );
			if ( ! $p || $p->is_type( 'variable' ) ) {
				continue;
			}
			$dirty = false;
			if ( isset( $row['price'] ) && '' !== $row['price'] && null !== $row['price'] ) {
				$price = max( 0, round( (float) $row['price'], 2 ) );
				$p->set_regular_price( (string) $price );
				if ( '' !== $p->get_sale_price() && (float) $p->get_sale_price() >= $price ) {
					$p->set_sale_price( '' );
				}
				$dirty = true;
				MP_POS::log_stock( $p->get_id(), null, null, 'price', 'Price ৳' . $price . ( $note ? ' — ' . $note : '' ) );
			}
			if ( isset( $row['cost'] ) && '' !== $row['cost'] && null !== $row['cost'] ) {
				update_post_meta( $p->get_id(), '_mp_pos_cost', max( 0, round( (float) $row['cost'], 2 ) ) );
			}
			$set    = isset( $row['set'] ) && '' !== $row['set'] && null !== $row['set'];
			$add    = isset( $row['add'] ) && '' !== $row['add'] && null !== $row['add'] && 0.0 !== (float) $row['add'];
			$before = $p->managing_stock() ? (float) $p->get_stock_quantity() : 0;
			if ( ( $set || $add ) && ! $p->managing_stock() ) {
				$p->set_manage_stock( true );
				$p->set_stock_quantity( 0 );
				$dirty = true;
			}
			if ( $dirty ) {
				$p->save();
			}
			if ( $set || $add ) {
				$after = $set ? max( 0, (float) $row['set'] ) : $before + (float) $row['add'];
				wc_update_product_stock( $p, $after, 'set' );
				MP_POS::log_stock( $p->get_id(), $after - $before, $after, $set ? 'count' : 'stock-in', $note );
			}
			$fresh = wc_get_product( $p->get_id() );
			$parent = $fresh->get_parent_id() ? wc_get_product( $fresh->get_parent_id() ) : null;
			$done[] = self::item( $fresh, $parent );
		}
		return array( 'items' => $done );
	}

	public static function stock_log( WP_REST_Request $req ) {
		self::no_cache();
		global $wpdb;
		$pid   = absint( $req['product'] );
		$where = $pid ? $wpdb->prepare( 'WHERE product_id = %d', $pid ) : '';
		$rows  = $wpdb->get_results( "SELECT * FROM {$wpdb->prefix}mp_pos_stock_log $where ORDER BY id DESC LIMIT 300" );
		$out   = array();
		foreach ( $rows as $r ) {
			$u     = get_userdata( (int) $r->user_id );
			$p     = wc_get_product( (int) $r->product_id );
			$out[] = array(
				'time'  => mysql2date( 'd M, h:i A', $r->created_at ),
				'n'     => $p ? $p->get_name() : '#' . $r->product_id,
				'delta' => null === $r->delta ? null : (float) $r->delta,
				'after' => null === $r->stock_after ? null : (float) $r->stock_after,
				'kind'  => $r->kind,
				'note'  => $r->note,
				'user'  => $u ? $u->display_name : '',
			);
		}
		return array( 'log' => $out );
	}

	/* ----------------------------------------------------------------- misc */

	public static function pin( WP_REST_Request $req ) {
		return array( 'ok' => MP_POS::check_pin( $req['pin'] ) );
	}

	public static function customer( WP_REST_Request $req ) {
		self::no_cache();
		$phone = preg_replace( '/[^0-9+]/', '', (string) $req['phone'] );
		if ( strlen( $phone ) < 6 ) {
			return array( 'found' => false );
		}
		$orders = wc_get_orders( array( 'limit' => 20, 'billing_phone' => $phone, 'orderby' => 'date', 'order' => 'DESC' ) );
		if ( ! $orders ) {
			return array( 'found' => false );
		}
		$o = $orders[0];
		return array(
			'found'  => true,
			'name'   => trim( $o->get_billing_first_name() . ' ' . $o->get_billing_last_name() ),
			'orders' => count( $orders ),
		);
	}
}
