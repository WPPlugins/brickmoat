declare module '*.css';

interface BrickmoatAdminBoot {
	/** Which screen WordPress opened: the page slug's screen name. */
	screen: 'overview' | 'events' | 'cleanup' | 'settings';
	version: string;
	/** …/wp-admin/admin.php */
	adminUrl: string;
	/** Screen name → WordPress page slug. */
	pages: Record< string, string >;
	locale: string;
	assetsUrl: string;
}

interface Window {
	brickmoatAdmin?: BrickmoatAdminBoot;
}
