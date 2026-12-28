import { useRef, useState } from 'react'
import { ActivityIndicator, Alert, Image, Pressable, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'

import { Text, TextInput } from '@/components/ui/Text'
import { Button, Header } from '@/components'
import { FormScreen } from '@/components/auth/FormScreen'
import { LocationIcon, PlusLineIcon } from '@/components/icons'
import {
  PHOTO_FRAME_HEIGHT,
  PHOTO_FRAME_WIDTH,
  CropDimOverlay,
  PhotoCropFrame,
  type PhotoCropHandle,
  type WindowRect,
} from '@/components/record/PhotoCropFrame'
import { LocationSheet } from '@/components/record/LocationSheet'
import { TitleBar } from '@/components/ui/TitleBar'
import { errorText } from '@/api/http'
import { useActiveMission } from '@/features/mission/api'
import { useCreateRecord, useRecord, useUpdateRecord } from '@/features/record/api'
import type { MissionRecord, PickedPhoto } from '@/features/record/types'
import { formatSpacedDate, todayISO } from '@/lib/date'
import { colors } from '@/theme'

/** 서버 제한은 500자. Figma 기준 300자로 둔다 */
const BODY_MAX = 300

/**
 * Figma: 미션 완료 기록 (빈 상태 / 사진 있음 / 활성), 수정.
 * 진행 중인 미션을 기록하고, ?id=&date= 가 있으면 그 기록을 수정한다.
 * 사진과 글이 있어야 저장할 수 있고 위치는 선택이다.
 */
export default function RecordFormScreen() {
  const { id, date } = useLocalSearchParams<{ id?: string; date?: string }>()
  const active = useActiveMission()
  const editing = useRecord(date, id ? Number(id) : undefined)

  const loading = id ? editing.isPending : active.isPending
  const missionTitle = id ? editing.data?.title : active.data?.title

  if (!missionTitle) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <Header title={id ? '미션 수정' : '미션 기록'} align="center" />
        <View className="flex-1 items-center justify-center">
          {loading ? (
            <ActivityIndicator color={colors.ink.faint} />
          ) : (
            <Text className="font-ko text-ko-14 text-ink-soft">
              {id ? '기록을 찾을 수 없어요' : '기록할 미션이 없어요'}
            </Text>
          )}
        </View>
      </SafeAreaView>
    )
  }

  // 불러온 뒤에 폼을 그려야 수정할 값이 초기값으로 들어간다
  return (
    <RecordForm
      key={editing.data?.id ?? 'new'}
      title={missionTitle}
      editing={id ? editing.data : undefined}
      userMissionId={active.data?.userMissionId}
    />
  )
}

function RecordForm({
  title: missionTitle,
  editing,
  userMissionId,
}: {
  title: string
  editing?: MissionRecord
  userMissionId?: number
}) {
  const router = useRouter()
  const create = useCreateRecord()
  const update = useUpdateRecord()
  const cropRef = useRef<PhotoCropHandle | null>(null)

  /** 새로 고른 사진. 수정할 때 안 바꾸면 기존 사진을 보여준다 */
  const [picked, setPicked] = useState<PickedPhoto | null>(null)
  const [body, setBody] = useState(editing?.body ?? '')
  const [place, setPlace] = useState(editing?.place ?? '')
  const [locationOpen, setLocationOpen] = useState(false)
  /** 사진 위치를 조절하는 동안 프레임의 화면 좌표. 있으면 나머지 화면을 어둡게 한다 */
  const [adjustRect, setAdjustRect] = useState<WindowRect | null>(null)

  // Figma 주석: 미션 정보와 날짜는 자동으로 불러온다
  const existingPhoto = editing?.photo ?? null
  const date = editing?.date ?? todayISO()
  const saving = create.isPending || update.isPending
  const canSubmit = !!(picked || existingPhoto) && body.trim().length > 0 && !saving

  const pickPhoto = async () => {
    // iOS 기본 편집은 정사각형만 지원해서 끄고, 앱의 3:4 프레임에서 위치와 배율을 고르게 한다
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    })
    if (!result.canceled) {
      const asset = result.assets[0]
      setPicked({ uri: asset.uri })
    }
  }

  const onError = (error: unknown) => Alert.alert('기록을 저장하지 못했어요', errorText(error))

  const submit = async () => {
    let photoToUpload: PickedPhoto | undefined
    // 새로 고른 사진만 3:4 로 잘라 올린다. 기존 사진을 유지하면 다시 자르지 않는다
    if (picked) {
      try {
        photoToUpload = cropRef.current ? await cropRef.current.crop() : { uri: picked.uri }
      } catch {
        Alert.alert('사진을 자르지 못했어요', '잠시 후 다시 시도해 주세요.')
        return
      }
    }

    const input = { body: body.trim(), place: place.trim(), photo: photoToUpload }
    if (editing) {
      update.mutate({ id: editing.id, input }, { onSuccess: () => router.back(), onError })
      return
    }
    if (userMissionId === undefined || !photoToUpload) return
    create.mutate(
      { userMissionId, input: { ...input, photo: photoToUpload } },
      {
        // Figma 프로토타입: 기록 저장 → 그날의 데일리 피드
        // 피드만 바꿔 끼우면 끝난 미션 화면이 밑에 남아서, 밀어서 뒤로 갈 때 그 화면이 나온다.
        // 쌓인 화면을 모두 걷고 홈을 깐 다음 피드를 올린다
        onSuccess: (record) => {
          router.dismissAll()
          router.navigate('/')
          router.push({
            pathname: '/feed/[date]',
            params: { date: record.date, from: 'record' },
          })
        },
        onError,
      },
    )
  }

  return (
    <View className="flex-1">
      <FormScreen
        title={editing ? '미션 수정' : '미션 기록'}
        contentClassName="px-5 pt-1 pb-8"
        // 사진을 끄는 손가락에 화면까지 끌려가면 어둡게 한 영역과 사진이 어긋난다
        scrollEnabled={!adjustRect}
        footer={
          <Button disabled={!canSubmit} onPress={submit}>
            기록 저장하기
          </Button>
        }
      >
        <View
          className="self-center"
          style={{ width: PHOTO_FRAME_WIDTH, height: PHOTO_FRAME_HEIGHT }}
        >
          {picked ? (
            <>
              <PhotoCropFrame
                key={picked.uri}
                uri={picked.uri}
                cropRef={cropRef}
                onAdjustingChange={setAdjustRect}
              />
              {/* Figma: 조절 중에는 프레임만 보인다 */}
              {adjustRect ? null : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="사진 바꾸기"
                  onPress={pickPhoto}
                  hitSlop={6}
                  className="absolute right-2 top-2 rounded-md bg-black/45 px-2 py-1"
                >
                  <Text className="font-ko text-ko-12 text-white">바꾸기</Text>
                </Pressable>
              )}
            </>
          ) : existingPhoto ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="사진 바꾸기"
              onPress={pickPhoto}
              className="h-full w-full overflow-hidden border border-line active:opacity-80"
            >
              <Image source={existingPhoto} className="h-full w-full" resizeMode="cover" />
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="사진 추가"
              onPress={pickPhoto}
              className="h-full w-full items-center justify-center overflow-hidden border border-line active:opacity-80"
            >
              <PlusLineIcon width={24} height={24} color={colors.ink.faint} />
              <Text className="mt-2.5 font-ko text-ko-12 text-ink-faint">사진 추가</Text>
            </Pressable>
          )}
        </View>

        <View className="mt-[18px] h-9 flex-row items-center gap-3 pl-2 pr-4">
          <TitleBar />
          <Text className="flex-1 font-en text-en-14 text-ink" numberOfLines={1}>
            {missionTitle}
          </Text>
        </View>

        {/* Figma 주석: 길어지면 밑으로 스크롤 */}
        <View className="mt-1.5 h-[193px] rounded-lg border border-line px-3 py-2.5">
          <TextInput
            className="flex-1 p-0 font-ko text-ko-12 text-ink"
            placeholder="오늘의 기록을 남겨보세요"
            placeholderTextColor={colors.ink.faint}
            maxLength={BODY_MAX}
            multiline
            textAlignVertical="top"
            value={body}
            onChangeText={setBody}
            autoCorrect={false}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={place ? `위치 ${place}, 바꾸기` : '위치 추가'}
          onPress={() => setLocationOpen(true)}
          className="mt-4 flex-row items-center gap-2 self-start rounded-lg border border-line p-1 active:opacity-60"
        >
          <LocationIcon width={16} height={16} color={place ? colors.ink.soft : colors.ink.faint} />
          <Text className={`font-ko text-ko-12 ${place ? 'text-ink' : 'text-ink-soft'}`}>
            {place || '위치 추가'}
          </Text>
        </Pressable>

        <Text className="mt-2 font-ko text-ko-12 text-ink-soft">{formatSpacedDate(date)}</Text>

        <LocationSheet
          visible={locationOpen}
          initialValue={place}
          onClose={() => setLocationOpen(false)}
          onSubmit={(value) => {
            setPlace(value)
            setLocationOpen(false)
          }}
        />
      </FormScreen>
      <CropDimOverlay rect={adjustRect} />
    </View>
  )
}
