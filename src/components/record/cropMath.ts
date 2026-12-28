/**
 * 3:4 사진 자르기 계산. RN 의존 없이 순수 함수로 둔다.
 *
 * 좌표계
 * - 원본: 자를 이미지의 픽셀 (EXIF 회전이 이미 반영된 파일 기준)
 * - 프레임: 화면의 사진 칸 (frameW x frameH, pt)
 * - offset(x, y): 프레임 중심에서 이미지 중심까지의 거리 (pt). 0 이면 가운데 정렬
 * - zoom: cover 배율 위에 곱하는 확대 배율. 1 이면 프레임을 꽉 채우는 최소 크기
 */

export type Size = { w: number; h: number }
export type Offset = { x: number; y: number }
export type CropRect = { originX: number; originY: number; width: number; height: number }

export const MIN_ZOOM = 1
export const MAX_ZOOM = 4

/** 프레임을 빈틈없이 덮는 최소 배율 (원본 px → pt) */
export function coverScale(natural: Size, frame: Size): number {
  return Math.max(frame.w / natural.w, frame.h / natural.h)
}

/** 화면에 그려지는 이미지 크기 (pt) */
export function displaySize(natural: Size, frame: Size, zoom: number): Size {
  const s = coverScale(natural, frame) * zoom
  return { w: natural.w * s, h: natural.h * s }
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
}

/** 이미지가 프레임 밖으로 빠져 빈 곳이 보이지 않게 offset 을 제한한다 */
export function clampOffset(natural: Size, frame: Size, zoom: number, offset: Offset): Offset {
  const d = displaySize(natural, frame, zoom)
  const maxX = Math.max(0, (d.w - frame.w) / 2)
  const maxY = Math.max(0, (d.h - frame.h) / 2)
  return {
    x: Math.min(maxX, Math.max(-maxX, offset.x)),
    y: Math.min(maxY, Math.max(-maxY, offset.y)),
  }
}

/**
 * 핀치 중 배율과 위치. 손가락 사이 중점 아래의 이미지 지점이 따라오게 한다.
 * focal 은 프레임 중심 기준 좌표 (pt).
 */
export function pinchTransform(
  natural: Size,
  frame: Size,
  start: { zoom: number; offset: Offset; focal: Offset; distance: number },
  current: { focal: Offset; distance: number },
): { zoom: number; offset: Offset } {
  const zoom = clampZoom(start.zoom * (current.distance / Math.max(1, start.distance)))
  const k = zoom / start.zoom
  const offset = {
    x: current.focal.x - (start.focal.x - start.offset.x) * k,
    y: current.focal.y - (start.focal.y - start.offset.y) * k,
  }
  return { zoom, offset: clampOffset(natural, frame, zoom, offset) }
}

/**
 * 프레임에 보이는 영역을 원본 픽셀 사각형으로 바꾼다.
 * 결과는 정수 픽셀, 정확히 3:4 (가로:세로), 원본 범위 안.
 */
export function cropRect(natural: Size, frame: Size, zoom: number, rawOffset: Offset): CropRect {
  const offset = clampOffset(natural, frame, zoom, rawOffset)
  const s = coverScale(natural, frame) * zoom
  const d = { w: natural.w * s, h: natural.h * s }

  // 프레임 중심이 이미지 위 어디에 있는지 (원본 px)
  const centerX = (d.w / 2 - offset.x) / s
  const centerY = (d.h / 2 - offset.y) / s

  // 보이는 영역 크기를 3:4 로 맞춘다. 원본보다 크면 원본에 맞춰 줄인다
  let width = Math.round(frame.w / s)
  width = Math.min(width, natural.w, Math.floor((natural.h * 3) / 4))
  width = Math.max(3, width - (width % 3))
  const height = (width / 3) * 4

  const originX = Math.round(Math.min(natural.w - width, Math.max(0, centerX - width / 2)))
  const originY = Math.round(Math.min(natural.h - height, Math.max(0, centerY - height / 2)))
  return { originX, originY, width, height }
}
