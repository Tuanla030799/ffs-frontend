import { inject, provide } from 'vue'

// Mật độ hiển thị của các ô nhập/nút trong bộ Ui*. Mặc định (không ai provide) giữ nguyên giao
// diện hiện tại của storefront; layout admin provide 'compact' để ô nhập và nút thấp hơn.
// Dùng provide/inject thay vì class trên wrapper vì modal/dropdown được teleport ra body nhưng vẫn
// thuộc cây component của admin.
export type UiDensity = 'default' | 'compact'

// Khoá dạng chuỗi (không dùng Symbol) để HMR không làm lệch khoá giữa provide và inject.
const UI_DENSITY_KEY = 'ui-density'

export function provideUiDensity(density: UiDensity) {
  provide(UI_DENSITY_KEY, density)
}

export function useUiDensity(): UiDensity {
  return inject<UiDensity>(UI_DENSITY_KEY, 'default')
}

// Class kích thước dùng chung cho ô nhập một dòng (UiInput, UiSelect, UiCombobox).
export function fieldSizeClass(density: UiDensity) {
  return density === 'compact' ? 'min-h-10 px-3 py-2' : 'px-4 py-3'
}
