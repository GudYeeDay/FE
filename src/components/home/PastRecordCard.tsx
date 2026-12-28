import { Image, Pressable, View } from 'react-native'

import { Text } from '@/components/ui/Text'
import type { MissionRecord } from '@/features/record/types'
import { formatDotDate } from '@/lib/date'

export const PAST_RECORD_CARD_WIDTH = 215.04

/** Figma 지난 낭만들 카드 글자 (Noto Sans KR Regular) */
const TEXT_TRACKING = -0.3302
const META = 'font-ko text-[10px] leading-[11.298px] tracking-[-0.2208px]'

/**
 * Figma(홈 - 2차 변경 ver): 지난 낭만들 카드.
 * 사진 215.04x286.72 라운드 12 → 아래 12 → 글자 영역(높이 86.4, 좌우 10.271, 간격 12):
 * 제목 14 / 본문 12 Ink-soft 두 줄까지 말줄임(높이 28.244 상자 가운데) / 날짜·장소 10. 카드 아래 여백 5.135.
 */
export function PastRecordCard({
  record,
  onPress,
}: {
  record: MissionRecord
  onPress?: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${record.title}, ${formatDotDate(record.date)} 기록 보기`}
      onPress={onPress}
      className="active:opacity-80"
      style={{ width: PAST_RECORD_CARD_WIDTH, paddingBottom: 5.135 }}
    >
      <Image
        source={record.photo}
        className="w-full rounded-[12px]"
        style={{ height: 286.72 }}
        resizeMode="cover"
      />
      <View className="mt-[12px] gap-[12px]" style={{ height: 86.4, paddingHorizontal: 10.271 }}>
        <Text
          className="font-ko text-[14px] leading-[16.896px] text-ink"
          style={{ letterSpacing: TEXT_TRACKING }}
          numberOfLines={1}
        >
          {record.title}
        </Text>
        {/*
          Figma 주석: 길어지면 ... 으로 말 줄이기. 두 줄(33.792)이 28.244 상자 가운데에 놓여 위아래로 2.774 씩 넘친다.
          상자 높이를 28.244 로 주면 iOS 가 한 줄로 잘라서, 두 줄 높이를 주고 넘치는 만큼 음수 여백으로 뺀다.
          top 은 iOS 가 글자를 시안보다 아래에 그리는 만큼의 보정
        */}
        <View className="justify-center" style={{ height: 33.792, marginVertical: -2.774 }}>
          <Text
            className="top-[-1.8px] font-ko text-[12px] leading-[16.896px] text-ink-soft"
            style={{ letterSpacing: TEXT_TRACKING }}
            numberOfLines={2}
          >
            {record.body}
          </Text>
        </View>
        <View className="flex-row items-center" style={{ gap: 6.419 }}>
          <Text className={`${META} text-ink-soft`}>{formatDotDate(record.date)}</Text>
          {record.place ? (
            <>
              <Text className={`${META} text-ink-faint`}>•</Text>
              <Text className={`${META} shrink text-ink-soft`} numberOfLines={1}>
                {record.place}
              </Text>
            </>
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}
