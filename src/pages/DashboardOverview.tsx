import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IconAlertTriangle, IconFlask, IconFlame, IconCircleCheck, IconPlus } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor } from '@/config/plan';
import type { Testeintraege } from '@/types/app';
import { formatDate, lookupKey } from '@/lib/formatters';
import { appLabel, tx } from '@/i18n';
import { gruss, namen, useClock } from '@/lib/polish';
import { Button } from '@/components/ui/button';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatCard, StatCardRow } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { ChartWidget, type ChartRow, type ChartSegment } from '@/components/widgets/ChartWidget';

const PRIO_RANK: Record<string, number> = { hoch: 0, mittel: 1, niedrig: 2 };

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { testeintraege } = data;
  const clock = useClock();
  const today = format(clock, 'yyyy-MM-dd');
  const [sel, setSel] = useState<ChartSegment<Testeintraege> | null>(null);
  const [onlyHigh, setOnlyHigh] = useState(false);

  // Next workflow step lives in the flow „Test abschliessen“ (it owns status/erfolgreich).
  const finishAction = (r: Testeintraege) =>
    lookupKey(r.fields.status) === 'abgeschlossen'
      ? null
      : flowActionFor('testeintraege', 'status', r.record_id, 'abgeschlossen');

  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type !== 'testeintraege') return undefined;
      const go = finishAction(top.record);
      return go ? { label: tx('Test abschließen'), onClick: go } : undefined;
    },
  });

  const rows = useMemo<ChartRow<Testeintraege>[]>(
    () => testeintraege.map(r => ({ id: `testeintraege:${r.record_id}`, data: r })),
    [testeintraege],
  );

  const isDone = (r: Testeintraege) => lookupKey(r.fields.status) === 'abgeschlossen';
  const open = testeintraege.filter(r => !isDone(r));
  const highOpen = open.filter(r => lookupKey(r.fields.prioritaet) === 'hoch');
  const overdue = open
    .filter(r => r.fields.testdatum && r.fields.testdatum.slice(0, 10) < today)
    .sort((a, b) => (a.fields.testdatum ?? '').localeCompare(b.fields.testdatum ?? ''));
  const upcoming = open
    .filter(r => r.fields.testdatum && r.fields.testdatum.slice(0, 10) >= today)
    .sort((a, b) => (a.fields.testdatum ?? '').localeCompare(b.fields.testdatum ?? ''));
  const done = testeintraege.filter(isDone);
  const successful = done.filter(r => r.fields.erfolgreich).length;

  const listBase = open
    .filter(r => (!sel || sel.test({ id: `testeintraege:${r.record_id}`, data: r })) && (!onlyHigh || lookupKey(r.fields.prioritaet) === 'hoch'))
    .sort((a, b) =>
      (PRIO_RANK[lookupKey(a.fields.prioritaet) ?? ''] ?? 3) - (PRIO_RANK[lookupKey(b.fields.prioritaet) ?? ''] ?? 3));
  // Selecting "abgeschlossen" in the chart shows those records instead of open ones.
  const listItems = sel && sel.key === 'abgeschlossen'
    ? done.filter(r => !onlyHigh || lookupKey(r.fields.prioritaet) === 'hoch')
    : listBase;

  const toItem = (r: Testeintraege) => {
    const go = finishAction(r);
    const prio = lookupKey(r.fields.prioritaet);
    return {
      id: r.record_id,
      title: r.fields.titel ?? '—',
      secondLine: (
        <>
          <span className={prio === 'hoch' ? 'font-medium text-destructive' : 'font-medium'}>
            {r.fields.status?.label ?? tx('Ohne Status')}
          </span>
          <span className="text-muted-foreground">
            {r.fields.prioritaet ? ` · ${r.fields.prioritaet.label}` : ''}
            {r.fields.testdatum ? ` · ${formatDate(r.fields.testdatum)}` : ''}
          </span>
        </>
      ),
      action: go ? { label: tx('Abschließen'), onClick: go } : undefined,
    };
  };
  const openDetail = (id: string) => {
    const rec = testeintraege.find(r => r.record_id === id);
    if (rec) crud.testeintraege.openDetail(rec);
  };

  const nextTest = upcoming[0];
  const contextLine = testeintraege.length === 0
    ? tx('Lege deinen ersten Testeintrag an.')
    : overdue.length > 0
      ? tx`${namen(overdue.map(r => r.fields.titel ?? ''))} ist überfällig.`
      : highOpen.length > 0
        ? tx`${namen(highOpen.map(r => r.fields.titel ?? ''))} hat hohe Priorität und ist noch offen.`
        : nextTest
          ? tx`Als Nächstes steht ${nextTest.fields.titel ?? ''} am ${formatDate(nextTest.fields.testdatum)} an.`
          : tx`Alle Tests sind erledigt — ${namen(done.map(r => r.fields.titel ?? ''))}.`;

  const createBtn = crud.testeintraege.canWrite && (
    <Button onClick={() => crud.testeintraege.openCreate({ status: 'offen' })}>
      <IconPlus size={16} className="shrink-0" />
      <span className="ml-1">{tx('Neuer Test')}</span>
    </Button>
  );

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
        <p className="text-sm text-muted-foreground">{contextLine}</p>
      </div>
      {createBtn}
    </div>
  );

  if (testeintraege.length === 0) {
    return (
      <div className="space-y-8">
        {header}
        <div className="flex flex-col items-center gap-3 rounded-[27px] bg-card p-10 text-center shadow-lg">
          <IconFlask size={48} className="text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{tx('Noch keine Tests erfasst.')}</p>
          {createBtn}
        </div>
        {crud.surfaces}
      </div>
    );
  }

  const heroGo = overdue[0] ? finishAction(overdue[0]) : null;

  return (
    <div className="space-y-8">
      {header}
      <DashboardGrid
        variant="split"
        hero={overdue.length > 0 && (
          <HeroBanner
            icon={<IconAlertTriangle size={18} />}
            action={heroGo
              ? { label: tx('Test abschließen'), onClick: heroGo }
              : { label: tx('Ansehen'), onClick: () => crud.testeintraege.openDetail(overdue[0]) }}
          >
            <b>{namen(overdue.map(r => r.fields.titel ?? ''))}</b>{' '}
            {tx`überfällig — Testdatum war ${formatDate(overdue[0].fields.testdatum)}.`}
          </HeroBanner>
        )}
        kpis={(
          <StatCardRow>
            <StatCard
              title={tx('Hohe Priorität offen')}
              value={highOpen.length}
              description={highOpen.length > 0 ? tx('Zuerst erledigen') : tx('Nichts Dringendes')}
              icon={<IconFlame size={18} className="text-muted-foreground" />}
              tone={highOpen.length > 0 ? 'warning' : 'default'}
              onClick={() => setOnlyHigh(v => !v)}
              active={onlyHigh}
            />
            <StatCard
              title={tx('Erfolgsquote')}
              value={done.length > 0 ? `${Math.round((successful / done.length) * 100)} %` : '—'}
              description={tx`${successful} von ${done.length} abgeschlossenen Tests erfolgreich`}
              icon={<IconCircleCheck size={18} className="text-muted-foreground" />}
              tone={done.length > 0 && successful === done.length ? 'success' : 'default'}
            />
          </StatCardRow>
        )}
        primary={(
          <ChartWidget<Testeintraege>
            title={tx('Tests nach Status')}
            rows={rows}
            dimension={{ kind: 'category', accessor: r => r.data.fields.status, label: tx('Status') }}
            interaction={{ mode: 'filter', selectedKey: sel?.key ?? null, onSelect: setSel }}
          />
        )}
        aside={(
          <>
            <WorkList
              title={sel ? tx`Tests: ${sel.label}` : tx('Offene Tests nach Priorität')}
              items={listItems.map(toItem)}
              onItemClick={openDetail}
              max={6}
              empty={{
                text: tx('Keine Tests in dieser Auswahl.'),
                action: crud.testeintraege.canWrite
                  ? { label: tx('Neuer Test'), onClick: () => crud.testeintraege.openCreate({ status: 'offen' }) }
                  : undefined,
              }}
            />
            <WorkList
              title={tx('Anstehende Testdaten')}
              items={upcoming.map(toItem)}
              onItemClick={openDetail}
              max={5}
              empty={{ text: tx('Keine Tests mit anstehendem Datum.') }}
            />
          </>
        )}
      />
      {crud.surfaces}
    </div>
  );
}

// parseISO kept for date math helpers elsewhere in the page.
void parseISO;
void appLabel;
