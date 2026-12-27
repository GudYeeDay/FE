import type { ComponentPropsWithRef } from 'react'
import { Text as RNText, TextInput as RNTextInput } from 'react-native'

/**
 * iOS 설정의 글자 크기(손쉬운 사용 › 더 큰 텍스트 포함)를 앱 글자에 얼마나 반영할지.
 * 시안이 고정 크기(375 폭 기준)로 짜여 있어서, 글자만 커지면 줄바꿈·잘림이 생겨 기기마다 화면이 달라 보인다.
 * 1 이면 설정과 상관없이 시안 크기 그대로 그린다. 조금 허용하려면 1.2 정도로 올린다.
 */
export const MAX_FONT_SCALE = 1

/** react-native Text 대신 쓴다. 글자 크기 배율만 고정하고 나머지는 같다 */
export function Text(props: ComponentPropsWithRef<typeof RNText>) {
  return <RNText maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} />
}

/** react-native TextInput 대신 쓴다. 입력 글자도 같은 배율로 고정한다 */
export function TextInput(props: ComponentPropsWithRef<typeof RNTextInput>) {
  return <RNTextInput maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} />
}
