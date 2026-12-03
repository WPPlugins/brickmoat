/**
 * Brickmoat storefront script. Vanilla JavaScript, no dependencies, loaded deferred on product,
 * cart, checkout and account pages only.
 *
 * 1. Waits for a human signal (scroll, pointer, key or touch), then asks the store for the
 *    real-browser token and keeps it fresh.
 * 2. Hands the token (and the "I'm human" pass) to the checkout: hidden fields on forms,
 *    window.brickmoatGuard for the block checkout.
 * 3. Shows the "I'm human" check when the store asks for it, solves a small puzzle in the
 *    background and fetches the pass, so the next "Place order" goes through.
 */
( function () {
	'use strict';

	const cfg = window.brickmoatStorefront || {};
	if ( ! cfg.rest || window.brickmoatGuard ) {
		return;
	}
	const text = cfg.i18n || {};
	const STORE_KEY = 'bm_state';
	const REFRESH_AFTER = 61 * 60 * 1000; // The store reissues a token once it is an hour old.
	const FORMS = 'form.checkout, form#order_review, form#add_payment_method';

	/* ---------- small helpers ---------- */

	function readCookie( name ) {
		const match = document.cookie.match( new RegExp( '(?:^|; )' + name + '=([^;]*)' ) );
		return match ? decodeURIComponent( match[ 1 ] ) : '';
	}

	function dropCookie( name ) {
		document.cookie = name + '=; path=/; max-age=0; SameSite=Lax';
	}

	function loadState() {
		try {
			return JSON.parse( window.sessionStorage.getItem( STORE_KEY ) ) || {};
		} catch ( e ) {
			return {};
		}
	}

	function saveState() {
		try {
			window.sessionStorage.setItem( STORE_KEY, JSON.stringify( state ) );
		} catch ( e ) {
			// Private mode: the cookies still carry the token.
		}
	}

	const state = loadState();

	function currentToken() {
		// The cookie is the source of truth: another tab may have renewed it.
		return readCookie( 'bm_t' ) || state.token || '';
	}

	function currentPass() {
		const fromCookie = readCookie( 'bm_p' );
		if ( fromCookie ) {
			return fromCookie;
		}
		return state.pass && state.passUntil > Date.now() ? state.pass : '';
	}

	function post( path, body ) {
		const headers = { 'Content-Type': 'application/json' };
		const token = currentToken();
		const pass = currentPass();
		if ( token ) {
			headers[ 'X-BM-Token' ] = token;
		}
		if ( pass ) {
			headers[ 'X-BM-Pass' ] = pass;
		}
		return window
			.fetch( cfg.rest + path, {
				method: 'POST',
				credentials: 'same-origin',
				cache: 'no-store',
				headers,
				body: JSON.stringify( body || {} ),
			} )
			.then( function ( response ) {
				return response.json().then( function ( data ) {
					if ( ! response.ok ) {
						throw new Error( ( data && data.message ) || 'failed' );
					}
					return data;
				} );
			} );
	}

	/* ---------- the token ---------- */

	let tokenRequest = null;

	function fillFields() {
		const token = currentToken();
		const pass = currentPass();
		document.querySelectorAll( 'input[name="bm_token"]' ).forEach( function ( input ) {
			input.value = token;
		} );
		document.querySelectorAll( 'input[name="bm_pass"]' ).forEach( function ( input ) {
			input.value = pass;
		} );
	}

	function addFields( form ) {
		[ 'bm_token', 'bm_pass' ].forEach( function ( name ) {
			if ( ! form.querySelector( 'input[name="' + name + '"]' ) ) {
				const input = document.createElement( 'input' );
				input.type = 'hidden';
				input.name = name;
				form.appendChild( input );
			}
		} );
		fillFields();
	}

	function fetchToken() {
		if ( tokenRequest ) {
			return tokenRequest;
		}
		let timezone = '';
		try {
			timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
		} catch ( e ) {
			timezone = '';
		}
		tokenRequest = post( 'token', {
			screen: window.screen ? window.screen.width + 'x' + window.screen.height + 'x' + window.screen.colorDepth : '',
			timezone,
			language: window.navigator.language || '',
		} )
			.then( function ( data ) {
				tokenRequest = null;
				if ( data.token !== state.token ) {
					state.token = data.token;
					state.issued = Date.now();
				}
				saveState();
				fillFields();
				// Under attack, guests meet the check before they press "Place order", not after.
				if ( data.challenge && cfg.checkout && ! cfg.loggedIn ) {
					showCheck( false );
				}
				return data.token;
			} )
			.catch( function () {
				tokenRequest = null;
				return '';
			} );
		return tokenRequest;
	}

	function tokenIsFresh() {
		return !! readCookie( 'bm_t' ) && !! state.issued && Date.now() - state.issued < REFRESH_AFTER;
	}

	let human = false;
	const SIGNALS = [ 'scroll', 'pointerdown', 'pointermove', 'mousemove', 'keydown', 'touchstart' ];

	function onHumanSignal() {
		if ( human ) {
			return;
		}
		human = true;
		SIGNALS.forEach( function ( name ) {
			window.removeEventListener( name, onHumanSignal, true );
		} );
		if ( cfg.checkout || ! tokenIsFresh() ) {
			fetchToken();
		} else {
			fillFields();
		}
	}

	SIGNALS.forEach( function ( name ) {
		window.addEventListener( name, onHumanSignal, { capture: true, passive: true } );
	} );

	function keepFresh() {
		if ( human && ! document.hidden && ! tokenIsFresh() ) {
			fetchToken();
		}
	}
	window.setInterval( keepFresh, 60000 );
	document.addEventListener( 'visibilitychange', keepFresh );

	// Forms that are posted the ordinary way (pay for order, add payment method) and custom checkout forms.
	document.addEventListener(
		'submit',
		function ( event ) {
			if ( event.target && event.target.matches && event.target.matches( FORMS ) ) {
				addFields( event.target );
			}
		},
		true
	);

	/* ---------- the puzzle (a little work for the browser, nothing for the shopper) ---------- */

	const K = [
		0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
		0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
		0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
		0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
		0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
		0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
		0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
	];
	const W = new Int32Array( 64 );

	/** First 32 bits of SHA-256 of a short ASCII string (under 56 characters: one block). */
	function sha256Head( message ) {
		const length = message.length;
		for ( let i = 0; i < 16; i++ ) {
			W[ i ] = 0;
		}
		for ( let i = 0; i < length; i++ ) {
			W[ i >> 2 ] |= message.charCodeAt( i ) << ( 24 - ( i % 4 ) * 8 );
		}
		W[ length >> 2 ] |= 0x80 << ( 24 - ( length % 4 ) * 8 );
		W[ 15 ] = length * 8;
		for ( let i = 16; i < 64; i++ ) {
			const a = W[ i - 15 ];
			const b = W[ i - 2 ];
			const s0 = ( ( a >>> 7 ) | ( a << 25 ) ) ^ ( ( a >>> 18 ) | ( a << 14 ) ) ^ ( a >>> 3 );
			const s1 = ( ( b >>> 17 ) | ( b << 15 ) ) ^ ( ( b >>> 19 ) | ( b << 13 ) ) ^ ( b >>> 10 );
			W[ i ] = ( W[ i - 16 ] + s0 + W[ i - 7 ] + s1 ) | 0;
		}
		let a = 0x6a09e667;
		let b = 0xbb67ae85;
		let c = 0x3c6ef372;
		let d = 0xa54ff53a;
		let e = 0x510e527f;
		let f = 0x9b05688c;
		let g = 0x1f83d9ab;
		let h = 0x5be0cd19;
		for ( let i = 0; i < 64; i++ ) {
			const S1 = ( ( e >>> 6 ) | ( e << 26 ) ) ^ ( ( e >>> 11 ) | ( e << 21 ) ) ^ ( ( e >>> 25 ) | ( e << 7 ) );
			const ch = ( e & f ) ^ ( ~e & g );
			const t1 = ( h + S1 + ch + K[ i ] + W[ i ] ) | 0;
			const S0 = ( ( a >>> 2 ) | ( a << 30 ) ) ^ ( ( a >>> 13 ) | ( a << 19 ) ) ^ ( ( a >>> 22 ) | ( a << 10 ) );
			const maj = ( a & b ) ^ ( a & c ) ^ ( b & c );
			h = g;
			g = f;
			f = e;
			e = ( d + t1 ) | 0;
			d = c;
			c = b;
			b = a;
			a = ( t1 + S0 + maj ) | 0;
		}
		return ( a + 0x6a09e667 ) | 0;
	}

	function solve( puzzle, bits ) {
		const nonce = puzzle.split( '.' )[ 0 ];
		return new Promise( function ( resolve, reject ) {
			let counter = 0;
			function work() {
				const stopAt = counter + 4000;
				for ( ; counter < stopAt; counter++ ) {
					if ( Math.clz32( sha256Head( nonce + ':' + counter ) ) >= bits ) {
						resolve( String( counter ) );
						return;
					}
				}
				if ( counter > 5e8 ) {
					reject( new Error( 'no solution' ) );
					return;
				}
				window.setTimeout( work, 0 );
			}
			work();
		} );
	}

	/* ---------- the "I'm human" check ---------- */

	let widget = null;
	let retryAfter = false;
	let busy = false;
	let turnstileAnswer = '';

	const CSS =
		'.bm-check{box-sizing:border-box;margin:16px 0;padding:16px;border:1px solid currentColor;border-radius:6px;font:inherit;color:inherit;background:transparent;max-width:100%}' +
		'.bm-check__title{margin:0 0 4px;font-weight:600}.bm-check__intro{margin:0 0 12px}' +
		'.bm-check__box{display:flex;align-items:center;gap:10px;cursor:pointer;min-height:44px;font-weight:600}' +
		'.bm-check__box input{width:22px;height:22px;margin:0;flex:none}' +
		'.bm-check__status{margin:8px 0 0;min-height:1.2em}.bm-check--done{border-color:#2e7d4f}' +
		'.bm-check--floating{position:fixed;left:16px;right:16px;bottom:16px;z-index:999999;margin:0 auto;max-width:420px;background:#fff;color:#1b1b18;box-shadow:0 8px 30px rgba(0,0,0,.25)}';

	function el( tag, className, content ) {
		const node = document.createElement( tag );
		if ( className ) {
			node.className = className;
		}
		if ( content ) {
			node.textContent = content;
		}
		return node;
	}

	function findAnchor() {
		return (
			document.querySelector( '.wc-block-checkout__actions' ) ||
			document.querySelector( 'form.checkout #payment' ) ||
			document.querySelector( 'form#order_review #payment' ) ||
			document.querySelector( 'form#add_payment_method #payment' )
		);
	}

	function placeWidget() {
		if ( ! widget ) {
			return;
		}
		const anchor = findAnchor();
		if ( anchor && anchor.parentNode ) {
			widget.classList.remove( 'bm-check--floating' );
			if ( widget.nextSibling !== anchor ) {
				anchor.parentNode.insertBefore( widget, anchor );
			}
		} else if ( widget.parentNode !== document.body ) {
			widget.classList.add( 'bm-check--floating' );
			document.body.appendChild( widget );
		}
	}

	function setStatus( message ) {
		if ( widget ) {
			widget.querySelector( '.bm-check__status' ).textContent = message || '';
		}
	}

	function buildWidget() {
		if ( ! document.getElementById( 'bm-check-css' ) ) {
			const style = el( 'style' );
			style.id = 'bm-check-css';
			style.textContent = CSS;
			document.head.appendChild( style );
		}
		widget = el( 'div', 'bm-check' );
		widget.id = 'bm-check';
		widget.setAttribute( 'role', 'group' );
		widget.setAttribute( 'aria-labelledby', 'bm-check-title' );
		const title = el( 'p', 'bm-check__title', text.title || 'One quick check' );
		title.id = 'bm-check-title';
		widget.appendChild( title );
		widget.appendChild( el( 'p', 'bm-check__intro', text.intro || '' ) );

		if ( cfg.turnstile ) {
			const holder = el( 'div', 'bm-check__turnstile' );
			holder.id = 'bm-turnstile';
			widget.appendChild( holder );
			loadTurnstile( holder );
		} else {
			const label = el( 'label', 'bm-check__box' );
			label.setAttribute( 'for', 'bm-human-check' );
			const box = el( 'input' );
			box.type = 'checkbox';
			box.id = 'bm-human-check';
			box.addEventListener( 'change', function () {
				if ( box.checked ) {
					runCheck();
				}
			} );
			label.appendChild( box );
			label.appendChild( el( 'span', '', text.label || 'I’m human' ) );
			widget.appendChild( label );
		}
		const status = el( 'p', 'bm-check__status' );
		status.setAttribute( 'role', 'status' );
		status.setAttribute( 'aria-live', 'polite' );
		widget.appendChild( status );
	}

	function loadTurnstile( holder ) {
		window.brickmoatTurnstileReady = function () {
			window.turnstile.render( holder, {
				sitekey: cfg.turnstile,
				callback( answer ) {
					turnstileAnswer = answer;
					runCheck();
				},
			} );
		};
		if ( window.turnstile ) {
			window.brickmoatTurnstileReady();
			return;
		}
		const script = el( 'script' );
		script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=brickmoatTurnstileReady';
		script.async = true;
		document.head.appendChild( script );
	}

	function resubmit() {
		const blockButton = document.querySelector( '.wc-block-components-checkout-place-order-button' );
		if ( blockButton ) {
			blockButton.click();
			return true;
		}
		const classic = document.querySelector( 'form.checkout' );
		if ( classic && window.jQuery ) {
			window.jQuery( classic ).trigger( 'submit' );
			return true;
		}
		return false;
	}

	function runCheck() {
		if ( busy ) {
			return;
		}
		busy = true;
		const box = document.getElementById( 'bm-human-check' );
		if ( box ) {
			box.disabled = true;
		}
		setStatus( text.working || '' );
		( currentToken() ? Promise.resolve() : fetchToken() )
			.then( function () {
				return post( 'challenge' );
			} )
			.then( function ( data ) {
				return solve( data.puzzle, data.bits ).then( function ( solution ) {
					return post( 'challenge/verify', { puzzle: data.puzzle, solution, turnstile: turnstileAnswer } );
				} );
			} )
			.then( function ( data ) {
				busy = false;
				state.pass = data.pass;
				state.passUntil = Date.now() + ( data.ttl || 1800 ) * 1000;
				saveState();
				dropCookie( 'bm_need' );
				fillFields();
				widget.classList.add( 'bm-check--done' );
				const again = retryAfter;
				retryAfter = false;
				setStatus( again ? text.retrying || '' : text.done || '' );
				if ( again && ! resubmit() ) {
					setStatus( text.done || '' );
				}
				// Leave the confirmation on screen for a moment, then tidy up.
				window.setTimeout( removeWidget, again ? 1500 : 6000 );
			} )
			.catch( function () {
				busy = false;
				if ( box ) {
					box.checked = false;
					box.disabled = false;
					box.focus();
				}
				if ( window.turnstile && cfg.turnstile ) {
					turnstileAnswer = '';
					window.turnstile.reset();
				}
				setStatus( text.failed || '' );
			} );
	}

	let observer = null;

	function removeWidget() {
		if ( observer ) {
			observer.disconnect();
			observer = null;
		}
		if ( widget && widget.parentNode ) {
			widget.parentNode.removeChild( widget );
		}
		widget = null;
	}

	/**
	 * Shows the check.
	 *
	 * @param {boolean} afterSubmit True when the shopper already pressed "Place order" and was asked
	 *                              for the check: their order is placed again once they pass.
	 */
	function showCheck( afterSubmit ) {
		if ( afterSubmit ) {
			retryAfter = true;
		}
		if ( widget ) {
			placeWidget();
		} else {
			buildWidget();
			placeWidget();
			// Checkout pages redraw themselves; keep the check where the shopper can see it.
			if ( window.MutationObserver ) {
				let queued = false;
				observer = new window.MutationObserver( function () {
					if ( queued || ! widget ) {
						return;
					}
					queued = true;
					window.setTimeout( function () {
						queued = false;
						if ( widget && ( ! document.body.contains( widget ) || widget.classList.contains( 'bm-check--floating' ) ) ) {
							placeWidget();
						}
					}, 100 );
				} );
				observer.observe( document.body, { childList: true, subtree: true } );
			}
		}
		if ( afterSubmit ) {
			const focusTarget = document.getElementById( 'bm-human-check' ) || widget;
			widget.scrollIntoView( { block: 'center', behavior: 'smooth' } );
			if ( focusTarget.focus ) {
				focusTarget.focus( { preventScroll: true } );
			}
		}
	}

	// The store notes that it asked for the check in a short-lived cookie, whichever way the payment was started.
	function checkNeeded() {
		if ( readCookie( 'bm_need' ) && ! busy ) {
			showCheck( false );
		}
	}
	if ( cfg.checkout || document.querySelector( '[data-id="brickmoat-challenge"]' ) ) {
		checkNeeded();
		window.setInterval( checkNeeded, 1500 );
	}

	// Classic checkout: the error list comes back by AJAX.
	if ( window.jQuery ) {
		window.jQuery( document.body ).on( 'checkout_error', function () {
			if ( document.querySelector( '[data-id="brickmoat-challenge"]' ) || readCookie( 'bm_need' ) ) {
				showCheck( true );
			}
		} );
		window.jQuery( document.body ).on( 'checkout_place_order updated_checkout', fillFields );
	}

	window.brickmoatGuard = {
		token: currentToken,
		pass: currentPass,
		ready: fetchToken,
		challenge: showCheck,
	};
	fillFields();
} )();
