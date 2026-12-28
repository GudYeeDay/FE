import { Platform, View } from 'react-native'

import { Text } from '@/components/ui/Text'
import { cn } from '@/lib/cn'

type Props = {
  name: string
  /** 원 지름 (px). 기본 48(마이), 피드에서는 30 */
  size?: number
  className?: string
}

/** 한글(자모·음절)이면 Inter 에 글리프가 없으므로 NotoSansKR 로 그린다 */
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/

/**
 * 폰트별 기본 줄 높이(ascent+descent) / 글자 크기 비율.
 * NotoSansKR 1.448, Inter 1.21 — 이보다 작게 잡으면 iOS 가 글자 위아래를 잘라낸다.
 */
const LINE_HEIGHT_RATIO = { ko: 1.45, en: 1.25 } as const

/**
 * 닉네임 첫 글자를 원 안에 가운데 맞춘다.
 * 줄 높이를 폰트 기본 높이만큼 주고, 세로 가운데는 바깥 View 의 flex 로 맞춘다.
 * (lineHeight=fontSize 로 줄이면 한글이 잘리므로 줄이지 않는다)
 */
export function AvatarInitial({ name, size = 48, className }: Props) {
  // 이모지처럼 두 코드 유닛인 글자도 반쪽으로 잘리지 않게 코드 포인트 단위로 자른다
  const initial = (Array.from(name.trim())[0] ?? '').toUpperCase()
  const isKorean = HANGUL.test(initial)
  const fontSize = size <= 30 ? 10 : 16
  const lineHeight = Math.ceil(fontSize * LINE_HEIGHT_RATIO[isKorean ? 'ko' : 'en'])

  return (
    <View
      className={cn('items-center justify-center rounded-full border border-ink bg-white', className)}
      style={{ width: size, height: size }}
    >
      <Text
        className={cn(isKorean ? 'font-ko-medium' : 'font-en-medium', 'text-ink')}
        numberOfLines={1}
        style={{
          fontSize,
          lineHeight,
          includeFontPadding: false,
          textAlign: 'center',
          ...(Platform.OS === 'android' ? { textAlignVertical: 'center' as const } : null),
        }}
      >
        {initial}
      </Text>
    </View>
  )
}
