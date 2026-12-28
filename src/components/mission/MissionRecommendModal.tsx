import { useCallback, useMemo, useState } from 'react'
import { ActivityIndicator, Alert, Modal, Pressable, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import Animated from 'react-native-reanimated'

import { Text } from '@/components/ui/Text'
import { BookmarkFilledIcon, RefreshIcon } from '@/components/icons'
import { Header } from '@/components/navigation/Header'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Toast } from '@/components/ui/Toast'
import { errorText } from '@/api/http'
import { useArchive } from '@/features/archive/api'
import {
  isAlreadyInProgress,
  useActiveMission,
  useRecommendedMissions,
  useStartMission,
  useToggleBookmark,
} from '@/features/mission/api'
import type { Mission } from '@/features/mission/types'
import { colors } from '@/theme'
import { MissionCarousel } from './MissionCarousel'
import { MissionFan, type FanSnapshot } from './MissionFan'
import { MissionStarted } from './MissionStarted'

/** Figma 오버레이 색 (Ink 70%) */
const DIM_COLOR = 'rgba(28, 28, 26, 0.7)'
/** 펼침 ↔ 선택 화면이 바뀌어도 카드 중심이 같은 자리에 오도록 카드 영역 높이를 고정 */
const CARD_AREA_HEIGHT = 330
/** 제목과 '다른 미션 보기'가 서로 바뀔 때 */
const FADE = { transitionProperty: 'opacity', transitionDuration: 220 } as const

/**
 * 미션 추천 흐름 (Figma 미션 추천 8개 프레임 + 프로토타입 연결)
 * 1. fan: "미션을 선택해보세요" + 가운데 겹쳐 있던 작은 카드 3장이 양옆으로 펼쳐짐
 * 2. focus: 카드를 누르면 그 카드가 큰 카드로 가운데 오고, 좌우로 넘기며 고름. "다른 미션 보기" 노출
 * 3. 시작하기 → 미션 상세(전체 제목·설명) → 확인 후 시작 / 이미 진행 중이면 시작 불가 모달
 */
type Step =
  | { type: 'fan' }
  // from: 펼침 화면에서 막 골랐을 때만 있다. 상세에서 돌아올 때는 움직임 없이 바로 보인다
  | { type: 'focus'; index: number; from?: FanSnapshot }
  | { type: 'detail'; mission: Mission; focusIndex: number }
  | { type: 'blocked' }
  | { type: 'started'; mission: Mission }

type Props = {
  visible: boolean
  onClose: () => void
}

export function MissionRecommendModal({ visible, onClose }: Props) {
  const router = useRouter()
  const [step, setStep] = useState<Step>({ type: 'fan' })
  const [toastKey, setToastKey] = useState<number | null>(null)
  const {
    data: missions,
    dataUpdatedAt,
    isPending,
    isFetching,
    isError,
    refetch,
  } = useRecommendedMissions(visible)
  const archive = useArchive().data
  const activeMission = useActiveMission().data
  const startMission = useStartMission()
  const toggleBookmark = useToggleBookmark()
  const savedIds = useMemo(
    () => new Set(archive?.filter((a) => a.status === 'saved').map((a) => a.missionId)),
    [archive],
  )

  // 닫을 때 다음에 열 때를 위해 처음 단계로 되돌린다
  const close = () => {
    setStep({ type: 'fan' })
    setToastKey(null)
    onClose()
  }

  const openDetail = (mission: Mission) => {
    const focusIndex = Math.max(
      0,
      (missions ?? []).findIndex((m) => m.id === mission.id),
    )
    setStep({ type: 'detail', mission, focusIndex })
  }

  const start = (mission: Mission) => {
    if (startMission.isPending) return
    // 한 번에 하나만 진행할 수 있다. 서버도 409 로 막는다
    if (activeMission) {
      setStep({ type: 'blocked' })
      return
    }
    startMission.mutate(mission.id, {
      onSuccess: () => setStep({ type: 'started', mission }),
      onError: (error) => {
        if (isAlreadyInProgress(error)) setStep({ type: 'blocked' })
        else Alert.alert('미션을 시작하지 못했어요', errorText(error))
      },
    })
  }

  const toggleSaved = (mission: Mission) => {
    if (toggleBookmark.isPending) return
    const saved = savedIds.has(mission.id)
    toggleBookmark.mutate(
      { missionId: mission.id, saved },
      {
        // Figma 주석: 북마크를 누르면 잠깐(3초) 팝업 노출. 저장할 때만 띄운다
        onSuccess: () => !saved && setToastKey(Date.now()),
        onError: (error) => Alert.alert('보관함에 저장하지 못했어요', errorText(error)),
      },
    )
  }

  const hideToast = useCallback(() => setToastKey(null), [])

  // 새 추천을 받으면 다시 펼침 화면부터
  const showOtherMissions = async () => {
    await refetch()
    setStep({ type: 'fan' })
  }

  if (step.type === 'started') {
    return (
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={close}
      >
        <MissionStarted title={step.mission.title} onGoHome={close} />
      </Modal>
    )
  }

  // 카드의 잘린 설명을 모두 읽고, 여기서 시작을 확정한다
  if (step.type === 'detail') {
    return (
      <Modal
        visible={visible}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setStep({ type: 'focus', index: step.focusIndex })}
      >
        <SafeAreaView className="flex-1 bg-white">
          <Header
            title="미션 상세"
            align="center"
            onBack={() => setStep({ type: 'focus', index: step.focusIndex })}
          />
          <View className="flex-1 px-5 pt-6">
            <Text className="font-ko-bold text-ko-20 text-ink">{step.mission.title}</Text>
            <Text className="mt-4 font-en text-en-14 text-[#AFAFAF]">
              {step.mission.description}
            </Text>
          </View>
          <View className="items-center px-[30px] pb-[38px]">
            <Button disabled={startMission.isPending} onPress={() => start(step.mission)}>
              이 미션으로 시작하기
            </Button>
          </View>
        </SafeAreaView>
      </Modal>
    )
  }

  const picking = step.type === 'fan' || step.type === 'focus'

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: DIM_COLOR }}>
        {/* 카드 바깥을 누르면 닫힘 */}
        <Pressable
          accessibilityLabel="닫기"
          className="absolute inset-0"
          onPress={picking ? close : undefined}
        />

        {step.type === 'blocked' ? (
          <Dialog
            title="이미 진행중인 미션이 있어요"
            message={
              '한 번에 하나씩만 진행할 수 있어요.\n지금 진행중인 미션을 먼저 완료하거나 그만둔 뒤에\n새로 시작해 주세요.'
            }
            cancelLabel="확인"
            confirmLabel="진행중인 미션 보기"
            onCancel={() => setStep({ type: 'fan' })}
            onConfirm={() => {
              close()
              router.push('/mission/active')
            }}
          />
        ) : (
          <View className="w-full items-center" pointerEvents="box-none">
            {/* 제목은 펼침 화면에서만. 자리는 유지해서 카드가 위아래로 튀지 않게 한다 */}
            <Animated.View
              style={[{ opacity: step.type === 'fan' ? 1 : 0 }, FADE]}
              accessibilityElementsHidden={step.type !== 'fan'}
              pointerEvents="none"
            >
              <Text className="mb-6 font-ko-bold text-ko-20 text-bg">미션을 선택해보세요</Text>
            </Animated.View>

            <View style={{ height: CARD_AREA_HEIGHT, width: '100%' }} className="justify-center">
              {isFetching || (isPending && !isError) ? (
                <ActivityIndicator color={colors.bg} />
              ) : isError || !missions || missions.length === 0 ? (
                <Text className="text-center font-ko text-ko-14 text-bg">
                  {isError ? '추천 미션을 불러오지 못했어요' : '지금은 추천할 미션이 없어요'}
                </Text>
              ) : step.type === 'fan' ? (
                <MissionFan
                  key={dataUpdatedAt}
                  missions={missions}
                  savedIds={savedIds}
                  onSelect={(index, from) => setStep({ type: 'focus', index, from })}
                />
              ) : (
                <MissionCarousel
                  missions={missions}
                  savedIds={savedIds}
                  onToggleSaved={toggleSaved}
                  onStart={openDetail}
                  initialIndex={step.index}
                  enterFrom={step.from}
                />
              )}
            </View>

            {/* "다른 미션 보기"는 카드를 고른 뒤(focus)에만 보인다 */}
            <Animated.View style={[{ opacity: step.type === 'focus' ? 1 : 0 }, FADE]}>
              <Pressable
                accessibilityRole="button"
                disabled={isFetching || step.type !== 'focus'}
                onPress={showOtherMissions}
                hitSlop={10}
                className="mt-2.5 flex-row items-end gap-1 active:opacity-70"
              >
                <RefreshIcon width={16} height={16} color={colors.bg} />
                <Text className="font-ko-medium text-ko-14 text-bg">다른 미션 보기</Text>
              </Pressable>
            </Animated.View>
          </View>
        )}

        <Toast
          toastKey={toastKey}
          message="보관함에 저장되었어요!"
          icon={<BookmarkFilledIcon width={24} height={24} color={colors.ink.DEFAULT} />}
          onHide={hideToast}
        />
      </View>
    </Modal>
  )
}
