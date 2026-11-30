import { ReactNode } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { ResistanceSummaryDto, ResistanceSummaryPlayerDto } from '@/service/endpoints/games/types';
import { useResistanceSummary } from '@/service/endpoints/games/useResistanceSummary';
import { useTranslation } from 'react-i18next';
import { winRate } from './resistanceSummary';

type Props = {
  sessionId: string;
  open: boolean;
  onClose: () => void;
};

const Cell = ({ children, head = false }: { children: ReactNode; head?: boolean }) =>
  head ? (
    <th scope="col" className="px-2 py-1 text-right font-normal text-slate-400 whitespace-nowrap">
      {children}
    </th>
  ) : (
    <td className="px-2 py-1 text-right tabular-nums whitespace-nowrap">{children}</td>
  );

const Row = ({ player, showSwitched }: { player: ResistanceSummaryPlayerDto; showSwitched: boolean }) => (
  <tr className={player.isSeated ? '' : 'text-slate-400'}>
    <th scope="row" className="px-2 py-1 text-left font-normal max-w-40 truncate">
      {player.name}
    </th>
    <Cell>{player.games}</Cell>
    <Cell>{player.asResistance}</Cell>
    <Cell>{player.asSpy}</Cell>
    {showSwitched && <Cell>{player.switchedSides || '–'}</Cell>}
    <Cell>{winRate(player.winsAsResistance, player.endedAsResistance)}</Cell>
    <Cell>{winRate(player.winsAsSpy, player.endedAsSpy)}</Cell>
  </tr>
);

const SummaryTable = ({ summary }: { summary: ResistanceSummaryDto }): ReactNode => {
  const { t } = useTranslation();
  // Only a Defector changes sides, so the column shows up once somebody did
  const showSwitched = summary.players.some((player) => player.switchedSides > 0);

  return (
    <>
      <p>
        {t('resistance.summary.totals', {
          count: summary.gamesPlayed,
          resistance: summary.resistanceWins,
          spies: summary.spyWins,
        })}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              <Cell head>{t('resistance.summary.player')}</Cell>
              <Cell head>{t('resistance.summary.games')}</Cell>
              <Cell head>{t('resistance.summary.resistance')}</Cell>
              <Cell head>{t('resistance.summary.spy')}</Cell>
              {showSwitched && <Cell head>{t('resistance.summary.switched')}</Cell>}
              <Cell head>{t('resistance.summary.winResistance')}</Cell>
              <Cell head>{t('resistance.summary.winSpy')}</Cell>
            </tr>
          </thead>
          <tbody>
            {summary.players.map((player) => (
              <Row key={player.playerId} player={player} showSwitched={showSwitched} />
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-slate-400">{t('resistance.summary.hint')}</p>
    </>
  );
};

/**
 * What each player was over the games this lobby finished: how often they were dealt the resistance or a spy and how
 * often they won on each side. A game that was aborted or restarted before it ended is not counted, and the table holds
 * only what the game-over reveal showed everybody. Players who left the lobby stay in it, dimmed.
 */
export const ResistanceSummaryDialog = ({ sessionId, open, onClose }: Props): ReactNode => {
  const { t } = useTranslation();
  const { data: summary, error } = useResistanceSummary(sessionId, open);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="resistance-summary-title"
      // MUI's emotion styles are unlayered and beat Tailwind's layered utilities, hence the important modifier
      slotProps={{ paper: { className: 'bg-slate-800! text-slate-200!' } }}
    >
      <DialogTitle id="resistance-summary-title">{t('resistance.summary.title')}</DialogTitle>
      <DialogContent className="space-y-3">
        {error && <p className="text-amber-500">{t('resistance.summary.failed')}</p>}
        {!error && !summary && <p className="text-slate-400">{t('resistance.summary.loading')}</p>}
        {summary && summary.gamesPlayed === 0 && <p>{t('resistance.summary.empty')}</p>}
        {summary && summary.gamesPlayed > 0 && <SummaryTable summary={summary} />}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.close')}</Button>
      </DialogActions>
    </Dialog>
  );
};
