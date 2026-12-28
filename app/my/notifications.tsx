import { View } from 'react-native'

import { Text } from '@/components/ui/Text'
import { FormScreen } from '@/components/auth/FormScreen'
import { Toggle } from '@/components/ui/Toggle'
import { cn } from '@/lib/cn'
import { myActions, useMyInfo, type NotificationSettings } from '@/features/my/store'

const ROWS: { key: keyof NotificationSettings; label: string; caption: string }[] = [
  { key: 'today', label: '오늘의 굳이', caption: '당일 기록이 없으면 저녁에 알려드려요' },
  { key: 'remind', label: '미션 리마인드', caption: '미션 시작 후 기록이 없으면 알려드려요' },
  { key: 'update', label: '서비스 업데이트 알림', caption: '새로운 기능과 공지를 알려드려요' },
]

/**
 * Figma: 알림 설정. 전체 알림은 아래 항목을 한 번에 켜고 끈다.
 * 서버 API 가 아직 없어 이 기기에서 앱을 켜 둔 동안만 유지된다
 */
export default function NotificationSettingScreen() {
  const { notifications } = useMyInfo()
  const allOn = ROWS.every((row) => notifications[row.key])

  return (
    <FormScreen title="알림 설정" contentClassName="gap-[32px] px-[20px] pb-8 pt-[24px]">
      <SettingRow
        label="전체 알림"
        value={allOn}
        onValueChange={(on) => myActions.setNotifications({ today: on, remind: on, update: on })}
      />
      {ROWS.map((row) => (
        <SettingRow
          key={row.key}
          label={row.label}
          caption={row.caption}
          value={notifications[row.key]}
          onValueChange={(on) => myActions.setNotifications({ [row.key]: on })}
        />
      ))}
    </FormScreen>
  )
}

function SettingRow({
  label,
  caption,
  value,
  onValueChange,
}: {
  label: string
  caption?: string
  value: boolean
  onValueChange: (value: boolean) => void
}) {
  return (
    // Figma: 전체 알림 아래 40, 나머지 항목 사이 32. 토글은 글자 묶음의 세로 가운데
    <View className={cn('flex-row items-center gap-[16px]', !caption && 'mb-[8px]')}>
      <View className="flex-1">
        <Text className={cn('text-ko-14 text-ink', caption ? 'font-ko' : 'font-ko-medium')}>
          {label}
        </Text>
        {caption ? (
          <Text className="mt-[4px] font-ko text-ko-12 text-ink-soft">{caption}</Text>
        ) : null}
      </View>
      <Toggle accessibilityLabel={label} value={value} onValueChange={onValueChange} />
    </View>
  )
}
