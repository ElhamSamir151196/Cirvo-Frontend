import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrganizationKey } from '@/features/organization/hooks/useCurrentMembership'
import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { DriveState, Recording, UploadTarget } from '../types'

export const recordingKeys = {
  all: (org: string) => ['org', org, 'recordings'] as const,
  drive: (org: string) => ['org', org, 'drive'] as const,
}

const REFRESH_MS = 10_000

/** Recordings, newest first; refreshed while any of them isn't in Drive yet. */
export function useRecordings() {
  const org = useOrganizationKey()

  return useInfiniteQuery({
    queryKey: recordingKeys.all(org),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => (await apiClient.get<ApiResponse<Recording[]>>('/recordings', { params: { page: pageParam, per_page: 25 } })).data,
    getNextPageParam: (last) => {
      const pagination = last.meta?.pagination
      return pagination && pagination.current_page < pagination.last_page ? pagination.current_page + 1 : undefined
    },
    refetchInterval: (query) => (query.state.data?.pages.some((page) => page.data.some((item) => item.status !== 'uploaded' && !item.waiting_for_host)) ? REFRESH_MS : false),
  })
}

export function useDrive(enabled = true) {
  const org = useOrganizationKey()
  return useQuery({ queryKey: recordingKeys.drive(org), enabled, queryFn: async () => (await apiClient.get<ApiResponse<DriveState>>('/drive')).data.data })
}

/** Google's consent page for this organization. */
export const useConnectDrive = () => useMutation({ mutationFn: async () => (await apiClient.post<ApiResponse<{ url: string }>>('/drive/connect')).data.data.url })

function useDriveMutation<T>(mutationFn: (input: T) => Promise<DriveState>) {
  const org = useOrganizationKey()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn,
    onSuccess: (drive) => {
      queryClient.setQueryData(recordingKeys.drive(org), drive)
      void queryClient.invalidateQueries({ queryKey: recordingKeys.all(org) })
    },
  })
}

export const useFinishDriveConnection = () => useDriveMutation(async (input: { code: string; state: string }) => (await apiClient.post<ApiResponse<DriveState>>('/drive/callback', input)).data.data)

export const useChangeDriveFolder = () => useDriveMutation(async (folder: string) => (await apiClient.patch<ApiResponse<DriveState>>('/drive', { folder })).data.data)

export const useDisconnectDrive = () => useDriveMutation(async () => (await apiClient.delete<ApiResponse<DriveState>>('/drive')).data.data)

export interface UploadProgress {
  uploaded_bytes: number
  status?: 'uploading' | 'retrying' | 'failed'
  error?: string | null
}

/**
 * What the recorder and the uploader call. Each call names its organization: an upload goes on after you
 * switch to another one in the sidebar.
 */
export const recordingsApi = {
  start: async (organization: string, roomId: string, mimeType: string) =>
    (await apiClient.post<ApiResponse<Recording>>('/recordings', { room_id: roomId, mime_type: mimeType }, inside(organization))).data.data,
  finish: async (organization: string, id: string, input: { duration_seconds: number; size_bytes: number; participant_ids: string[] }) =>
    void (await apiClient.post(`/recordings/${id}/finish`, input, inside(organization))),
  progress: async (organization: string, id: string, input: UploadProgress) => void (await apiClient.patch(`/recordings/${id}/progress`, input, inside(organization))),
  // Opening an upload means several requests to Google: give it more time.
  upload: async (organization: string, id: string) =>
    (await apiClient.post<ApiResponse<UploadTarget>>(`/recordings/${id}/upload`, undefined, { ...inside(organization), timeout: 60_000 })).data.data,
}

export type RecordingsApi = typeof recordingsApi

const inside = (organization: string) => ({ headers: { 'X-Organization': organization } })
