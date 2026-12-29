import type { Component } from 'vue'
import {
  CircleHelp,
  DatabaseBackup,
  FileText,
  FolderTree,
  Image,
  Layers,
  LayoutDashboard,
  Link2,
  MessageSquareQuote,
  Newspaper,
  Package,
  Palette,
  Ruler,
  ScrollText,
  ShieldCheck,
  ShoppingCart,
  Store,
  Tag,
  TicketPercent,
  Users,
} from 'lucide-vue-next'

export type AdminNavItem = { label: string; to: string; icon: Component }
export type AdminNavGroup = {
  label: string
  items: AdminNavItem[]
  // Chỉ Quản trị viên thấy. Trang trong nhóm cũng phải đặt `fullAdminOnly` trong definePageMeta.
  fullAdminOnly?: boolean
}

// Menu admin chia theo nhóm, dùng chung cho sidebar (desktop) và thanh link nhanh (mobile).
export const adminNavGroups: AdminNavGroup[] = [
  {
    label: 'Tổng quan',
    items: [{ label: 'Tổng quan', to: '/admin/dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Sản phẩm',
    items: [
      { label: 'Sản phẩm', to: '/admin/products', icon: Package },
      { label: 'Danh mục', to: '/admin/categories', icon: FolderTree },
      { label: 'Thương hiệu', to: '/admin/brands', icon: Tag },
      { label: 'Kích cỡ', to: '/admin/sizes', icon: Ruler },
      { label: 'Màu sắc', to: '/admin/colors', icon: Palette },
      { label: 'Bộ sưu tập', to: '/admin/collections', icon: Layers },
    ],
  },
  {
    label: 'Bán hàng',
    items: [
      { label: 'Đơn hàng', to: '/admin/orders', icon: ShoppingCart },
      { label: 'Mã giảm giá', to: '/admin/coupons', icon: TicketPercent },
      { label: 'Khách hàng', to: '/admin/customers', icon: Users },
    ],
  },
  {
    label: 'Nội dung',
    items: [
      { label: 'Banner trang chủ', to: '/admin/banners', icon: Image },
      { label: 'Bài viết', to: '/admin/blogs', icon: Newspaper },
      { label: 'Trang nội dung', to: '/admin/pages', icon: FileText },
      { label: 'Câu hỏi thường gặp', to: '/admin/faqs', icon: CircleHelp },
      { label: 'Feedback khách hàng', to: '/admin/feedbacks', icon: MessageSquareQuote },
      { label: 'Sản phẩm liên kết', to: '/admin/external-products', icon: Link2 },
    ],
  },
  {
    label: 'Hệ thống',
    fullAdminOnly: true,
    items: [
      { label: 'Tài khoản quản trị', to: '/admin/users', icon: ShieldCheck },
      { label: 'Sao lưu dữ liệu', to: '/admin/backups', icon: DatabaseBackup },
      { label: 'Nhật ký backend', to: '/admin/logs', icon: ScrollText },
    ],
  },
]

// Link ra storefront, hiển thị tách riêng ở cuối sidebar.
export const adminStorefrontLink: AdminNavItem = { label: 'Xem cửa hàng', to: '/', icon: Store }

// Danh sách phẳng để tra tiêu đề trang theo đường dẫn.
const adminNavItems: AdminNavItem[] = [
  ...adminNavGroups.flatMap((group) => group.items),
  adminStorefrontLink,
]

export function visibleAdminNavGroups(isFullAdmin: boolean) {
  return adminNavGroups.filter((group) => isFullAdmin || !group.fullAdminOnly)
}

export function isAdminNavActive(currentPath: string, to: string) {
  if (to === '/') return currentPath === '/'
  return currentPath === to || currentPath.startsWith(`${to}/`)
}

// Mục menu ứng với trang admin đang mở (dùng làm tiêu đề trên topbar).
export function findAdminNavItem(currentPath: string) {
  return adminNavItems.find((item) => item.to !== '/' && isAdminNavActive(currentPath, item.to))
}
