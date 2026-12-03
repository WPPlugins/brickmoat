'use client';

import type { AttackSummary, EventRow, Overview } from '@brickmoat/shared';
import type { ReactNode } from 'react';
import { AttemptsChart } from '../charts/charts';
import { DecisionBadge } from '../components/badge';
import { Button } from '../components/button';
import { Card, CardHeader } from '../components/card';
import { KpiGrid, KpiTile, LegendItem } from '../components/kpi';
import { EmptyState, ShareBar, TableWrap, Td, TextLink, Tr } from '../components/layout';
import { Badge } from '../components/badge';
import { formatAgo, formatChange, formatDateTime, formatDay, formatDuration, formatMoney, formatNumber, formatTime } from '../lib/format';

/** Every piece of text on the Overview, so each app can translate or adjust it. */
export interface OverviewCopy {
  kpiAttempts: string;
  kpiBlocked: string;
  kpiChallenged: string;
  kpiFees: string;
  vsPrevious: (change: string, range: Overview['range']) => string;
  noComparison: string;
  blockedNote: string;
  challengedNote: (passed: string) => string;
  feesNote: (fee: string) => string;
  chartTitle: string;
  chartSubtitle: (range: Overview['range']) => string;
  legendAllowed: string;
  legendChecked: string;
  legendBlocked: string;
  attackLabel: string;
  chartSummary: (data: Overview) => string;
  attackSentence: (attack: AttackSummary, when: { day: string; start: string; end: string | null; detected: string | null }) => string;
  quietSentence: string;
  emptyChartTitle: string;
  emptyChartBody: string;
  recentTitle: string;
  viewAll: string;
  recentEmpty: string;
  recentColumns: { time: string; decision: string; reason: string };
  decision: { allow: string; challenge: string; block: string };
  reasonsTitle: string;
  reasonsNote: string;
  reasonsEmpty: string;
}

export const overviewCopy: OverviewCopy = {
  kpiAttempts: 'Checkout attempts',
  kpiBlocked: 'Bots blocked',
  kpiChallenged: 'Asked to prove they’re human',
  kpiFees: 'Card fees avoided',
  vsPrevious: (change, range) => `${change} vs. ${range === '24h' ? 'yesterday' : range === '7d' ? 'the week before' : 'the month before'}`,
  noComparison: 'Nothing earlier to compare with yet',
  blockedNote: 'Before any card was charged',
  challengedNote: (passed) => `${passed} passed and paid`,
  feesNote: (fee) => `Estimated at ${fee} each`,
  chartTitle: 'Checkout attempts',
  chartSubtitle: (range) => (range === '24h' ? 'Hourly, last 24 hours' : range === '7d' ? 'Daily, last 7 days' : 'Daily, last 30 days'),
  legendAllowed: 'Allowed',
  legendChecked: 'Checked',
  legendBlocked: 'Blocked',
  attackLabel: 'Attack',
  chartSummary: (data) =>
    `Checkout attempts over the ${data.range === '24h' ? 'last 24 hours' : data.range === '7d' ? 'last 7 days' : 'last 30 days'}: ${formatNumber(data.kpis.attempts)} in total, ${formatNumber(data.kpis.blocked)} blocked and ${formatNumber(data.kpis.challenged)} checked.${data.attackWindows.length ? ` ${data.attackWindows.length === 1 ? 'One attack is' : `${data.attackWindows.length} attacks are`} marked.` : ''}`,
  attackSentence: (attack, when) => {
    const stopped = formatNumber(attack.blocked);
    if (!attack.endedAt) return `Bots have been attacking your store since ${when.start} on ${when.day}. ${stopped} fake payments have been stopped so far.`;
    const spotted = when.detected ? `We spotted it in ${when.detected} and stopped` : 'We stopped';
    return `Bots attacked your store on ${when.day} between ${when.start} and ${when.end}. ${spotted} ${stopped} fake payments before any card was charged.`;
  },
  quietSentence: 'No attacks in this period.',
  emptyChartTitle: 'Nothing to show yet',
  emptyChartBody: 'Your first results appear here after your next few checkouts. Most stores see data within a day.',
  recentTitle: 'Recent decisions',
  viewAll: 'View all',
  recentEmpty: 'Decisions appear here as shoppers check out.',
  recentColumns: { time: 'Time', decision: 'Decision', reason: 'Main reason' },
  decision: { allow: 'Allowed', challenge: 'Checked', block: 'Blocked' },
  reasonsTitle: 'Why we stopped them',
  reasonsNote: 'Most bots show more than one of these signs.',
  reasonsEmpty: 'Nothing has needed stopping in this period.',
};

export interface OverviewViewProps {
  data: Overview;
  currency: string;
  timeZone?: string;
  locale?: string;
  /** Link to the full event log. */
  eventsHref: string;
  onEventsClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  /** Cards for the bottom row (protection from other stores, ways to pay, cleanup). They differ per app. */
  footerCards?: ReactNode;
  copy?: Partial<OverviewCopy>;
}

/**
 * The Overview: four headline numbers, checkout attempts over time, the latest decisions
 * and why attempts were stopped. Rendered by the plugin (from the store's own data) and
 * by the web app (from what the store reports).
 */
export function OverviewView({ data, currency, timeZone, locale = 'en-US', eventsHref, onEventsClick, footerCards, copy }: OverviewViewProps) {
  const text = { ...overviewCopy, ...copy };
  const { kpis } = data;
  const hasData = data.series.some((point) => point.allowed + point.challenged + point.blocked > 0);
  const attack = data.lastAttack;

  return (
    <>
      <KpiGrid>
        <KpiTile
          label={text.kpiAttempts}
          value={formatNumber(kpis.attempts, locale)}
          note={kpis.attemptsChange === null ? text.noComparison : text.vsPrevious(formatChange(kpis.attemptsChange), data.range)}
          spark={data.sparks.attempts}
        />
        <KpiTile label={text.kpiBlocked} value={formatNumber(kpis.blocked, locale)} note={text.blockedNote} spark={data.sparks.blocked} sparkTone="attack" />
        <KpiTile
          label={text.kpiChallenged}
          value={formatNumber(kpis.challenged, locale)}
          note={text.challengedNote(formatNumber(kpis.challengePassedPaid, locale))}
          spark={data.sparks.challenged}
        />
        <KpiTile
          label={text.kpiFees}
          value={formatMoney(kpis.feesAvoided, currency, locale)}
          note={text.feesNote(formatMoney(kpis.feePerAttempt, currency, locale, 2))}
          spark={data.sparks.feesAvoided}
          sparkTone="ok"
        />
      </KpiGrid>

      <Card as="section" className="flex flex-col gap-3.5">
        <CardHeader
          title={text.chartTitle}
          description={text.chartSubtitle(data.range)}
          actions={
            <>
              <LegendItem colour="var(--bm-chart-allowed)">{text.legendAllowed}</LegendItem>
              <LegendItem colour="var(--bm-chart-checked)">{text.legendChecked}</LegendItem>
              <LegendItem colour="var(--bm-chart-blocked)">{text.legendBlocked}</LegendItem>
            </>
          }
        />
        {hasData ? (
          <>
            <AttemptsChart
              data={data.series}
              bucket={data.range === '24h' ? 'hour' : 'day'}
              attackWindows={data.attackWindows}
              timeZone={timeZone}
              summary={text.chartSummary(data)}
              labels={{ allowed: text.legendAllowed, checked: text.legendChecked, blocked: text.legendBlocked, attack: text.attackLabel }}
            />
            <p className="text-13 leading-[1.5] text-muted">
              {attack
                ? text.attackSentence(attack, {
                    day: formatDay(attack.startedAt, timeZone),
                    start: formatTime(attack.startedAt, timeZone),
                    end: attack.endedAt ? formatTime(attack.endedAt, timeZone) : null,
                    detected: attack.detectedInSeconds === null ? null : formatDuration(attack.detectedInSeconds),
                  })
                : text.quietSentence}
            </p>
          </>
        ) : (
          <div className="flex h-[200px] items-center justify-center rounded-[8px] border border-dashed border-line">
            <EmptyState title={text.emptyChartTitle} className="py-4">
              {text.emptyChartBody}
            </EmptyState>
          </div>
        )}
      </Card>

      <section className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,440px),1fr))]">
        <Card padding="none" className="flex flex-col pb-1">
          <div className="flex items-baseline justify-between gap-3 px-[22px] pb-2.5 pt-[18px]">
            <h2 className="text-16 font-semibold">{text.recentTitle}</h2>
            <TextLink href={eventsHref} onClick={onEventsClick} className="text-13">
              {text.viewAll}
            </TextLink>
          </div>
          {data.recent.length ? (
            <RecentDecisions rows={data.recent} timeZone={timeZone} copy={text} />
          ) : (
            <EmptyState title={text.recentEmpty} className="py-8" />
          )}
        </Card>

        <Card className="flex flex-col gap-3.5 py-[18px]">
          <h2 className="text-16 font-semibold">{text.reasonsTitle}</h2>
          {data.reasons.length ? (
            <>
              <ul className="flex flex-col gap-3.5">
                {data.reasons.map((reason) => (
                  <li key={reason.code} className="grid grid-cols-[minmax(0,1fr)_44px] items-center gap-x-3 gap-y-1.5">
                    <span>{reason.label}</span>
                    <span className="text-right tabular-nums text-muted">{Math.round(reason.share * 100)}%</span>
                    <ShareBar share={reason.share} className="col-span-2" />
                  </li>
                ))}
              </ul>
              <p className="text-13 text-muted">{text.reasonsNote}</p>
            </>
          ) : (
            <p className="text-muted">{text.reasonsEmpty}</p>
          )}
        </Card>
      </section>

      {footerCards ? <section className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">{footerCards}</section> : null}
    </>
  );
}

function RecentDecisions({ rows, timeZone, copy }: { rows: EventRow[]; timeZone?: string; copy: OverviewCopy }) {
  return (
    <TableWrap minWidth={440}>
      <thead className="sr-only">
        <tr>
          <th scope="col">{copy.recentColumns.time}</th>
          <th scope="col">{copy.recentColumns.decision}</th>
          <th scope="col">{copy.recentColumns.reason}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <Tr key={row.id}>
            <Td className="whitespace-nowrap py-[11px] tabular-nums text-muted" title={formatDateTime(row.time, timeZone)}>
              {formatTime(row.time, timeZone)}
            </Td>
            <Td className="px-2 py-[11px]">
              <DecisionBadge decision={row.decision} labels={copy.decision} />
            </Td>
            <Td className="py-[11px] pl-2">{row.reason}</Td>
          </Tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

/** Text for the "Protection from other stores" card. */
export interface NetworkCardCopy {
  title: string;
  on: string;
  pro: string;
  off: string;
  offExpired: string;
  problem: string;
  onBody: (updated: string) => string;
  onBodyNeverSynced: string;
  blockedToday: string;
  freeBody: string;
  freePoints: string[];
  upgrade: string;
  trialNote: string;
  expiredBody: (date: string | null) => string;
  renew: string;
  enterKey: string;
  errorBody: string;
}

export const networkCardCopy: NetworkCardCopy = {
  title: 'Protection from other stores',
  on: 'On',
  pro: 'Pro',
  off: 'Off',
  offExpired: 'Off · Pro expired',
  problem: 'Not updating',
  onBody: (updated) => `Bots caught on other Brickmoat stores are blocked here automatically. Updated ${updated}.`,
  onBodyNeverSynced: 'Bots caught on other Brickmoat stores are blocked here automatically. The first update arrives within 5 minutes.',
  blockedToday: 'Blocked this way today',
  freeBody: 'Your checkout is protected. Pro adds one more layer: a bot caught on any Brickmoat store is blocked here before it tries a single card.',
  freePoints: ['Blocks bots caught on other stores', 'Report for Stripe or PayPal', 'Slack alerts and 90 days of history'],
  upgrade: 'Upgrade',
  trialNote: '14 days free, cancel any time',
  expiredBody: (date) => `Your Pro plan ended${date ? ` on ${date}` : ''}, so bots caught on other stores are no longer blocked here. Your free protection is still on.`,
  renew: 'Renew Pro',
  enterKey: 'Enter a new licence key',
  errorBody: 'Your Pro plan is active, but the list of bots from other stores has not updated recently. Brickmoat keeps trying; your own store’s protection is not affected.',
};

export interface NetworkCardProps {
  state: 'on' | 'off_free' | 'off_expired' | 'error';
  updatedAt?: string | null;
  blockedToday?: number;
  expiredAt?: string | null;
  upgradeHref: string;
  settingsHref: string;
  onUpgradeClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  onSettingsClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  copy?: Partial<NetworkCardCopy>;
  timeZone?: string;
}

/** "Protection from other stores": on (Pro), an upgrade offer (free), or a renew prompt (expired). */
export function NetworkCard({ state, updatedAt, blockedToday = 0, expiredAt, upgradeHref, settingsHref, onUpgradeClick, onSettingsClick, copy, timeZone }: NetworkCardProps) {
  const text = { ...networkCardCopy, ...copy };
  const head = (badge: ReactNode) => (
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-semibold">{text.title}</h3>
      {badge}
    </div>
  );

  if (state === 'on' || state === 'error') {
    return (
      <Card className="flex flex-col gap-2 py-[18px]" tone={state === 'error' ? 'attack' : 'default'}>
        {head(state === 'on' ? <Badge tone="ok">{text.on}</Badge> : <Badge tone="attack">{text.problem}</Badge>)}
        <p className="leading-[1.5] text-muted">{state === 'error' ? text.errorBody : updatedAt ? text.onBody(formatAgo(updatedAt)) : text.onBodyNeverSynced}</p>
        <div className="mt-1 flex justify-between border-t border-solid border-line-soft pt-2 text-13 text-muted">
          <span>{text.blockedToday}</span>
          <span className="font-semibold tabular-nums text-ink">{formatNumber(blockedToday)}</span>
        </div>
      </Card>
    );
  }

  if (state === 'off_expired') {
    return (
      <Card tone="attack" className="flex flex-col gap-3 py-[18px]">
        {head(<Badge tone="attack">{text.offExpired}</Badge>)}
        <p className="leading-[1.5] text-muted">{text.expiredBody(expiredAt ? formatDay(expiredAt, timeZone) : null)}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="primary" size="sm">
            <a href={upgradeHref} onClick={onUpgradeClick}>
              {text.renew}
            </a>
          </Button>
          <TextLink href={settingsHref} onClick={onSettingsClick} className="text-13 font-normal">
            {text.enterKey}
          </TextLink>
        </div>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-3 py-[18px]">
      {head(<Badge tone="accent">{text.pro}</Badge>)}
      <p className="leading-[1.5] text-muted">{text.freeBody}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="primary" size="sm">
          <a href={upgradeHref} onClick={onUpgradeClick}>
            {text.upgrade}
          </a>
        </Button>
        <span className="text-13 text-muted">{text.trialNote}</span>
      </div>
    </Card>
  );
}

/** A small titled card with one or two lines, for the Overview's bottom row. */
export function InfoCard({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-2 py-[18px]">
      <h3 className="font-semibold">{title}</h3>
      <div className="leading-[1.5] text-muted">{children}</div>
    </Card>
  );
}
