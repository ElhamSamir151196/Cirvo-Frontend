import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { Room, RoomColor, RoomRules, RoomType, Workspace } from '../types'

const keys = {
  workspaces: (org: string) => ['org', org, 'workspaces'] as const,
  rooms: (org: string, workspace: string) => ['org', org, 'workspaces', workspace, 'rooms'] as const,
}

export function useWorkspaces() {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.workspaces(org),
    queryFn: async () => (await apiClient.get<ApiResponse<Workspace[]>>('/workspaces')).data.data,
  })
}

export function useRooms(workspace: string | undefined) {
  const org = useOrganizationKey()

  return useQuery({
    queryKey: keys.rooms(org, workspace ?? ''),
    enabled: !!workspace,
    queryFn: async () => (await apiClient.get<ApiResponse<Room[]>>(`/workspaces/${workspace}/rooms`)).data.data,
  })
}

/** Room mutations refresh the workspace's rooms and the workspace list (room counters). */
function useRoomMutation<TInput, TResult>(request: (input: TInput) => Promise<ApiResponse<TResult>>) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: request,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.workspaces(org) }),
  })
}

export interface NewRoom {
  name: string
  type?: RoomType
  color?: RoomColor
  is_private?: boolean
  allow_guests?: boolean
}

export const useCreateRoom = (workspace: string) =>
  useRoomMutation(async (body: NewRoom) => (await apiClient.post<ApiResponse<Room>>(`/workspaces/${workspace}/rooms`, body)).data)

export const useSetRoomType = (workspace: string) =>
  useRoomMutation(async ({ room, type }: { room: string; type: RoomType }) =>
    (await apiClient.patch<ApiResponse<Room>>(`/workspaces/${workspace}/rooms/${room}`, { type })).data,
  )

export const useSaveRoomRules = (workspace: string) =>
  useRoomMutation(async ({ room, rules }: { room: string; rules: RoomRules }) =>
    (await apiClient.put<ApiResponse<Room>>(`/workspaces/${workspace}/rooms/${room}/rules`, rules)).data,
  )

export const useSyncRoomMembers = (workspace: string) =>
  useRoomMutation(async ({ room, userIds }: { room: string; userIds: string[] }) =>
    (await apiClient.put<ApiResponse<Room>>(`/workspaces/${workspace}/rooms/${room}/members`, { user_ids: userIds })).data,
  )

export const useDeleteRoom = (workspace: string) =>
  useRoomMutation(async (room: string) => (await apiClient.delete<ApiResponse<null>>(`/workspaces/${workspace}/rooms/${room}`)).data)
