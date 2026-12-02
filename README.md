# Moto Parlour POS

A point-of-sale WordPress plugin for the Moto Parlour shop (motoparlour.com). Shop sales and online orders draw on the same WooCommerce stock. A sale in either place lowers the stock for both.

## How it works

- The POS screen is at `/pos/`. Only logged-in users with POS access can open it.
- Each shop sale becomes a WooCommerce order with `created_via = mp-pos` and status Completed, or On hold for sales on due. WooCommerce reduces the stock the same way it does for online orders.
- Online orders reduce stock through WooCommerce as usual. The POS refreshes stock every 30 seconds.
- Returns are WooCommerce refunds with restock, so the items go back into stock.
- Shop sales do not send any emails.

## Features

- Add products by tapping, typing a name or SKU, or scanning a barcode. A USB or Bluetooth scanner works like a keyboard, so it needs no setup.
- Payment by Cash, bKash, Nagad, Card or Due. For cash it shows the change to give back. Discounts can be per item or on the whole sale, as ৳ or %.
- Prints receipts on 58 mm, 80 mm or A4 paper.
- Hold a cart and come back to it later.
- Keeps working offline. Sales are queued in the browser and sent when the connection returns. Each sale carries an ID so it is never saved twice.
- Sales screen: today, yesterday, 7 days, this month or a custom range. Shows totals by payment method and profit when cost prices are entered. Reprint receipts and take returns from here.
- Stock screen: stock count (set) and goods arrived (add). Edit regular and cost prices. Every stock change is kept in a history log, including online orders, cancellations and returns.
- Cashier role (`mp_pos_cashier`) that can only use the POS. A manager PIN is needed for discounts above the limit, returns, stock changes and selling more than the recorded stock.
- English interface by default, with a one-click switch to Bangla.
- Animated interface. Motion is turned off when the device asks for reduced motion.

## Install

1. Copy this folder to `wp-content/plugins/moto-parlour-pos/`.
2. Activate **Moto Parlour POS**. It needs WooCommerce.
3. Go to **WooCommerce → POS (Shop)** to set the receipt details, the manager PIN and the cashier accounts.
4. Open `https://your-site/pos/`.

## Structure

```
moto-parlour-pos.php              plugin bootstrap
includes/class-mp-pos.php         roles, /pos/ route, email muting, stock history hooks
includes/class-mp-pos-rest.php    REST API (mp-pos/v1): catalog, stock, sale, sales, returns, PIN, customer lookup
includes/class-mp-pos-admin.php   settings page and cashier accounts
app/screen.php                    POS page shell
app/pos.js                        POS app (vanilla JS, no build step)
app/pos.css                       styles and animations
```

Requires WordPress 6.x, WooCommerce 8+ (HPOS supported) and PHP 8.0 or later.
