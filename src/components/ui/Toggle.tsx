import { useEffect } from 'react'
import { Pressable } from 'react-native'
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'

import { colors } from '@/theme'

/** Figma toggle(3:1141): 트랙 39x24, 손잡이 21.4x21.7. 꺼짐 1.15 → 켜짐 16.44 */
const TRACK_WIDTH = 39
const TRACK_HEIGHT = 24
const KNOB_WIDTH = 21.412
const KNOB_HEIGHT = 21.677
const KNOB_LEFT_OFF = 1.147
const KNOB_LEFT_ON = 16.441
const TRACK_OFF = '#E7E7E7'

type Props = {
  value: boolean
  onValueChange: (value: boolean) => void
  accessibilityLabel: string
}

/** iOS 기본 Switch 는 크기를 바꿀 수 없어서 시안 크기로 직접 그린다 */
export function Toggle({ value, onValueChange, accessibilityLabel }: Props) {
  const progress = useSharedValue(value ? 1 : 0)

  useEffect(() => {
    progress.value = withTiming(value ? 1 : 0, { duration: 180 })
  }, [progress, value])

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [TRACK_OFF, colors.main.DEFAULT]),
  }))
  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: KNOB_LEFT_OFF + (KNOB_LEFT_ON - KNOB_LEFT_OFF) * progress.value }],
  }))

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      hitSlop={10}
      onPress={() => onValueChange(!value)}
    >
      <Animated.View
        style={[
          {
            width: TRACK_WIDTH,
            height: TRACK_HEIGHT,
            borderRadius: TRACK_HEIGHT / 2,
            justifyContent: 'center',
          },
          trackStyle,
        ]}
      >
        <Animated.View
          style={[
            {
              width: KNOB_WIDTH,
              height: KNOB_HEIGHT,
              borderRadius: KNOB_HEIGHT / 2,
              backgroundColor: colors.white,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.3,
              shadowRadius: 1,
              elevation: 2,
            },
            knobStyle,
          ]}
        />
      </Animated.View>
    </Pressable>
  )
}
