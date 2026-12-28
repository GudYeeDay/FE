import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'

import { apiFetch, useSignedIn } from '@/api/http'
import type { ApiResponse, CalendarResponse } from '@/api/types'
import { useMyProfile } from '@/features/my/api'

/** 캘린더 한 칸. 그날 가장 최근 기록의 사진 */
export type CalendarDay = {
  /** YYYY-MM-DD */
  date: string
  photo: { uri: string }
}

export type CalendarMonth = { year: number; month: number }

const pad = (n: number) => String(n).padStart(2, '0')

/** 가입한 달부터 이번 달까지. days 는 가입일을 1일째로 센 날수 (마이페이지 프로필) */
export function monthsSinceSignup(days: number, today = new Date()): CalendarMonth[] {
  const joined = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1))
  const months: CalendarMonth[] = []
  const last = today.getFullYear() * 12 + today.getMonth()
  for (let i = joined.getFullYear() * 12 + joined.getMonth(); i <= last; i++) {
    months.push({ year: Math.floor(i / 12), month: (i % 12) + 1 })
  }
  return months
}

async function fetchMonth({ year, month }: CalendarMonth): Promise<CalendarDay[]> {
  const { result } = await apiFetch<ApiResponse<CalendarResponse>>(
    `/api/calender?yearMonth=${year}-${pad(month)}`,
  )
  return (result?.calenderRecordResponseList ?? []).flatMap((r) => {
    const date = r.CompleteDate ?? r.completeDate
    const uri = r.ImageUrl ?? r.imageUrl
    return date && uri ? [{ date, photo: { uri } }] : []
  })
}

/** 한 달 불러오기 상태. 화면은 보고 있는 달만 기다리고, 실패하면 그 달만 다시 부른다 */
export type CalendarMonthStatus = {
  isPending: boolean
  isError: boolean
  error: unknown
  refetch: () => unknown
}

/** 달마다 따로 불러와서 날짜 → 칸으로 합친다. months 와 같은 순서로 달별 상태도 준다 */
export function useCalendar(months: CalendarMonth[]) {
  const signedIn = useSignedIn()
  return useQueries({
    queries: months.map((m) => ({
      queryKey: ['calendar', m.year, m.month],
      enabled: signedIn,
      queryFn: () => fetchMonth(m),
    })),
    combine: combineMonths,
  })
}

function combineMonths(
  results: {
    data?: CalendarDay[]
    isPending: boolean
    isError: boolean
    error: unknown
    refetch: () => unknown
  }[],
) {
  const days = new Map<string, CalendarDay>()
  for (const r of results) for (const day of r.data ?? []) days.set(day.date, day)
  const statuses: CalendarMonthStatus[] = results.map(({ isPending, isError, error, refetch }) => ({
    isPending,
    isError,
    error,
    refetch,
  }))
  return {
    days,
    statuses,
    /** 모든 달을 다 받았을 때만 true. 전체 기록 일수는 이때 보여준다 */
    isComplete: results.every((r) => !r.isPending && !r.isError),
  }
}

/** 그 달에 기록한 날 수 */
export function countRecordDays(days: ReadonlyMap<string, CalendarDay>, m: CalendarMonth) {
  const prefix = `${m.year}-${pad(m.month)}-`
  let count = 0
  for (const date of days.keys()) if (date.startsWith(prefix)) count++
  return count
}

/**
 * 가입 후 지금까지 기록한 날 수 (홈 '총 N 일 기록').
 * 서버에는 이번 달 값(monthlyCompletedDays)만 있어서 캘린더의 모든 달을 합친다. 캐시는 캘린더 화면과 공유한다.
 * 일부 달만 받은 숫자가 늘어나 보이지 않게, 다 받기 전에는 undefined
 */
export function useTotalRecordDays(): number | undefined {
  const profile = useMyProfile().data
  const months = useMemo(() => (profile ? monthsSinceSignup(profile.date) : []), [profile])
  const { days, isComplete } = useCalendar(months)
  return profile && isComplete ? days.size : undefined
}
