<?php
defined( 'ABSPATH' ) || exit;
$mp_cfg = MP_POS::config();
$mp_v   = static fn( $f ) => MP_POS_URL . 'app/' . $f . '?v=' . filemtime( MP_POS_DIR . 'app/' . $f );
?><!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#2b2e35">
<title>POS · <?php echo esc_html( $mp_cfg['shop']['name'] ); ?></title>
<link rel="icon" href="<?php echo esc_url( get_site_icon_url( 64 ) ); ?>">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="<?php echo esc_url( $mp_v( 'pos.css' ) ); ?>">
</head>
<body>
<div id="app" class="booting"><div class="boot">Loading POS…</div></div>
<script>window.MPPOS = <?php echo wp_json_encode( $mp_cfg ); ?>;</script>
<script src="<?php echo esc_url( $mp_v( 'pos.js' ) ); ?>"></script>
</body>
</html>
