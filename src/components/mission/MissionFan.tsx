import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

import type { Mission } from '@/features/mission/types'
import { MISSION_CARD_HEIGHT, MISSION_CARD_WIDTH, MissionCard } from './MissionCard'

/** Figma Card-S: Card-L 을 160/192 로 줄인 크기 */
export const FAN_SCALE = 160 / 192
/** 부채꼴 배치 (Figma 미션 추천 첫 화면 3:216): 양옆 카드는 가운데에서 ±129, 11 아래, ±9도 */
export const FAN_OFFSET_X = 129
export const FAN_OFFSET_Y = 11
export const FAN_ROTATE_DEG = 9
/** 가운데에 한 장처럼 겹쳐 나타나는 시간 → 잠깐 멈춤 → 양옆으로 펼쳐지는 시간 */
const APPEAR_MS = 260
const HOLD_MS = 140
const SPREAD_MS = 560
/** 나타날 때 시작 크기 (제 크기 대비) */
const APPEAR_FROM_SCALE = 0.9
/** 누르고 있는 동안의 크기 (제 크기 대비) */
const PRESSED_SCALE = 0.96

/** 카드를 고른 순간의 모습. 캐러셀이 여기서부터 이어서 움직인다 */
export type FanSnapshot = {
  /** 펼쳐진 정도. 0 이면 가운데 겹침, 1 이면 다 펼쳐짐 */
  spread: number
  /** 고른 카드가 눌려 있던 크기 */
  pressScale: number
}

type Props = {
  missions: Mission[]
  savedIds: ReadonlySet<number>
  onSelect: (index: number, from: FanSnapshot) => void
}

/**
 * 모든 카드가 가운데에 한 장처럼 겹쳐 나타난 뒤, 양옆으로 동시에 펼쳐져 부채꼴로 놓인다.
 * 카드를 누르면 그 카드를 고른 것으로 본다.
 */
export function MissionFan({ missions, savedIds, onSelect }: Props) {
  const reduceMotion = useReducedMotion()
  const appear = useSharedValue(reduceMotion ? 1 : 0)
  // 0 → 1 로 진행하면서 가운데에서 제자리로 펼쳐진다
  const spread = useSharedValue(reduceMotion ? 1 : 0)

  useEffect(() => {
    if (reduceMotion) return
    appear.value = withTiming(1, { duration: APPEAR_MS, easing: Easing.out(Easing.cubic) })
    spread.value = withDelay(
      APPEAR_MS + HOLD_MS,
      // 살짝 더 벌어졌다가 제자리로 돌아온다
      withTiming(1, { duration: SPREAD_MS, easing: Easing.out(Easing.back(1.2)) }),
    )
  }, [appear, spread, reduceMotion])

  // 카드마다 투명도를 주면 겹친 카드의 글자가 비쳐서, 묶음 전체를 한 장처럼 나타나게 한다
  const appearStyle = useAnimatedStyle(() => ({
    opacity: appear.value,
    transform: [{ scale: APPEAR_FROM_SCALE + (1 - APPEAR_FROM_SCALE) * appear.value }],
  }))

  return (
    <Animated.View
      style={[{ height: MISSION_CARD_HEIGHT * FAN_SCALE + 40, width: '100%' }, appearStyle]}
      className="items-center justify-center"
    >
      {missions.map((mission, index) => (
        <FanCard
          key={mission.id}
          index={index}
          count={missions.length}
          spread={spread}
          onSelect={(from) => onSelect(index, from)}
          accessibilityLabel={`${mission.title} 미션 고르기`}
        >
          <MissionCard
            mission={mission}
            saved={savedIds.has(mission.id)}
            variant={index}
            // 펼침 상태에서는 카드 전체가 "고르기" 버튼이라 안쪽 버튼은 동작하지 않는다
            onToggleSaved={() => {}}
            onStart={() => {}}
          />
        </FanCard>
      ))}
    </Animated.View>
  )
}

function FanCard({
  index,
  count,
  spread,
  onSelect,
  accessibilityLabel,
  children,
}: {
  index: number
  count: number
  spread: SharedValue<number>
  onSelect: (from: FanSnapshot) => void
  accessibilityLabel: string
  children: React.ReactNode
}) {
  const position = index - (count - 1) / 2 // -1, 0, 1
  const targetX = position * FAN_OFFSET_X
  const targetY = Math.abs(position) * FAN_OFFSET_Y
  const targetRotate = position * FAN_ROTATE_DEG

  const press = useSharedValue(1)

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: targetX * spread.value },
      { translateY: targetY * spread.value },
      { rotate: `${targetRotate * spread.value}deg` },
      { scale: FAN_SCALE * press.value },
    ],
  }))

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: MISSION_CARD_WIDTH,
          height: MISSION_CARD_HEIGHT,
          zIndex: index, // 오른쪽 카드가 위로 겹친다
        },
        style,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPressIn={() => {
          press.value = withTiming(PRESSED_SCALE, { duration: 90 })
        }}
        onPressOut={() => {
          press.value = withTiming(1, { duration: 140 })
        }}
        onPress={() => onSelect({ spread: spread.value, pressScale: press.value })}
        className="flex-1"
      >
        <View pointerEvents="none" className="flex-1">
          {children}
        </View>
      </Pressable>
    </Animated.View>
  )
}
