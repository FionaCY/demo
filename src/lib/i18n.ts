import { createI18n } from 'vue-i18n'
import zhCNCommon from '@/language/zh-CN/common.json'
import zhCNHome from '@/language/zh-CN/home.json'
import zhCNImage from '@/language/zh-CN/image.json'
import zhCNPdf from '@/language/zh-CN/pdf.json'
import zhCNSurveillance from '@/language/zh-CN/surveillance.json'

export const i18n = createI18n({
  legacy: false,
  locale: 'zh-CN',
  fallbackLocale: 'zh-CN',
  messages: {
    'zh-CN': {
      ...zhCNCommon,
      ...zhCNHome,
      ...zhCNImage,
      ...zhCNPdf,
      ...zhCNSurveillance,
    },
  },
})
