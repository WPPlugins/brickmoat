/**
 * Block checkout integration. The Cart and Checkout blocks send their requests through
 * wp.apiFetch; this middleware adds the real-browser token (X-BM-Token) and the "I'm human"
 * pass (X-BM-Pass) to the Store API checkout requests, and shows the "I'm human" check when
 * the store answers that it wants one.
 */
import apiFetch from '@wordpress/api-fetch';

const CHECKOUT = /\/wc\/store(?:\/v1)?\/(?:checkout|batch)(?:[/?&]|$)/;

function wantsCheck( body ) {
	return !! body && body.code === 'brickmoat_challenge_required';
}

apiFetch.use( ( options, next ) => {
	const target = String( options.path || options.url || '' );
	if ( ! CHECKOUT.test( target ) ) {
		return next( options );
	}
	const guard = window.brickmoatGuard;
	const headers = { ...( options.headers || {} ) };
	if ( guard ) {
		const token = guard.token();
		const pass = guard.pass();
		if ( token ) {
			headers[ 'X-BM-Token' ] = token;
		}
		if ( pass ) {
			headers[ 'X-BM-Pass' ] = pass;
		}
	}
	return next( { ...options, headers } ).catch( ( error ) => {
		const show = () => window.brickmoatGuard && window.brickmoatGuard.challenge( true );
		try {
			if ( error && typeof error.clone === 'function' ) {
				// The checkout asks for the raw response, so read a copy of it.
				error
					.clone()
					.json()
					.then( ( body ) => wantsCheck( body ) && show() )
					.catch( () => {} );
			} else if ( wantsCheck( error ) ) {
				show();
			}
		} catch ( e ) {
			// Never get in the way of the checkout's own error handling.
		}
		throw error;
	} );
} );
