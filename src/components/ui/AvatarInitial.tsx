import { Platform, View } from 'react-native'

import { Text } from '@/components/ui/Text'
import { cn } from '@/lib/cn'

type Props = {
  name: string
  /** 원 지름 (px). 기본 48(마이), 피드에서는 30 */
  size?: number
  className?: string
}

/**
 * 닉네임 첫 글자를 원 안에 가운데 맞춘다.
 * Inter 메트릭·Android font padding 때문에 기본 Text 만으로는 어긋나므로
 * lineHeight=fontSize, includeFontPadding=false 로 맞춘다.
 */
export function AvatarInitial({ name, size = 48, className }: Props) {
  const initial = name.charAt(0).toUpperCase()
  const fontSize = size <= 30 ? 10 : 16

  return (
    <View
      className={cn('items-center justify-center rounded-full border border-ink bg-white', className)}
      style={{ width: size, height: size }}
    >
      <Text
        className="font-en-medium text-ink"
        style={{
          fontSize,
          lineHeight: fontSize,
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
