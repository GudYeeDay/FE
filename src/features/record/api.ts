import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { File } from 'expo-file-system'

import { apiFetch, useSignedIn } from '@/api/http'
import type { ApiResponse, CompleteMissionResponse } from '@/api/types'
import { MISSION_KEYS } from '@/features/mission/api'

import type { MissionRecord, PickedPhoto, RecordInput } from './types'

export const toRecord = (r: CompleteMissionResponse): MissionRecord => ({
  id: r.completeMissionId,
  title: r.title,
  body: r.content ?? '',
  place: r.location ?? '',
  date: r.completeAt,
  photo: { uri: r.imageUrl },
  isCover: r.represent === true,
})

async function fetchDailyFeed(date: string): Promise<MissionRecord[]> {
  const res = await apiFetch<ApiResponse<CompleteMissionResponse[]>>(
    `/api/complete/dailyFeed?date=${date}`,
  )
  return (res.result ?? []).map(toRecord).sort((a, b) => b.id - a.id)
}

/** 기록이 바뀌면 함께 다시 불러올 화면들 */
const RECORD_KEYS = [['feed'], ['home'], ['calendar'], ['profile']] as const

function invalidateRecords(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all(RECORD_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
}

/** 그날 남긴 기록, 최근 것부터 */
export function useDailyFeed(date: string | undefined) {
  const signedIn = useSignedIn()
  return useQuery({
    queryKey: ['feed', date],
    enabled: signedIn && Boolean(date),
    queryFn: () => fetchDailyFeed(date!),
  })
}

/**
 * 여러 날짜의 데일리 피드를 한 번에 불러온다 (캘린더 → 월 피드).
 * 날짜별 캐시 키는 useDailyFeed 와 같아서 단건 진입과 공유된다.
 */
export function useDailyFeeds(dates: string[]) {
  const signedIn = useSignedIn()
  return useQueries({
    queries: dates.map((date) => ({
      queryKey: ['feed', date] as const,
      enabled: signedIn && Boolean(date),
      queryFn: () => fetchDailyFeed(date),
    })),
  })
}

/** 피드 캐시에서 기록 하나를 찾는다 (수정·이미지 저장 화면) */
export function useRecord(date: string | undefined, id: number | undefined) {
  const feed = useDailyFeed(date)
  return { ...feed, data: feed.data?.find((r) => r.id === id) }
}

/**
 * SDK 57 의 전역 fetch(expo/fetch)는 RN 식 { uri, name, type } 파트를 받지 않는다.
 * expo-file-system 의 File 은 Blob 을 구현해서 그대로 multipart 파트로 들어간다
 */
function photoPart(photo: PickedPhoto) {
  return new File(photo.uri)
}

/** 서버는 위치·본문을 쿼리 파라미터로, 사진을 multipart 로 받는다 */
function recordQuery(input: RecordInput) {
  const params = new URLSearchParams()
  if (input.place) params.set('location', input.place)
  params.set('content', input.body)
  return params.toString()
}

/**
 * 진행 중인 미션을 기록과 함께 완료한다.
 * 보관함에 없던 미션은 서버가 보관함에 저장하고, 홈 주간 사진도 서버가 그날 기록 사진으로 보여 준다
 */
export function useCreateRecord() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ userMissionId, input }: { userMissionId: number; input: RecordInput }) => {
      if (!input.photo) throw new Error('사진이 필요해요')
      const form = new FormData()
      form.append('image', photoPart(input.photo))
      const res = await apiFetch<ApiResponse<CompleteMissionResponse>>(
        `/api/complete/${userMissionId}?${recordQuery(input)}`,
        { method: 'POST', body: form },
      )

      return toRecord(res.result)
    },
    onSuccess: async () => {
      await invalidateRecords(queryClient)
      await Promise.all(MISSION_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
    },
  })
}

export function useUpdateRecord() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id: number; input: RecordInput }) => {
      const form = new FormData()
      if (input.photo) form.append('image', photoPart(input.photo))
      const res = await apiFetch<ApiResponse<CompleteMissionResponse>>(
        `/api/complete/${id}/update?${recordQuery(input)}`,
        { method: 'PUT', body: form },
      )
      return toRecord(res.result)
    },
    onSuccess: () => invalidateRecords(queryClient),
  })
}

/**
 * 그날의 대표 사진(캘린더에 나오는 사진)을 이 기록으로 바꾼다. 같은 날의 기존 대표는 서버가 해제한다.
 * 응답에 바뀐 기록이 없어서 피드·캘린더·홈을 다시 불러온다
 */
export function useSetCoverRecord() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<ApiResponse<string>>(`/api/complete/updateRepresent/${id}`, { method: 'PATCH' }),
    onSuccess: () => invalidateRecords(queryClient),
  })
}

export function useDeleteRecord() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<ApiResponse<number>>(`/api/complete/${id}/delete`, { method: 'DELETE' }),
    onSuccess: () => invalidateRecords(queryClient),
  })
}
