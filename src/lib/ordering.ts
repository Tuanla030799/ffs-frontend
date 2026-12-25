import { computed, ref, type Ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { getErrorMessage } from '@/modules/shared/hooks'

/** Đúng một mốc, tính từ thứ tự các dòng sau khi thả: đứng trước `beforeId` hoặc sau `afterId`. */
export type PositionAnchor =
  { beforeId: string; afterId?: never } | { afterId: string; beforeId?: never }

/** Payload bảng/danh sách sắp xếp phát ra sau khi một dòng được chuyển chỗ. */
export interface TableMovePayload {
  id: string
  anchor: PositionAnchor
}

/** Kết quả của `PUT /admin/<resource>/{id}/position`. */
export interface PositionResult {
  id: string
  sortOrder: number
}

/**
 * Tính anchor cho API sắp xếp từ danh sách ID sau khi thả (trên xuống dưới).
 * Còn mục phía dưới → beforeId; ở cuối danh sách → afterId. Trả null nếu không cần gọi API.
 */
export function buildPositionAnchor(
  orderedIds: string[],
  movedId: string,
  previousIndex?: number,
): PositionAnchor | null {
  if (orderedIds.length < 2) {
    return null
  }
  const index = orderedIds.indexOf(movedId)
  if (index === -1 || index === previousIndex) {
    return null
  }
  const below = orderedIds[index + 1]
  if (below !== undefined) {
    return { beforeId: below }
  }
  const above = orderedIds[index - 1]
  return above !== undefined ? { afterId: above } : null
}

/** Áp anchor lên danh sách cục bộ: dùng để đổi thứ tự ngay trên màn hình trước khi BE trả lời. */
export function applyPositionAnchor<T extends { id: string }>(
  rows: readonly T[],
  id: string,
  anchor: PositionAnchor,
): T[] {
  const moved = rows.find((row) => row.id === id)
  const rest = rows.filter((row) => row.id !== id)
  const anchorId = anchor.beforeId ?? anchor.afterId
  const anchorIndex = rest.findIndex((row) => row.id === anchorId)
  if (!moved || anchorIndex === -1) {
    return [...rows]
  }
  rest.splice(anchor.beforeId !== undefined ? anchorIndex : anchorIndex + 1, 0, moved)
  return rest
}

/**
 * Logic kéo thả sắp xếp dùng chung cho các trang danh sách admin (đi cùng `UiTable sortable`).
 * Chỉ cho sắp xếp khi đang xem toàn bộ danh sách, không lọc: thứ tự giữa các dòng đang ẩn là
 * không xác định, nên mốc `beforeId`/`afterId` tính trên danh sách thiếu sẽ đặt sai chỗ.
 */
export function useRowOrdering<T extends { id: string }>(options: {
  rows: Ref<T[]>
  total: Ref<number>
  /** Lần tải gần nhất có áp bộ lọc (từ khóa, trạng thái) hay không. */
  filtered: Ref<boolean>
  move: (id: string, anchor: PositionAnchor) => Promise<unknown>
  /** Tải lại danh sách mà không bật trạng thái loading của bảng. */
  reload: () => Promise<unknown>
}) {
  const toast = useToast()
  const sortBusy = ref(false)

  /** Lý do đang khóa kéo thả; chuỗi rỗng nghĩa là sắp xếp được. */
  const sortHint = computed(() => {
    if (options.filtered.value) return 'Bỏ bộ lọc để sắp xếp thứ tự.'
    if (options.total.value > options.rows.value.length) {
      return 'Kéo thả sắp xếp tạm tắt vì danh sách không nằm trọn trong một trang (tối đa 100 dòng).'
    }
    return ''
  })

  async function handleMove({ id, anchor }: TableMovePayload) {
    if (sortBusy.value || sortHint.value) return
    sortBusy.value = true
    options.rows.value = applyPositionAnchor(options.rows.value, id, anchor)
    try {
      await options.move(id, anchor)
    } catch (error) {
      toast.push(getErrorMessage(error), 'error', 'Lỗi')
    }
    // Thành công hay thất bại đều tải lại: thứ tự chuẩn là của BE, và lỗi thì trả dòng về chỗ cũ.
    try {
      await options.reload()
    } finally {
      sortBusy.value = false
    }
  }

  return { sortBusy, sortHint, handleMove }
}
