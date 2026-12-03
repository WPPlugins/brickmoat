/**
 * Tailwind for the plugin's admin screens.
 * `important: '.brickmoat-admin'` prefixes every utility with that selector, so the classes
 * only work inside Brickmoat's own root element and beat WordPress's admin styles there.
 * Tailwind's global reset is off; packages/ui/src/styles/scoped-reset.css replaces it.
 */
module.exports = {
	presets: [ require( './tailwind-preset' ) ],
	content: [ './admin/**/*.{ts,tsx}', './packages/ui/src/**/*.{ts,tsx}' ],
	important: '.brickmoat-admin',
	corePlugins: { preflight: false },
};
