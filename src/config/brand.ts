import type { FeatureEventName } from '@/modules/analytics/events'

export const FOUNDING_YEAR = 2024

// Link mặc định của 2 nút trên banner trang chủ khi admin để trống ô link tương ứng.
export const DEFAULT_BANNER_BUY_URL = '/products'
export const DEFAULT_BANNER_PDF_URL =
  'https://drive.google.com/file/d/15X-agWiPB_Jn-2TSUzAdTd8VFivbmWsk/view'

export const INSTAGRAM_URL = 'https://www.instagram.com/thepocketshoes/'

// `event`: sự kiện GA4 gửi khi khách bấm link (mỗi mạng xã hội một tên để admin so sánh được).
export type SocialLink = { label: string; url: string; event: FeatureEventName }

export const SOCIAL_LINKS: SocialLink[] = [
  { label: 'Facebook', url: 'https://www.facebook.com/thepocketshoes', event: 'click_facebook' },
  { label: 'Instagram', url: INSTAGRAM_URL, event: 'click_instagram' },
  { label: 'TikTok', url: 'https://www.tiktok.com/@thepocketshoes', event: 'click_tiktok' },
]
