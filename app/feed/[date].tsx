import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  View,
  type LayoutChangeEvent,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'

import { Text } from '@/components/ui/Text'
import { errorText, remoteErrorText } from '@/api/http'
import { Header } from '@/components'
import { FeedItem, type AnchorRect } from '@/components/record/FeedItem'
import { FeedMenu } from '@/components/record/FeedMenu'
import { Dialog } from '@/components/ui/Dialog'
import { useCalendar } from '@/features/calendar/api'
import { useMyProfile } from '@/features/my/api'
import { useDailyFeed, useDailyFeeds, useDeleteRecord, useSetCoverRecord } from '@/features/record/api'
import type { MissionRecord } from '@/features/record/types'
import { colors } from '@/theme'

type FeedParams = {
  date: string
  from?: 'record' | 'calendar'
  year?: string
  month?: string
}

/**
 * Figma: 데일리 피드 / 피드 여러개인 경우 / 데일리 피드 - 캘린더.
 * 그날 남긴 기록을 위아래로 이어서 보여준다. 최근 기록이 위.
 * 캘린더에서 들어오면(from=calendar) 그달 기록이 있는 날을 이어 스크롤한다.
 * 대표 사진(캘린더에 나오는 사진)은 서버가 정한다. 기본은 그날 가장 최근 기록이고,
 * 대표가 아닌 기록의 "대표 사진" 버튼을 누르면 그 기록으로 바꾼다
 * 닫기: 기록 저장 직후에 열렸으면 홈으로, 그 밖에는 이전 화면(홈·캘린더)으로.
 */
export default function DailyFeedScreen() {
  const router = useRouter()
  const { date, from, year, month } = useLocalSearchParams<FeedParams>()
  const fromCalendar = from === 'calendar' && Boolean(year && month)
  const calendarMonths = useMemo(
    () =>
      fromCalendar && year && month
        ? [{ year: Number(year), month: Number(month) }]
        : [],
    [fromCalendar, year, month],
  )
  const calendar = useCalendar(calendarMonths)

  const monthDates = useMemo(() => {
    if (!fromCalendar || !year || !month) return date ? [date] : []
    const prefix = `${year}-${String(month).padStart(2, '0')}-`
    const dates = [...calendar.days.keys()]
      .filter((d) => d.startsWith(prefix))
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    // 탭한 날짜가 목록에 없으면(레이스) 맨 앞에 넣어 단건처럼 보이게 한다
    if (date && !dates.includes(date)) return [date, ...dates]
    return dates.length > 0 ? dates : date ? [date] : []
  }, [fromCalendar, year, month, calendar.days, date])

  const single = useDailyFeed(fromCalendar ? undefined : date)
  const multi = useDailyFeeds(fromCalendar ? monthDates : [])

  const daySections = useMemo(() => {
    if (!fromCalendar) {
      return date ? [{ date, records: single.data ?? [] }] : []
    }
    return monthDates.map((d, i) => ({
      date: d,
      records: multi[i]?.data ?? [],
    }))
  }, [fromCalendar, date, single.data, monthDates, multi])

  const allRecords = useMemo(
    () => daySections.flatMap((s) => s.records),
    [daySections],
  )

  const isPending = fromCalendar
    ? calendar.statuses[0]?.isPending ||
      multi.some((q) => q.isPending) ||
      (monthDates.length === 0 && !!calendar.statuses[0]?.isPending)
    : single.isPending
  const isError = fromCalendar
    ? calendar.statuses[0]?.isError || multi.some((q) => q.isError)
    : single.isError
  const error = fromCalendar
    ? (calendar.statuses[0]?.error ?? multi.find((q) => q.isError)?.error)
    : single.error

  const nickname = useMyProfile().data?.name ?? ''
  const deleteRecord = useDeleteRecord()
  const setCover = useSetCoverRecord()

  const changeCover = (record: MissionRecord) => {
    if (setCover.isPending) return
    setCover.mutate(record.id, {
      onError: (e) => Alert.alert('대표 사진을 바꾸지 못했어요', errorText(e)),
    })
  }

  const [menu, setMenu] = useState<{ record: MissionRecord; anchor: AnchorRect } | null>(null)
  const [deleting, setDeleting] = useState<MissionRecord | null>(null)

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const sectionY = useRef<Record<string, number>>({})
  const didScrollToDate = useRef(false)

  useEffect(() => {
    didScrollToDate.current = false
    sectionY.current = {}
  }, [date, fromCalendar])

  const tryScrollToDate = () => {
    if (!fromCalendar || !date || didScrollToDate.current) return
    const y = sectionY.current[date]
    if (y == null) return
    didScrollToDate.current = true
    scrollRef.current?.scrollTo({ y, animated: false })
  }

  const onSectionLayout = (sectionDate: string, e: LayoutChangeEvent) => {
    sectionY.current[sectionDate] = e.nativeEvent.layout.y
    tryScrollToDate()
  }

  const close = () => {
    if (from === 'record' || !router.canGoBack()) {
      router.dismissAll()
      router.navigate('/')
    } else {
      router.back()
    }
  }

  if (allRecords.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <Header title="" onBack={close} />
        <View className="flex-1 items-center justify-center">
          {isPending ? (
            <ActivityIndicator color={colors.ink.faint} />
          ) : (
            <Text className="font-ko text-ko-14 text-ink-soft">
              {isError ? remoteErrorText(error) : '이날 남긴 기록이 없어요'}
            </Text>
          )}
        </View>
      </SafeAreaView>
    )
  }

  const firstRecordId = allRecords[0]?.id

  return (
    <View className="flex-1 bg-white">
      <SafeAreaView edges={['top']} className="flex-1">
        <ScrollView
          ref={scrollRef}
          contentContainerClassName="gap-10 pt-4 pb-12"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => tryScrollToDate()}
        >
          {daySections.map((section) => {
            if (section.records.length === 0) return null
            return (
              <View
                key={section.date}
                className="gap-10"
                onLayout={(e) => onSectionLayout(section.date, e)}
              >
                {section.records.map((record) => (
                  <FeedItem
                    key={record.id}
                    record={record}
                    nickname={nickname}
                    isCover={record.isCover === true}
                    onPressCover={record.isCover ? undefined : () => changeCover(record)}
                    onPressMore={(anchor) => setMenu({ record, anchor })}
                    onClose={record.id === firstRecordId ? close : undefined}
                  />
                ))}
              </View>
            )
          })}
        </ScrollView>
      </SafeAreaView>

      <Modal
        visible={!!deleting}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setDeleting(null)}
      >
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ backgroundColor: 'rgba(28, 28, 26, 0.7)' }}
        >
          <Dialog
            showMark={false}
            title="이 기록을 삭제할까요?"
            message={'사진과 글을 포함한 기록이 완전히 삭제되어\n되돌릴 수 없어요'}
            cancelLabel="취소"
            confirmLabel="삭제하기"
            onCancel={() => setDeleting(null)}
            onConfirm={() => {
              if (!deleting || deleteRecord.isPending) return
              const remaining = allRecords.filter((r) => r.id !== deleting.id).length
              deleteRecord.mutate(deleting.id, {
                onSuccess: () => {
                  setDeleting(null)
                  if (remaining === 0) close()
                },
                onError: (e) => {
                  setDeleting(null)
                  Alert.alert('기록을 삭제하지 못했어요', errorText(e))
                },
              })
            }}
          />
        </View>
      </Modal>

      <FeedMenu
        anchor={menu?.anchor ?? null}
        onClose={() => setMenu(null)}
        onSaveImage={() => {
          const record = menu!.record
          setMenu(null)
          router.push({
            pathname: '/record/share',
            params: { id: record.id, date: record.date },
          })
        }}
        onEdit={() => {
          const record = menu!.record
          setMenu(null)
          router.push({
            pathname: '/record/new',
            params: { id: record.id, date: record.date },
          })
        }}
        onDelete={() => {
          setDeleting(menu!.record)
          setMenu(null)
        }}
      />
    </View>
  )
}
