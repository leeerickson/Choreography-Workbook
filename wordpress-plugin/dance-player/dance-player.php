<?php
/**
 * Plugin Name:       Dance Player
 * Description:       Show a Choreographers Workbook .dance file on any page: the counts, notes, formations, props and music play together, just like the Workbook Player app. Add the Dance Player block, or the [dance_player] shortcode.
 * Version:           0.11.0
 * Requires at least: 5.8
 * Requires PHP:      7.4
 * Author:            Choreographers Workbook
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       dance-player
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'DANCE_PLAYER_VERSION', '0.11.0' );
define( 'DANCE_PLAYER_UPDATE_REPO', 'leeerickson/Choreography-Workbook' );

/*
 * Updates. New versions are published on GitHub as releases tagged wordpress-v<version>-build<n> with a
 * dance-player-<version>.zip. WordPress asks about updates twice a day; this answers from those releases, so new
 * versions appear under Dashboard > Updates and Plugins with "Update now", and WordPress's auto-updates work.
 */
function dance_player_latest_release() {
	$cached = get_site_transient( 'dance_player_release' );
	if ( false !== $cached ) {
		return $cached ? $cached : null;
	}
	$res  = wp_remote_get(
		'https://api.github.com/repos/' . DANCE_PLAYER_UPDATE_REPO . '/releases?per_page=30',
		array(
			'timeout' => 10,
			'headers' => array(
				'Accept'     => 'application/vnd.github+json',
				'User-Agent' => 'Dance-Player-WordPress',
			),
		)
	);
	$best = null;
	if ( ! is_wp_error( $res ) && 200 === (int) wp_remote_retrieve_response_code( $res ) ) {
		$list = json_decode( wp_remote_retrieve_body( $res ), true );
		foreach ( (array) $list as $r ) {
			if ( ! empty( $r['draft'] ) || ! isset( $r['tag_name'] ) || ! preg_match( '/^wordpress-v([0-9.]+)-build([0-9]+)$/', $r['tag_name'], $m ) ) {
				continue;
			}
			$zip = '';
			foreach ( (array) ( isset( $r['assets'] ) ? $r['assets'] : array() ) as $a ) {
				if ( isset( $a['name'], $a['browser_download_url'] ) && preg_match( '/^dance-player-[0-9.]+\.zip$/', $a['name'] ) ) {
					$zip = $a['browser_download_url'];
				}
			}
			if ( ! $zip ) {
				continue;
			}
			if ( ! $best || version_compare( $m[1], $best['version'], '>' ) || ( $m[1] === $best['version'] && (int) $m[2] > $best['build'] ) ) {
				$best = array(
					'version' => $m[1],
					'build'   => (int) $m[2],
					'zip'     => $zip,
					'page'    => isset( $r['html_url'] ) ? $r['html_url'] : '',
					'notes'   => isset( $r['body'] ) ? $r['body'] : '',
					'date'    => isset( $r['published_at'] ) ? $r['published_at'] : '',
				);
			}
		}
	}
	set_site_transient( 'dance_player_release', $best ? $best : array(), $best ? 6 * HOUR_IN_SECONDS : HOUR_IN_SECONDS );
	return $best;
}
add_filter(
	'pre_set_site_transient_update_plugins',
	function ( $transient ) {
		if ( ! is_object( $transient ) || empty( $transient->checked ) ) {
			return $transient;
		}
		$file = plugin_basename( __FILE__ );
		$r    = dance_player_latest_release();
		$item = (object) array(
			'id'           => 'dance-player',
			'slug'         => 'dance-player',
			'plugin'       => $file,
			'new_version'  => DANCE_PLAYER_VERSION,
			'url'          => '',
			'package'      => '',
			'requires_php' => '7.4',
		);
		if ( $r && version_compare( $r['version'], DANCE_PLAYER_VERSION, '>' ) ) {
			$item->new_version = $r['version'];
			$item->package     = $r['zip'];
			$item->url         = $r['page'];
			$transient->response[ $file ] = $item;
			unset( $transient->no_update[ $file ] );
		} else {
			$transient->no_update[ $file ] = $item; // lets WordPress offer "Enable auto-updates"
		}
		return $transient;
	}
);
add_filter(
	'plugins_api',
	function ( $result, $action, $args ) {
		if ( 'plugin_information' !== $action || empty( $args->slug ) || 'dance-player' !== $args->slug ) {
			return $result;
		}
		$r = dance_player_latest_release();
		if ( ! $r ) {
			return $result;
		}
		return (object) array(
			'name'          => 'Dance Player',
			'slug'          => 'dance-player',
			'version'       => $r['version'],
			'author'        => 'Choreographers Workbook',
			'download_link' => $r['zip'],
			'homepage'      => $r['page'],
			'requires'      => '5.8',
			'requires_php'  => '7.4',
			'last_updated'  => $r['date'],
			'sections'      => array( 'changelog' => wpautop( esc_html( $r['notes'] ) ) ),
		);
	},
	10,
	3
);
add_action(
	'upgrader_process_complete',
	function () {
		delete_site_transient( 'dance_player_release' );
	}
);

/*
 * .dance files are zip files. Let people who can upload media add them to the Media Library.
 */
add_filter(
	'upload_mimes',
	function ( $mimes ) {
		$mimes['dance'] = 'application/zip';
		return $mimes;
	}
);
add_filter(
	'wp_check_filetype_and_ext',
	function ( $data, $file, $filename ) {
		if ( 'dance' === strtolower( pathinfo( $filename, PATHINFO_EXTENSION ) ) ) {
			$data['ext']             = 'dance';
			$data['type']            = 'application/zip';
			$data['proper_filename'] = $filename;
		}
		return $data;
	},
	10,
	3
);

/**
 * Builds the player for a page. The player runs in an iframe so the theme's styles can't change it.
 *
 * @param array $atts file (URL or Media Library ID), open (yes/no), width, height, title.
 * @return string HTML.
 */
function dance_player_render( $atts ) {
	$a = shortcode_atts(
		array(
			'file'   => '',
			'open'   => 'yes',
			'width'  => '480',
			'height' => '900',
			'title'  => __( 'Dance player', 'dance-player' ),
		),
		$atts,
		'dance_player'
	);

	$file = trim( (string) $a['file'] );
	if ( '' !== $file && ctype_digit( $file ) ) {
		$file = (string) wp_get_attachment_url( (int) $file );
	}
	$file = $file ? esc_url_raw( $file, array( 'http', 'https' ) ) : '';

	$args = array();
	if ( $file ) {
		$args['file'] = rawurlencode( $file );
	}
	if ( in_array( strtolower( (string) $a['open'] ), array( 'no', 'false', '0' ), true ) ) {
		$args['open'] = '0';
	}
	$src = add_query_arg( $args, plugins_url( 'player/index.html', __FILE__ ) );

	wp_enqueue_script( 'dance-player-embed', plugins_url( 'assets/embed.js', __FILE__ ), array(), DANCE_PLAYER_VERSION, true );

	$width  = max( 320, min( 1200, (int) $a['width'] ) );
	$height = max( 400, (int) $a['height'] );

	return sprintf(
		'<div class="dance-player-wrap" style="max-width:%1$dpx;margin:1.5em auto"><iframe class="dance-player-frame" src="%2$s" title="%3$s" style="width:100%%;height:%4$dpx;border:0;border-radius:16px;display:block;background:#1F2036" allow="autoplay; fullscreen; screen-wake-lock; camera"></iframe></div>',
		$width,
		esc_url( $src ),
		esc_attr( $a['title'] ),
		$height
	);
}
add_shortcode( 'dance_player', 'dance_player_render' );

/*
 * Dance Player block for the block editor. It uses the same output as the shortcode.
 */
add_action(
	'init',
	function () {
		if ( ! function_exists( 'register_block_type' ) ) {
			return;
		}
		wp_register_script(
			'dance-player-block',
			plugins_url( 'assets/block.js', __FILE__ ),
			array( 'wp-blocks', 'wp-element', 'wp-components', 'wp-block-editor', 'wp-i18n' ),
			DANCE_PLAYER_VERSION,
			true
		);
		register_block_type(
			'dance-player/player',
			array(
				'api_version'     => 2,
				'editor_script'   => 'dance-player-block',
				'attributes'      => array(
					'fileId'  => array( 'type' => 'number' ),
					'fileUrl' => array( 'type' => 'string', 'default' => '' ),
					'name'    => array( 'type' => 'string', 'default' => '' ),
					'open'    => array( 'type' => 'boolean', 'default' => true ),
					'width'   => array( 'type' => 'number', 'default' => 480 ),
				),
				'render_callback' => function ( $attr ) {
					return dance_player_render(
						array(
							'file'  => ! empty( $attr['fileId'] ) ? (string) $attr['fileId'] : ( isset( $attr['fileUrl'] ) ? $attr['fileUrl'] : '' ),
							'open'  => ! empty( $attr['open'] ) ? 'yes' : 'no',
							'width' => isset( $attr['width'] ) ? (string) $attr['width'] : '480',
						)
					);
				},
			)
		);
	}
);
