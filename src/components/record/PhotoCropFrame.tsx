import { useEffect, useRef, useState, type ComponentRef, type MutableRefObject } from 'react'
import { ActivityIndicator, Image, View, type GestureResponderEvent } from 'react-native'
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator'

import { colors } from '@/theme'
import {
  clampOffset,
  cropRect,
  displaySize,
  pinchTransform,
  type Offset,
  type Size,
} from './cropMath'

/** Figma 기록 화면 사진 칸 (3:4) */
export const PHOTO_FRAME_WIDTH = 205
export const PHOTO_FRAME_HEIGHT = 273

const FRAME: Size = { w: PHOTO_FRAME_WIDTH, h: PHOTO_FRAME_HEIGHT }

/** 화면(window) 기준 사각형 */
export type WindowRect = { x: number; y: number; width: number; height: number }

type Props = {
  uri: string
  cropRef?: MutableRefObject<PhotoCropHandle | null>
  /** 위치 조절을 시작하면 프레임의 화면 좌표를, 끝나면 null 을 알린다 (화면 어둡게 하기용) */
  onAdjustingChange?: (rect: WindowRect | null) => void
}

export type PhotoCropHandle = {
  /** 현재 보이는 3:4 영역을 잘라 JPEG 로 저장한 uri 를 돌려준다 */
  crop: () => Promise<{ uri: string }>
}

type Source = { uri: string; size: Size }
type Transform = { zoom: number; offset: Offset }

type Touch = { pageX: number; pageY: number; locationX: number; locationY: number }

/** 제스처 시작 시점 기준값. 손가락 수가 바뀌면 다시 잡는다 */
type Gesture =
  | { kind: 'pan'; start: Transform; page: Offset }
  | { kind: 'pinch'; start: Transform; focal: Offset; distance: number }

const center = (a: Touch, b: Touch, origin: Offset): Offset => ({
  x: (a.pageX + b.pageX) / 2 - origin.x - FRAME.w / 2,
  y: (a.pageY + b.pageY) / 2 - origin.y - FRAME.h / 2,
})
const distance = (a: Touch, b: Touch) => Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY)

/** 사진을 한 번 다시 저장해 EXIF 회전을 픽셀에 반영하고 그 크기를 읽는다. 실패하면 원본을 쓴다 */
async function loadSource(uri: string): Promise<Source> {
  try {
    const r = await manipulateAsync(uri, [], { compress: 1, format: SaveFormat.JPEG })
    return { uri: r.uri, size: { w: r.width, h: r.height } }
  } catch {
    return new Promise((resolve) => {
      Image.getSize(
        uri,
        (w, h) => resolve({ uri, size: { w, h } }),
        () => resolve({ uri, size: FRAME }),
      )
    })
  }
}

/**
 * 3:4 프레임 안에서 사진을 cover 로 채우고, 끌어서 옮기고 두 손가락으로 확대해 보이는 영역을 고른다.
 * 사진이 프레임 밖으로 빠져 빈 곳이 보이지 않게 위치와 배율을 제한한다.
 * 저장 전에 crop() 으로 보이는 영역만 잘라 올린다. uri 가 바뀌면 부모에서 key 로 리마운트한다.
 *
 * 처음에 사진을 한 번 다시 저장해 EXIF 회전을 픽셀에 반영한다.
 * 그래야 화면에 그리는 크기와 자를 때의 픽셀 좌표가 같은 기준이 된다.
 */
export function PhotoCropFrame({ uri, cropRef, onAdjustingChange }: Props) {
  const [source, setSource] = useState<Source | null>(null)
  const [transform, setTransform] = useState<Transform>({ zoom: 1, offset: { x: 0, y: 0 } })
  const transformRef = useRef(transform)
  const sourceRef = useRef<Source | null>(null)
  const gesture = useRef<Gesture | null>(null)
  /** 프레임 왼쪽 위의 화면 좌표. 터치 시작마다 locationX 로 다시 구한다 (스크롤 대응) */
  const origin = useRef<Offset>({ x: 0, y: 0 })
  const frameRef = useRef<ComponentRef<typeof View>>(null)
  const [adjusting, setAdjusting] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadSource(uri).then((loaded) => {
      if (!cancelled) setSource(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [uri])

  useEffect(() => {
    sourceRef.current = source
  }, [source])

  useEffect(() => {
    if (!cropRef) return
    cropRef.current = {
      crop: async () => {
        // 사진을 불러오는 중에 저장해도 원본이 아니라 3:4 로 자른 사진이 올라가게 한다
        const src = sourceRef.current ?? (await loadSource(uri))
        const { zoom, offset } = transformRef.current
        const rect = cropRect(src.size, FRAME, zoom, offset)
        const result = await manipulateAsync(src.uri, [{ crop: rect }], {
          compress: 0.8,
          format: SaveFormat.JPEG,
        })
        return { uri: result.uri }
      },
    }
    return () => {
      cropRef.current = null
    }
  }, [cropRef, uri])

  if (!source) {
    return (
      <View
        className="items-center justify-center overflow-hidden border border-line bg-[#F5F5F5]"
        style={{ width: PHOTO_FRAME_WIDTH, height: PHOTO_FRAME_HEIGHT }}
      >
        <ActivityIndicator color={colors.ink.faint} />
      </View>
    )
  }

  const apply = (next: Transform) => {
    transformRef.current = next
    setTransform(next)
  }

  const begin = (e: GestureResponderEvent) => {
    const touches = e.nativeEvent.touches as unknown as Touch[]
    const first = touches[0] ?? (e.nativeEvent as unknown as Touch)
    // 사진에는 터치를 주지 않아서 locationX 는 늘 프레임 기준이다
    origin.current = { x: first.pageX - first.locationX, y: first.pageY - first.locationY }
    const start = transformRef.current
    if (touches.length >= 2) {
      gesture.current = {
        kind: 'pinch',
        start,
        focal: center(touches[0], touches[1], origin.current),
        distance: distance(touches[0], touches[1]),
      }
    } else {
      gesture.current = { kind: 'pan', start, page: { x: first.pageX, y: first.pageY } }
    }
  }

  const move = (e: GestureResponderEvent) => {
    const touches = e.nativeEvent.touches as unknown as Touch[]
    const g = gesture.current
    if (!g || touches.length === 0) return
    // 손가락 수가 바뀌면 지금 상태에서 새로 시작한다
    if ((g.kind === 'pinch') !== touches.length >= 2) {
      begin(e)
      return
    }
    if (g.kind === 'pinch') {
      apply(
        pinchTransform(
          source.size,
          FRAME,
          { ...g.start, focal: g.focal, distance: g.distance },
          {
            focal: center(touches[0], touches[1], origin.current),
            distance: distance(touches[0], touches[1]),
          },
        ),
      )
      return
    }
    const t = touches[0]
    const offset = clampOffset(source.size, FRAME, g.start.zoom, {
      x: g.start.offset.x + t.pageX - g.page.x,
      y: g.start.offset.y + t.pageY - g.page.y,
    })
    apply({ zoom: g.start.zoom, offset })
  }

  const grant = (e: GestureResponderEvent) => {
    begin(e)
    setAdjusting(true)
    if (onAdjustingChange) {
      frameRef.current?.measureInWindow((x, y, width, height) => {
        // 재기 전에 손을 뗐으면 어둡게 하지 않는다
        if (gesture.current) onAdjustingChange({ x, y, width, height })
      })
    }
    // true 를 돌려줘야 네이티브 ScrollView 가 같은 터치로 화면을 스크롤하지 않는다
    return true
  }

  const end = () => {
    gesture.current = null
    setAdjusting(false)
    onAdjustingChange?.(null)
  }

  const d = displaySize(source.size, FRAME, transform.zoom)

  return (
    <View
      ref={frameRef}
      accessibilityLabel="사진 영역 조절, 끌어서 옮기고 두 손가락으로 확대"
      className="overflow-hidden"
      style={{ width: PHOTO_FRAME_WIDTH, height: PHOTO_FRAME_HEIGHT }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={grant}
      onResponderStart={begin}
      onResponderMove={move}
      onResponderEnd={(e) => {
        // 한 손가락만 떼면 남은 손가락으로 이어서 옮긴다
        if (e.nativeEvent.touches.length > 0) begin(e)
      }}
      onResponderRelease={end}
      onResponderTerminate={end}
    >
      <Image
        pointerEvents="none"
        source={{ uri: source.uri }}
        style={{
          position: 'absolute',
          width: d.w,
          height: d.h,
          left: (PHOTO_FRAME_WIDTH - d.w) / 2 + transform.offset.x,
          top: (PHOTO_FRAME_HEIGHT - d.h) / 2 + transform.offset.y,
        }}
        resizeMode="stretch"
      />
      {/* Figma: 조절 중에는 흰색 2px 점선 테두리, 평소에는 회색 1px 테두리 */}
      <View
        pointerEvents="none"
        className={`absolute inset-0 ${adjusting ? 'border-2 border-dashed border-white' : 'border border-line'}`}
      />
    </View>
  )
}

/**
 * Figma 미션 완료 기록(사진 조절 중): 프레임만 남기고 화면 전체를 Ink 60% 로 덮는다.
 * 프레임 둘레 네 칸만 칠해서 사진은 밝게 보이고, 터치는 그대로 아래로 넘긴다.
 * rect 와 같은 window 좌표계를 쓰도록 화면 맨 바깥(전체 화면) View 안에 둔다.
 */
export function CropDimOverlay({ rect }: { rect: WindowRect | null }) {
  if (!rect) return null
  const right = rect.x + rect.width
  const bottom = rect.y + rect.height
  return (
    <View pointerEvents="none" className="absolute inset-0">
      <View className="absolute left-0 right-0 top-0 bg-ink/60" style={{ height: rect.y }} />
      <View className="absolute bottom-0 left-0 right-0 bg-ink/60" style={{ top: bottom }} />
      <View
        className="absolute left-0 bg-ink/60"
        style={{ top: rect.y, width: rect.x, height: rect.height }}
      />
      <View
        className="absolute right-0 bg-ink/60"
        style={{ top: rect.y, left: right, height: rect.height }}
      />
    </View>
  )
}
