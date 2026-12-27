import { useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'

import { Text } from '@/components/ui/Text'
import { ActiveMissionBanner } from '@/components/home/ActiveMissionBanner'
import { MissionRecommendModal } from '@/components/mission/MissionRecommendModal'
import { PastRecordCard } from '@/components/home/PastRecordCard'
import { WeekStrip } from '@/components/home/WeekStrip'
import { BellIcon } from '@/components/icons'
import { remoteErrorText } from '@/api/http'
import { useHomeSummary } from '@/features/home/api'
import { useActiveMission } from '@/features/mission/api'
import { colors } from '@/theme'

/** 진행중 배너(높이 약 56 + 화면 아래에서 24)에 가리지 않도록 스크롤 끝에 두는 여백 */
const BANNER_SPACE = 104

/** Figma: 홈 */
export default function HomeScreen() {
  const router = useRouter()
  const { data, isPending, isError, error, refetch } = useHomeSummary()
  const activeMission = useActiveMission().data
  const hasNewNotification = data?.hasUnreadNotification ?? false
  const [recommendOpen, setRecommendOpen] = useState(false)

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-white">
      {/*
        Figma 주석은 "홈화면 스크롤 없음" 이지만, 지난 낭만들 카드(사진 299)까지 넣으면 작은 기기에서 아래가 잘려서
        세로 스크롤을 둔다. 큰 기기에서는 내용이 화면에 다 들어가 스크롤되지 않는다.
        진행중 배너가 떠 있으면 마지막 내용이 배너에 가리지 않게 그만큼 아래 여백을 더 준다.
      */}
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: activeMission ? BANNER_SPACE : 24 }}
      >
        {/* 인사 + 기록 일수 */}
        <View className="flex-row items-start justify-between px-5 pt-3.5">
          <View>
            <Text className="font-ko text-ko-12 text-ink">{data?.name ?? ''} 님의 굳이데이</Text>
            <Text className="font-ko-bold text-ko-20 text-ink">낭만을 기록해보세요</Text>
          </View>
          <View className="items-end">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={hasNewNotification ? '알림, 새 알림 있음' : '알림'}
              hitSlop={10}
              onPress={() => router.push('/notifications')}
            >
              <BellIcon width={16} height={16} color={colors.ink.DEFAULT} />
              {/* Figma: 새 알림이 있으면 종 오른쪽 위 빨간 점 */}
              {hasNewNotification ? (
                <View className="absolute -right-1 -top-px h-[3px] w-[3px] rounded-full bg-main" />
              ) : null}
            </Pressable>
            <View className="mt-2.5 flex-row gap-1">
              <Text className="font-en-medium text-num-12 text-main">
                {data?.recordDays ?? 0}
              </Text>
              <Text className="font-en-medium text-num-12 text-ink">일 기록</Text>
            </View>
          </View>
        </View>

        {isError ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => refetch()}
            className="h-80 items-center justify-center"
          >
            <Text className="font-ko text-ko-14 text-ink-soft">{remoteErrorText(error)}</Text>
            <Text className="mt-2 font-ko text-ko-12 text-ink-faint">눌러서 다시 불러오기</Text>
          </Pressable>
        ) : isPending || !data ? (
          <View className="h-80 items-center justify-center">
            <ActivityIndicator color={colors.ink.faint} />
          </View>
        ) : (
          <>
            <View className="mt-4">
              {/* Figma 주석: 주별 사진·지난 낭만들 사진을 누르면 그날의 데일리 피드로 이동 */}
              <WeekStrip
                week={data.week}
                onPressDay={(date) => router.push(`/feed/${date}`)}
                // 탭바 가운데 버튼과 같다: 진행 중인 미션이 있으면 그 화면, 없으면 미션 추천
                onPressAdd={() =>
                  activeMission ? router.push('/mission/active') : setRecommendOpen(true)
                }
              />
            </View>

            <View className="mt-5 px-5">
              <Text className="font-ko-bold text-ko-18 text-ink">
                지난 낭만들
              </Text>
              <Text className="mt-0.5 font-en-medium text-en-12 text-ink-soft">
                그동안 쌓아온 기록을 다시 돌아보세요
              </Text>
            </View>
            {data.pastRecords.length === 0 ? (
              <Text className="mt-[18px] px-5 font-ko text-ko-12 text-ink-faint">
                지난주까지 남긴 기록이 여기에 보여요
              </Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mt-[18px]"
                contentContainerClassName="gap-2 px-5"
              >
                {data.pastRecords.map((record) => (
                  <PastRecordCard
                    key={record.id}
                    record={record}
                    onPress={() => router.push(`/feed/${record.date}`)}
                  />
                ))}
              </ScrollView>
            )}
          </>
        )}
      </ScrollView>

      {activeMission ? (
        <View className="absolute bottom-6 w-full items-center px-5" pointerEvents="box-none">
          <ActiveMissionBanner
            mission={activeMission}
            onPress={() => router.push('/mission/active')}
          />
        </View>
      ) : null}

      <MissionRecommendModal visible={recommendOpen} onClose={() => setRecommendOpen(false)} />
    </SafeAreaView>
  )
}
