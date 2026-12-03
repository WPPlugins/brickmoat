<?php
/**
 * Cloudflare proxy address ranges (used to tell whether a request really came through Cloudflare).
 *
 * Compiled on 2026-11-17 from the published sources listed below.
 *
 * Sources:
 *
 *    Cloudflare, IPv4
 *    URL:     https://www.cloudflare.com/ips-v4
 *    Fetched: 2026-11-17
 *    Ranges:  15
 *    Licence: published by Cloudflare for public use; no explicit licence
 *
 *    Cloudflare, IPv6
 *    URL:     https://www.cloudflare.com/ips-v6
 *    Fetched: 2026-11-17
 *    Ranges:  7
 *    Licence: published by Cloudflare for public use; no explicit licence
 *
 * Format:
 *   'v4' and 'v6': CIDR strings exactly as published, in the published order.
 *
 * @package Brickmoat
 */

defined( 'ABSPATH' ) || exit;

return array(
	'generated' => '2026-11-17',
	'v4'        => array( '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22' ),
	'v6'        => array( '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32' ),
);
