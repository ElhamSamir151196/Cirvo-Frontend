import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import type { Room } from '../types'
import { RoomIllustration } from './RoomIllustration'

/** One room of the Rooms grid: illustration, name, access badge, private members, actions. */
export function RoomCard({ room, workspace, onRules }: { room: Room; workspace: string; onRules: () => void }) {
  const { t } = useTranslation('rooms')
  const members = room.members ?? []

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <RoomIllustration color={room.color} />
      <div className="space-y-3 p-4">
        <div>
          <h2 className="font-semibold text-slate-900">{room.name}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {room.is_private ? (
              <Badge tone="danger">{t('access.private')}</Badge>
            ) : room.allow_guests ? (
              <Badge tone="warning">{t('access.guests')}</Badge>
            ) : (
              <Badge tone="success">{t('access.public')}</Badge>
            )}
            {room.is_private && <span>{t('membersCount', { count: members.length })}</span>}
            {members.length > 0 && (
              <span className="flex -space-x-1.5 rtl:space-x-reverse">
                {members.slice(0, 4).map((member) => (
                  <Avatar key={member.id} name={member.name} className="size-5 text-[9px] ring-2 ring-white" />
                ))}
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          {room.can_enter === false ? (
            <Button variant="outline" className="h-8 px-3 text-xs" disabled title={t('goToRoomLocked')}>
              {t('goToRoom')}
            </Button>
          ) : (
            <Link
              to={`/app/office?workspace=${encodeURIComponent(workspace)}&room=${encodeURIComponent(room.slug)}`}
              className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('goToRoom')}
            </Link>
          )}
          <Button variant="outline" className="h-8 px-3 text-xs" onClick={onRules}>
            {t('accessRules')}
          </Button>
        </div>
      </div>
    </article>
  )
}
