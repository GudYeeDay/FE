import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { Image, View, type GestureResponderEvent } from 'react-native'
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator'

/** Figma 기록 화면 사진 칸 (3:4) */
export const PHOTO_FRAME_WIDTH = 205
export const PHOTO_FRAME_HEIGHT = 273

type Props = {
  uri: string
  /** 원본 가로. 없으면 Image.getSize 로 읽는다 */
  width?: number
  /** 원본 세로 */
  height?: number
  cropRef?: MutableRefObject<PhotoCropHandle | null>
}

export type PhotoCropHandle = {
  /** 현재 보이는 3:4 영역을 잘라 JPEG 로 저장한 uri 를 돌려준다 */
  crop: () => Promise<{ uri: string }>
}

type Layout = {
  scale: number
  displayW: number
  displayH: number
  maxOffset: number
  naturalW: number
  naturalH: number
}

function coverLayout(naturalW: number, naturalH: number): Layout {
  const scale = Math.max(PHOTO_FRAME_WIDTH / naturalW, PHOTO_FRAME_HEIGHT / naturalH)
  const displayW = naturalW * scale
  const displayH = naturalH * scale
  return {
    scale,
    displayW,
    displayH,
    maxOffset: Math.max(0, (displayH - PHOTO_FRAME_HEIGHT) / 2),
    naturalW,
    naturalH,
  }
}

/**
 * 3:4 프레임 안에서 사진을 cover 로 채우고, 위아래로만 옮겨 보이는 영역을 고른다.
 * 가로 이동은 막고, 저장 전에 crop() 으로 잘린 이미지를 만든다.
 * uri 가 바뀌면 부모에서 key 로 리마운트한다.
 */
export function PhotoCropFrame({ uri, width: givenW, height: givenH, cropRef }: Props) {
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(() =>
    givenW && givenH ? { w: givenW, h: givenH } : null,
  )
  const [offset, setOffset] = useState(0)
  const offsetRef = useRef(0)
  const maxOffsetRef = useRef(0)
  const grantOffset = useRef(0)
  const grantPageY = useRef(0)

  useEffect(() => {
    if (givenW && givenH) return
    let cancelled = false
    Image.getSize(
      uri,
      (w, h) => {
        if (!cancelled) setNatural({ w, h })
      },
      () => {
        if (!cancelled) setNatural({ w: PHOTO_FRAME_WIDTH, h: PHOTO_FRAME_HEIGHT })
      },
    )
    return () => {
      cancelled = true
    }
  }, [uri, givenW, givenH])

  const layout = natural ? coverLayout(natural.w, natural.h) : null

  useEffect(() => {
    maxOffsetRef.current = layout?.maxOffset ?? 0
  }, [layout])

  useEffect(() => {
    if (!cropRef) return
    cropRef.current = {
      crop: async () => {
        if (!natural) return { uri }
        const current = coverLayout(natural.w, natural.h)
        const { scale, displayW, displayH, naturalW, naturalH } = current
        const topInDisplay = (displayH - PHOTO_FRAME_HEIGHT) / 2 - offsetRef.current
        const leftInDisplay = (displayW - PHOTO_FRAME_WIDTH) / 2
        const originX = Math.max(0, leftInDisplay / scale)
        const originY = Math.max(0, topInDisplay / scale)
        let cropW = PHOTO_FRAME_WIDTH / scale
        let cropH = PHOTO_FRAME_HEIGHT / scale
        if (originX + cropW > naturalW) cropW = naturalW - originX
        if (originY + cropH > naturalH) cropH = naturalH - originY
        const result = await manipulateAsync(
          uri,
          [{ crop: { originX, originY, width: cropW, height: cropH } }],
          { compress: 0.8, format: SaveFormat.JPEG },
        )
        return { uri: result.uri }
      },
    }
    return () => {
      cropRef.current = null
    }
  }, [cropRef, uri, natural])

  if (!layout) {
    return (
      <View
        className="overflow-hidden border border-line bg-[#F5F5F5]"
        style={{ width: PHOTO_FRAME_WIDTH, height: PHOTO_FRAME_HEIGHT }}
      />
    )
  }

  const canPan = layout.maxOffset > 0

  const onGrant = (e: GestureResponderEvent) => {
    grantOffset.current = offsetRef.current
    grantPageY.current = e.nativeEvent.pageY
  }

  const onMove = (e: GestureResponderEvent) => {
    const dy = e.nativeEvent.pageY - grantPageY.current
    const max = maxOffsetRef.current
    const next = Math.max(-max, Math.min(max, grantOffset.current + dy))
    offsetRef.current = next
    setOffset(next)
  }

  return (
    <View
      accessibilityLabel={canPan ? '사진 위치 조절, 위아래로 밀어서 조절' : '선택한 사진'}
      className="overflow-hidden border border-line"
      style={{ width: PHOTO_FRAME_WIDTH, height: PHOTO_FRAME_HEIGHT }}
      onStartShouldSetResponder={() => canPan}
      onMoveShouldSetResponder={() => canPan}
      onResponderTerminationRequest={() => false}
      onResponderGrant={canPan ? onGrant : undefined}
      onResponderMove={canPan ? onMove : undefined}
    >
      <Image
        source={{ uri }}
        style={{
          width: layout.displayW,
          height: layout.displayH,
          marginLeft: (PHOTO_FRAME_WIDTH - layout.displayW) / 2,
          marginTop: (PHOTO_FRAME_HEIGHT - layout.displayH) / 2 + offset,
        }}
        resizeMode="stretch"
      />
    </View>
  )
}
