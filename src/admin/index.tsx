/**
 * Brickmoat admin app: mounts into the element WordPress printed (see class-admin.php).
 */
import { createRoot } from '@wordpress/element';
import '@fontsource-variable/inter';
import '@brickmoat/ui/tokens.css';
import '@brickmoat/ui/scoped-reset.css';
import './admin.css';
import { App } from './app';

const mount = document.getElementById( 'brickmoat-admin-root' );
if ( mount ) {
	// Dialogs and other floating layers are mounted here, inside .brickmoat-admin, because
	// the plugin's styles only apply inside it.
	const layers = document.createElement( 'div' );
	const appRoot = document.createElement( 'div' );
	mount.replaceChildren( appRoot, layers );
	createRoot( appRoot ).render( <App themeTarget={ mount } portalContainer={ layers } /> );
}
