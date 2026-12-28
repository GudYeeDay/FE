import { View } from 'react-native'

import { TitleBarIcon } from '@/components/icons'

/**
 * 제목 옆 빨간 세로 막대. 모든 화면이 같은 크기를 쓴다 (Figma 저장 이미지 286:3936).
 * Figma 에서 막대 레이어는 폭 0 · 높이 16 이고, 굵기 4 · 둥근 끝 선이 사방으로 2px 씩 넘쳐 4×20 으로 그려진다.
 * 레이아웃 자리는 0×16 만 차지하게 두고 그림만 넘치게 해서, 옆 글자와의 간격(gap)이 시안과 똑같이 나오게 한다.
 *
 * 크기는 px 로 고정한다 (h-4 는 NativeWind 기본 rem 14 때문에 14 로 그려진다).
 * 한글은 줄 가운데보다 조금 위에 그려져서, 막대도 1 올려 글자 중심에 맞춘다.
 */
export function TitleBar() {
  return (
    <View style={{ width: 0, height: 16 }}>
      <TitleBarIcon width={4} height={20} style={{ position: 'absolute', left: -2, top: -3 }} />
    </View>
  )
}
