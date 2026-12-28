// Nhãn tiếng Việt cho các giá trị trạng thái của API trong trang admin.
// Chỉ đổi chữ hiển thị: giá trị gửi lên/nhận từ backend (ACTIVE, PENDING...) giữ nguyên.

const RECORD_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  DRAFT: 'Bản nháp',
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  SHIPPING: 'Đang giao',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
}

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  UNPAID: 'Chưa thanh toán',
  PAID: 'Đã thanh toán',
  REFUNDED: 'Đã hoàn tiền',
  FAILED: 'Thất bại',
}

const SHIPPING_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chờ xử lý',
  PACKING: 'Đang đóng gói',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  RETURNED: 'Đã hoàn hàng',
  CANCELLED: 'Đã hủy',
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Quản trị viên',
  super_admin: 'Quản trị viên',
  STAFF: 'Nhân viên',
}

const DISCOUNT_TYPE_LABELS: Record<string, string> = {
  PERCENT: 'Phần trăm (%)',
  FIXED: 'Số tiền cố định',
}

// Giá trị lạ (BE thêm trạng thái mới) hiển thị nguyên văn thay vì để trống.
function lookup(labels: Record<string, string>, value?: string | null) {
  if (!value) return '-'
  return labels[value] ?? value
}

const STATUS_LABELS: Record<string, string> = { ...ORDER_STATUS_LABELS, ...RECORD_STATUS_LABELS }

// Trạng thái bản ghi (ACTIVE/INACTIVE/DRAFT) và trạng thái đơn hàng.
export function statusLabel(value?: string | null) {
  return lookup(STATUS_LABELS, value)
}

export function paymentStatusLabel(value?: string | null) {
  return lookup(PAYMENT_STATUS_LABELS, value)
}

export function shippingStatusLabel(value?: string | null) {
  return lookup(SHIPPING_STATUS_LABELS, value)
}

export function roleLabel(value?: string | null) {
  return lookup(ROLE_LABELS, value)
}

export function discountTypeLabel(value?: string | null) {
  return lookup(DISCOUNT_TYPE_LABELS, value)
}

// Đổi danh sách giá trị thành options { label, value } cho UiSelect/FilterForm.
export function toLabeledOptions(
  values: readonly string[],
  label: (value: string) => string = statusLabel,
) {
  return values.map((value) => ({ value, label: label(value) }))
}
