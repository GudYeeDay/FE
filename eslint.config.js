// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'ios/*', 'android/*'],
  },
  {
    // 글자 크기 배율을 고정한 Text·TextInput 만 쓴다 (기기 글자 크기 설정에 따라 화면이 달라지지 않게)
    ignores: ['src/components/ui/Text.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text', 'TextInput'],
              message: "'@/components/ui/Text' 의 Text·TextInput 을 쓰세요.",
            },
          ],
        },
      ],
    },
  },
])
