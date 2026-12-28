import { useCallback, type ReactNode } from 'react'
import { Image, Pressable, useWindowDimensions, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useFocusEffect } from 'expo-router'
import Animated, {
  cancelAnimation,
  Easing,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated'

import { Text } from '@/components/ui/Text'
import { PlusIcon } from '@/components/icons'
import type { WeekDay } from '@/features/home/api'
import { cn } from '@/lib/cn'
import { colors } from '@/theme'

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const TILE_WIDTH = 90
const TILE_HEIGHT = 120
const TILE_GAP = 4
const SIDE_PADDING = 20
/** 홈에 들어온 뒤 잠깐 멈췄다가 오늘 칸까지 넘어가는 시간 */
const REVEAL_DELAY_MS = 450
const REVEAL_MS = 700

/** "2026-11-02" → [11, 2] */
function monthDay(iso: string) {
  const [, m, d] = iso.split('-').map(Number)
  return [m, d] as const
}

/** "2026-11-02" → "Nov 2" */
function formatDay(iso: string) {
  const [m, d] = monthDay(iso)
  return `${MONTHS[m - 1]} ${d}`
}

/** 기기 시간 기준 오늘 (YYYY-MM-DD) */
function todayIso() {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/**
 * 화면에 들어올 때 오늘의 + 칸이 가려져 있으면 띠를 넘겨서 보여 준다.
 * 칸이 화면 가운데에 오게 하되 띠의 양 끝은 넘지 않는다. 이미 다 보이면 움직이지 않고, 손을 대면 바로 멈춘다
 */
function useRevealTile(index: number, count: number) {
  const { width } = useWindowDimensions()
  const ref = useAnimatedRef<Animated.ScrollView>()
  /** 지금 스크롤 위치 */
  const offset = useSharedValue(0)
  /** 넘어가는 동안의 목표 위치. 움직이지 않을 때는 null */
  const reveal = useSharedValue<number | null>(null)

  useAnimatedReaction(
    () => reveal.get(),
    (x) => {
      if (x !== null) scrollTo(ref, x, 0, false)
    },
  )

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      offset.set(e.contentOffset.x)
    },
    onBeginDrag: () => {
      cancelAnimation(reveal)
      reveal.set(null)
    },
  })

  useFocusEffect(
    useCallback(() => {
      if (index < 0) return
      const left = SIDE_PADDING + index * (TILE_WIDTH + TILE_GAP)
      const from = offset.get()
      if (left >= from && left + TILE_WIDTH <= from + width) return

      const contentWidth = SIDE_PADDING * 2 + count * TILE_WIDTH + (count - 1) * TILE_GAP
      const centered = left + TILE_WIDTH / 2 - width / 2
      const target = Math.min(Math.max(centered, 0), Math.max(contentWidth - width, 0))

      reveal.set(from)
      reveal.set(
        withDelay(
          REVEAL_DELAY_MS,
          withTiming(target, { duration: REVEAL_MS, easing: Easing.inOut(Easing.cubic) }),
        ),
      )
      return () => {
        cancelAnimation(reveal)
        reveal.set(null)
      }
    }, [index, count, width, offset, reveal]),
  )

  return { ref, onScroll }
}

/**
 * Figma: 홈 이번 주 띠(Field 1·2·3). 월~일 7칸, 칸 90x120 간격 4, 양 끝만 둥글게.
 * - 사진 있는 날: 사진 + 아래로 어두워지는 그라데이션 + 흰 요일
 * - 사진 없는 오늘: 회색 칸 가운데 + (누르면 미션 시작)
 * - 사진 없는 나머지 날: 회색 칸에 월 / 일 / 요일
 * 오늘의 + 칸이 화면 밖이면 들어올 때 그쪽으로 넘어간다
 */
export function WeekStrip({
  week,
  onPressDay,
  onPressAdd,
  headerRight,
}: {
  week: WeekDay[]
  /** 사진이 있는 날을 누르면 (그날의 데일리 피드) */
  onPressDay?: (date: string) => void
  /** 오늘 칸의 + 를 누르면 */
  onPressAdd?: () => void
  /** 날짜 범위와 같은 줄 오른쪽에 두는 내용 (홈: '총 N 일 기록') */
  headerRight?: ReactNode
}) {
  const first = week[0]?.date
  const last = week[week.length - 1]?.date
  const today = todayIso()
  const { ref, onScroll } = useRevealTile(
    week.findIndex((day) => day.date === today && !day.photo),
    week.length,
  )

  return (
    <View>
      {/*
        Figma(홈 - 2차 변경 ver): 날짜 범위(en cap, 137~152)와 '총 N 일 기록'(num 12)이 한 줄, 띠는 날짜 아래 15 (167).
        시안에서는 기록 일수가 1.5 위에 있지만 같은 줄로 보이게 세로 가운데를 맞춘다.
        기록 일수는 늦게 나타나므로 줄 높이를 고정해서 아래 내용이 밀리지 않게 한다
      */}
      <View className="h-[17.6px] flex-row items-center justify-between pl-[20px] pr-[11px]">
        {first && last ? (
          <Text className="font-en-medium text-en-12 text-ink-soft">
            {formatDay(first)} - {formatDay(last)}
          </Text>
        ) : (
          <View />
        )}
        {headerRight}
      </View>
      <Animated.ScrollView
        ref={ref}
        onScroll={onScroll}
        scrollEventThrottle={16}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginTop: 13.7 }}
        contentContainerStyle={{ gap: TILE_GAP, paddingHorizontal: SIDE_PADDING }}
      >
        {week.map((day, i) => {
          const label = DAY_LABELS[i]
          const isToday = day.date === today
          const tileClass = cn(
            'overflow-hidden',
            i === 0 && 'rounded-l-[16px]',
            i === week.length - 1 && 'rounded-r-[16px]',
          )
          const size = { width: TILE_WIDTH, height: TILE_HEIGHT }

          if (day.photo) {
            return (
              <Pressable
                key={day.date}
                accessibilityRole="button"
                accessibilityLabel={`${label}, 기록 보기`}
                disabled={!onPressDay}
                onPress={() => onPressDay?.(day.date)}
                className={tileClass}
                style={size}
              >
                <Image
                  source={day.photo}
                  className="absolute inset-0 h-full w-full"
                  resizeMode="cover"
                />
                <LinearGradient
                  colors={['rgba(130,130,121,0)', 'rgba(28,28,26,0.4)']}
                  style={{ position: 'absolute', inset: 0 }}
                />
                <Text className="absolute bottom-[8px] w-full text-center font-en-medium text-en-14 text-white">
                  {label}
                </Text>
              </Pressable>
            )
          }

          if (isToday) {
            return (
              <Pressable
                key={day.date}
                accessibilityRole="button"
                accessibilityLabel={`${label}, 오늘 미션 시작하기`}
                disabled={!onPressAdd}
                onPress={onPressAdd}
                className={cn(tileClass, 'items-center justify-center bg-empty active:opacity-80')}
                style={size}
              >
                <PlusIcon width={24} height={24} color={colors.ink.DEFAULT} />
              </Pressable>
            )
          }

          const [m, d] = monthDay(day.date)
          return (
            <View
              key={day.date}
              accessible
              accessibilityLabel={`${MONTHS[m - 1]} ${d} ${label}, 기록 없음`}
              className={cn(tileClass, 'items-center justify-center bg-empty')}
              style={size}
            >
              <Text className="font-en-medium text-en-14 text-empty-text">{MONTHS[m - 1]}</Text>
              <Text className="mt-0.5 font-en-extrabold text-num-24 text-empty-text">{d}</Text>
              <Text className="mt-0.5 font-en-medium text-en-14 text-empty-text">{label}</Text>
            </View>
          )
        })}
      </Animated.ScrollView>
    </View>
  )
}
