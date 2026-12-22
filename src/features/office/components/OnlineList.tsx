import { useTranslation } from 'react-i18next'
import { Avatar } from '@/components/ui/Avatar'
import { cn } from '@/lib/utils/cn'
import type { Player, WorldModel } from '../types'

/** "Online · N" over the map: everyone in this office, where they are and whether they're available. */
export function OnlineList({ players, you, world }: { players: Player[]; you: string | null; world: WorldModel | undefined }) {
  const { t } = useTranslation(['office', 'common'])
  const rooms = new Map(world?.rooms.map((room) => [room.id, room.name]))
  // You, then raised hands (whoever was first on top), then everyone by name.
  const sorted = [...players].sort((a, b) => (a.id === you ? -1 : b.id === you ? 1 : (a.hand || Infinity) - (b.hand || Infinity) || a.name.localeCompare(b.name)))

  return (
    <section className="absolute start-4 top-4 w-56 rounded-xl bg-slate-900/80 p-3 text-white shadow-lg backdrop-blur" aria-labelledby="online-heading">
      <h2 id="online-heading" className="text-xs font-semibold">
        {t('online', { count: players.length })}
      </h2>
      <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto" data-testid="online-list">
        {sorted.map((player) => (
          <li key={player.id} className="flex items-center gap-2">
            <span className="relative">
              <Avatar name={player.name} className="size-7 text-[10px]" />
              <span
                className={cn(
                  'absolute -end-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-slate-900',
                  player.idle ? 'bg-amber-400' : player.status === 'busy' ? 'bg-red-500' : 'bg-green-500',
                )}
                aria-hidden="true"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium">
                {player.name}
                {player.id === you && <span className="text-white/60"> · {t('you')}</span>}
                {(player.role === 'admin' || player.role === 'mentor') && <span className="text-violet-300"> · {t(`common:home.roles.${player.role}`)}</span>}
                {player.role === 'guest' && player.id !== you && <span className="text-amber-300"> · {t('guest')}</span>}
              </span>
              <span className="block truncate text-[11px] text-white/60">
                {(player.room && rooms.get(player.room)) || t('hallway')} · {player.idle ? t('status.away') : t(`status.${player.status}`)}
              </span>
            </span>
            {!!player.hand && (
              <span role="img" aria-label={t('reactions.handUp')} title={t('reactions.handUp')} className="shrink-0 text-base">
                ✋
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
