import { Pressable, View } from 'react-native'

import { Text } from '@/components/ui/Text'
import { ChevronRightIcon, FaviconMarkIcon } from '@/components/icons'
import type { Mission } from '@/features/mission/types'
import { colors } from '@/theme'

/** Figma(1차 QA): 홈 하단에 떠 있는 "진행중인 굳이" 배너. 라운드 12, 파비콘 30px. 진행 중인 미션이 있을 때만 보인다. */
export function ActiveMissionBanner({
  mission,
  onPress,
}: {
  mission: Mission
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`진행중인 굳이, ${mission.title}`}
      onPress={onPress}
      className="w-[315px] max-w-full flex-row items-center gap-[18px] rounded-[12px] bg-white px-4 py-2 active:opacity-90"
      style={{
        shadowColor: '#000',
        shadowOffset: { width: 4, height: 8 },
        shadowOpacity: 0.35,
        shadowRadius: 20,
        elevation: 12,
      }}
    >
      <FaviconMarkIcon width={30} height={30} />
      <View className="flex-1">
        <Text className="font-ko text-ko-10 text-black">
          진행중인 굳이
        </Text>
        <Text className="font-ko-medium text-ko-14 text-black" numberOfLines={1}>
          {mission.title}
        </Text>
      </View>
      <ChevronRightIcon width={24} height={24} color={colors.ink.DEFAULT} />
    </Pressable>
  )
}
