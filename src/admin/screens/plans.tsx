import { Badge, Button, Card, TableWrap, Td, TextLink, Th, Tick, Tr } from '@brickmoat/ui';
import { __ } from '@wordpress/i18n';
import { Shell, useApp } from '../app';

type Cell = true | false | string;

export function PlansScreen() {
	const { state, link } = useApp();
	const current = state.licence.proActive ? state.licence.plan : 'free';
	const expired = state.licence.status === 'expired';

	const plans = [
		{
			id: 'free',
			name: __( 'Free', 'brickmoat' ),
			price: '$0',
			per: __( 'forever', 'brickmoat' ),
			description: __( 'Stops card-testing attacks and cleans up after them.', 'brickmoat' ),
			features: [
				__( 'Protects every way to pay', 'brickmoat' ),
				__( 'Stops bots trying card after card', 'brickmoat' ),
				__( 'Locks down by itself during an attack', 'brickmoat' ),
				__( 'Clears fake orders in one click', 'brickmoat' ),
				__( 'A plain reason for every block', 'brickmoat' ),
				__( 'Email and Slack alerts', 'brickmoat' ),
				__( 'Attack report you can download', 'brickmoat' ),
				__( 'Up to 90 days of history, your choice', 'brickmoat' ),
			],
		},
		{
			id: 'pro',
			name: __( 'Pro', 'brickmoat' ),
			price: '$19',
			per: __( 'per month, or $149 a year', 'brickmoat' ),
			description: __( 'Adds protection learned from every other Brickmoat store.', 'brickmoat' ),
			features: [
				__( 'Everything in Free', 'brickmoat' ),
				__( 'Blocks bots caught on other stores', 'brickmoat' ),
				__( 'Discord and text-message alerts', 'brickmoat' ),
				__( 'Attack report hosted online, as a page and a PDF', 'brickmoat' ),
				__( '90-day history in your online dashboard', 'brickmoat' ),
			],
		},
		{
			id: 'agency',
			name: __( 'Agency', 'brickmoat' ),
			price: '$79',
			per: __( 'per month, or $599 a year, up to 25 stores', 'brickmoat' ),
			description: __( 'For agencies and freelancers looking after client stores.', 'brickmoat' ),
			features: [ __( 'Everything in Pro', 'brickmoat' ), __( 'One dashboard for every store', 'brickmoat' ), __( 'Reports with your own logo', 'brickmoat' ) ],
		},
	] as const;

	const rows: Array< [ string, Cell, Cell, Cell ] > = [
		[ __( 'Protects every way to pay', 'brickmoat' ), true, true, true ],
		[ __( 'Stops bots trying card after card', 'brickmoat' ), true, true, true ],
		[ __( 'Locks down by itself during an attack', 'brickmoat' ), true, true, true ],
		[ __( 'Clears fake orders in one click', 'brickmoat' ), true, true, true ],
		[ __( 'Plain reason for every block', 'brickmoat' ), true, true, true ],
		[ __( 'Email and Slack alerts', 'brickmoat' ), true, true, true ],
		[ __( 'Attack report you can download', 'brickmoat' ), true, true, true ],
		[ __( 'Blocks bots caught on other stores', 'brickmoat' ), false, true, true ],
		[ __( 'Discord and text-message alerts', 'brickmoat' ), false, true, true ],
		[ __( 'Attack report hosted online, as a page and a PDF', 'brickmoat' ), false, true, true ],
		[ __( 'History kept on this site', 'brickmoat' ), __( 'Up to 90 days', 'brickmoat' ), __( 'Up to 90 days', 'brickmoat' ), __( 'Up to 90 days', 'brickmoat' ) ],
		[ __( 'History in the online dashboard', 'brickmoat' ), false, __( '90 days', 'brickmoat' ), __( '90 days', 'brickmoat' ) ],
		[ __( 'Stores', 'brickmoat' ), __( 'Any number', 'brickmoat' ), '1', __( 'Up to 25', 'brickmoat' ) ],
		[ __( 'One dashboard for all stores', 'brickmoat' ), false, false, true ],
	];

	const cta = ( id: 'free' | 'pro' | 'agency' ) => {
		if ( id === current ) {
			return (
				<Button disabled className="w-full">
					{ __( 'Current plan', 'brickmoat' ) }
				</Button>
			);
		}
		if ( id === 'free' ) {
			// Moving down a plan is done where the plan is billed.
			return (
				<Button asChild className="w-full">
					<a href={ state.urls.account } target="_blank" rel="noreferrer">
						{ __( 'Manage billing', 'brickmoat' ) }
					</a>
				</Button>
			);
		}
		if ( id === 'pro' ) {
			return (
				<Button asChild variant={ current === 'free' ? 'primary' : 'secondary' } className="w-full">
					<a href={ state.urls.upgrade } target="_blank" rel="noreferrer">
						{ expired ? __( 'Renew Pro', 'brickmoat' ) : __( 'Start 14-day free trial', 'brickmoat' ) }
					</a>
				</Button>
			);
		}
		return (
			<Button asChild className="w-full">
				<a href={ state.urls.upgrade } target="_blank" rel="noreferrer">
					{ __( 'Start 14-day free trial', 'brickmoat' ) }
				</a>
			</Button>
		);
	};

	const cell = ( value: Cell ) => {
		if ( value === true ) {
			return (
				<span className="inline-flex" role="img" aria-label={ __( 'Included', 'brickmoat' ) }>
					<Tick />
				</span>
			);
		}
		if ( value === false ) {
			return <span role="img" aria-label={ __( 'Not included', 'brickmoat' ) } className="inline-block h-[1.5px] w-3 bg-track align-middle" />;
		}
		return <span>{ value }</span>;
	};

	return (
		<Shell>
			<div className="flex flex-col gap-1.5">
				<h2 className="text-24 font-semibold tracking-[-0.01em]">{ __( 'Plans', 'brickmoat' ) }</h2>
				<p className="max-w-[680px] leading-[1.55] text-muted">
					{ __( 'Everything this plugin does is free, with nothing locked. Pro is a separate online service: it adds what a single store cannot know by itself, the bots already caught on other stores, and hosts your reports and dashboard.', 'brickmoat' ) }
				</p>
			</div>

			<section className="grid items-stretch gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
				{ plans.map( ( plan ) => (
					<Card key={ plan.id } className="flex flex-col gap-3.5 p-[22px]">
						<div className="flex items-center justify-between gap-2">
							<h3 className="text-16 font-semibold">{ plan.name }</h3>
							{ plan.id === current ? <Badge tone="accent">{ __( 'Your plan', 'brickmoat' ) }</Badge> : null }
						</div>
						<div>
							<span className="text-32 font-semibold tabular-nums tracking-[-0.02em]">{ plan.price }</span>
							<span className="text-muted"> { plan.per }</span>
						</div>
						<p className="min-h-[42px] leading-[1.5] text-muted">{ plan.description }</p>
						<ul className="flex flex-1 flex-col gap-2">
							{ plan.features.map( ( feature ) => (
								<li key={ feature } className="flex items-start gap-2.5 leading-[1.45]">
									<Tick className="mt-0.5" />
									<span>{ feature }</span>
								</li>
							) ) }
						</ul>
						{ cta( plan.id ) }
					</Card>
				) ) }
			</section>

			<Card as="section" padding="none" className="flex flex-col pb-1">
				<div className="px-[22px] pb-2 pt-5">
					<h2 className="text-16 font-semibold">{ __( 'What’s in each plan', 'brickmoat' ) }</h2>
				</div>
				<TableWrap minWidth={ 640 }>
					<thead>
						<tr>
							<Th>{ __( 'Feature', 'brickmoat' ) }</Th>
							<Th className="w-[130px] text-center">{ __( 'Free', 'brickmoat' ) }</Th>
							<Th className="w-[130px] text-center">{ __( 'Pro', 'brickmoat' ) }</Th>
							<Th className="w-[130px] text-center">{ __( 'Agency', 'brickmoat' ) }</Th>
						</tr>
					</thead>
					<tbody>
						{ rows.map( ( [ feature, free, pro, agency ] ) => (
							<Tr key={ feature }>
								<Td>{ feature }</Td>
								<Td className="text-center">{ cell( free ) }</Td>
								<Td className="text-center">{ cell( pro ) }</Td>
								<Td className="text-center">{ cell( agency ) }</Td>
							</Tr>
						) ) }
					</tbody>
				</TableWrap>
			</Card>

			<p className="text-13 text-muted">
				{ __( 'Already have a licence key?', 'brickmoat' ) } <TextLink { ...link( 'settings', { section: 'licence' } ) }>{ __( 'Enter it in Settings', 'brickmoat' ) }</TextLink>
			</p>
		</Shell>
	);
}
