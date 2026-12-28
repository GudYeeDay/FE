import { useEffect, useRef, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

import type { Mission } from '@/features/mission/types'
import { MISSION_CARD_HEIGHT, MISSION_CARD_WIDTH, MissionCard } from './MissionCard'
import {
  FAN_OFFSET_X,
  FAN_OFFSET_Y,
  FAN_ROTATE_DEG,
  FAN_SCALE,
  type FanSnapshot,
} from './MissionFan'

/** 카드 중심 사이 간격. 카드(192)보다 좁아서 양옆 카드가 가운데 카드 뒤로 겹친다 (Figma 기준 129) */
const ITEM_INTERVAL = 129
/** 양옆 카드: 160/192 크기, 9도 기울기, 22px 아래 (Figma 측정값) */
const SIDE_SCALE = 160 / 192
const SIDE_ROTATE_DEG = 9
const SIDE_OFFSET_Y = 22
/** 양옆 카드가 기울고 내려가도 잘리지 않을 만큼만 여유 */
const CAROUSEL_HEIGHT = MISSION_CARD_HEIGHT + 27
const CARD_MARGIN_TOP = 8
/** 카드는 항목 가운데보다 이만큼 위에 있다. 펼침 화면의 카드 자리와 맞출 때 되돌린다 */
const CARD_CENTER_LIFT = (CAROUSEL_HEIGHT - MISSION_CARD_HEIGHT) / 2 - CARD_MARGIN_TOP
/** 고른 카드가 가운데로 오면서 커지는 시간 */
const SELECT_MS = 460
/** 캐러셀이 처음 그려지는 동안 움직임이 먼저 지나가 버리지 않게 두 프레임 기다린다 */
const SELECT_DELAY_MS = 34

type Props = {
  missions: Mission[]
  savedIds: ReadonlySet<number>
  onToggleSaved: (mission: Mission) => void
  onStart: (mission: Mission) => void
  /** 처음 가운데에 올 카드 (펼침 화면에서 탭한 카드) */
  initialIndex?: number
  /** 펼침 화면에서 막 골랐을 때만 준다. 그 자리에서 캐러셀 자리로 이어서 움직인다 */
  enterFrom?: FanSnapshot
}

/** 미션 카드를 좌우로 넘기는 캐러셀. 가운데 카드가 크고 양옆은 작게 기울어진다. */
export function MissionCarousel({
  missions,
  savedIds,
  onToggleSaved,
  onStart,
  initialIndex = 0,
  enterFrom,
}: Props) {
  const { width } = useWindowDimensions()
  const initialOffset = initialIndex * ITEM_INTERVAL
  const scrollX = useSharedValue(initialOffset)
  const reduceMotion = useReducedMotion()
  // 처음 그려질 때의 값만 쓴다
  const [from] = useState(reduceMotion ? undefined : enterFrom)
  /** 0: 펼침 화면의 자리, 1: 캐러셀의 자리 */
  const enter = useSharedValue(from ? 0 : 1)

  useEffect(() => {
    if (!from) return
    // 천천히 떠올라 빠르게 옮겨 가고 부드럽게 멈춘다
    enter.value = withDelay(
      SELECT_DELAY_MS,
      withTiming(1, { duration: SELECT_MS, easing: Easing.bezier(0.35, 0, 0.15, 1) }),
    )
  }, [enter, from])

  const listRef = useRef<Animated.ScrollView>(null)

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x
  })

  const sidePadding = (width - ITEM_INTERVAL) / 2

  return (
    <Animated.ScrollView
      ref={listRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={ITEM_INTERVAL}
      decelerationRate="fast"
      onScroll={onScroll}
      contentOffset={{ x: initialOffset, y: 0 }}
      scrollEventThrottle={16}
      style={{ height: CAROUSEL_HEIGHT, flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: sidePadding, alignItems: 'flex-start' }}
    >
      {missions.map((mission, index) => (
        <CarouselItem
          key={mission.id}
          index={index}
          count={missions.length}
          selected={index === initialIndex}
          scrollX={scrollX}
          enter={enter}
          from={from}
        >
          <MissionCard
            mission={mission}
            saved={savedIds.has(mission.id)}
            onToggleSaved={() => onToggleSaved(mission)}
            onStart={() => onStart(mission)}
            variant={index}
          />
        </CarouselItem>
      ))}
    </Animated.ScrollView>
  )
}

function CarouselItem({
  index,
  count,
  selected,
  scrollX,
  enter,
  from,
  children,
}: {
  index: number
  count: number
  selected: boolean
  scrollX: SharedValue<number>
  enter: SharedValue<number>
  from?: FanSnapshot
  children: React.ReactNode
}) {
  // 펼침 화면에서 이 카드가 있던 자리 (MissionFan 과 같은 계산)
  const fanPosition = index - (count - 1) / 2
  const spread = from?.spread ?? 1
  const fanX = fanPosition * FAN_OFFSET_X * spread
  const fanRotate = fanPosition * FAN_ROTATE_DEG * spread
  const fanScale = FAN_SCALE * (selected ? (from?.pressScale ?? 1) : 1)
  const fanY = Math.abs(fanPosition) * FAN_OFFSET_Y * spread + CARD_CENTER_LIFT * fanScale

  const style = useAnimatedStyle(() => {
    // 가운데로부터 몇 칸 떨어졌는지: 왼쪽 -1, 가운데 0, 오른쪽 +1
    const position = index - scrollX.value / ITEM_INTERVAL
    const distance = Math.abs(position)
    const p = enter.value
    const mix = (start: number, end: number) => start + (end - start) * p

    const opacity = interpolate(distance, [1, 2], [1, 0], Extrapolation.CLAMP)
    const y = interpolate(distance, [0, 1], [0, SIDE_OFFSET_Y], Extrapolation.CLAMP)
    const scale = interpolate(distance, [0, 1], [1, SIDE_SCALE], Extrapolation.CLAMP)
    const rotate = interpolate(
      position,
      [-1, 0, 1],
      [-SIDE_ROTATE_DEG, 0, SIDE_ROTATE_DEG],
      Extrapolation.CLAMP,
    )

    return {
      zIndex: Math.round(100 - distance * 10),
      opacity: Math.min(1, Math.max(0, mix(1, opacity))),
      transform: [
        // 가로 자리는 스크롤이 정하므로, 펼침 화면과의 차이만 더했다가 없앤다
        { translateX: (fanX - position * ITEM_INTERVAL) * (1 - p) },
        { translateY: mix(fanY, y) },
        { scale: mix(fanScale, scale) },
        { rotate: `${mix(fanRotate, rotate)}deg` },
      ],
    }
  })

  return (
    <Animated.View
      style={[{ width: ITEM_INTERVAL, height: CAROUSEL_HEIGHT, alignItems: 'center' }, style]}
    >
      <View style={{ width: MISSION_CARD_WIDTH, marginTop: CARD_MARGIN_TOP }}>{children}</View>
    </Animated.View>
  )
}
