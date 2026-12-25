<template>
  <div
    v-bind="$attrs"
    class="rich-text-editor"
    :class="{
      'is-disabled': disabled && !readonly,
      'is-readonly': readonly,
      'is-error': hasError,
      'is-fullscreen': isFullscreen,
      'show-blocks': showBlocks,
    }"
    :aria-disabled="(disabled && !readonly) || undefined"
  >
    <fieldset
      v-if="!readonly"
      class="rte-toolbar"
      aria-label="Thanh công cụ soạn thảo"
      :disabled="disabled"
      :inert="disabled || undefined"
      :aria-disabled="disabled || undefined"
      @click.capture="guardDisabledInteraction"
      @keydown.capture="guardDisabledInteraction"
      @input.capture="guardDisabledInteraction"
      @change.capture="guardDisabledInteraction"
    >
      <div class="flex flex-wrap items-center gap-x-[3px] gap-y-1">
        <!-- 0. Mã HTML, Xem trước, In & Chỉnh sửa nhanh -->
        <ToolbarButton
          :label="isSourceMode ? 'Quay lại trình soạn thảo trực quan' : 'Xem / sửa mã HTML'"
          :active="isSourceMode"
          @click="toggleSourceMode"
        >
          <CodeXml />
          <span>Mã HTML</span>
        </ToolbarButton>

        <ToolbarButton label="Xem trước" @click="openPreviewModal">
          <Eye />
        </ToolbarButton>

        <ToolbarButton label="In nội dung" @click="printContent">
          <Printer />
        </ToolbarButton>

        <span class="rte-divider" aria-hidden="true" />

        <ToolbarButton label="Cắt (Ctrl+X)" :disabled="isSourceMode" @click="runClipboard('cut')">
          <Scissors />
        </ToolbarButton>

        <ToolbarButton
          label="Sao chép (Ctrl+C)"
          :disabled="isSourceMode"
          @click="runClipboard('copy')"
        >
          <Copy />
        </ToolbarButton>

        <ToolbarButton label="Dán (Ctrl+V)" :disabled="isSourceMode" @click="runClipboard('paste')">
          <ClipboardPaste />
        </ToolbarButton>

        <ToolbarButton
          label="Dán văn bản thuần (không định dạng)"
          :disabled="isSourceMode"
          @click="pastePlainText"
        >
          <ClipboardType />
        </ToolbarButton>

        <ToolbarButton
          label="Chọn tất cả (Ctrl+A)"
          :disabled="isSourceMode"
          @click="selectAllContent"
        >
          <TextSelect />
        </ToolbarButton>

        <ToolbarPopover
          v-model:open="findPopoverVisible"
          label="Tìm kiếm & Thay thế"
          :disabled="isSourceMode"
        >
          <template #trigger>
            <ToolbarButton
              label="Tìm kiếm & Thay thế"
              aria-haspopup="dialog"
              :aria-expanded="findPopoverVisible"
              :disabled="isSourceMode"
            >
              <SearchIcon />
            </ToolbarButton>
          </template>
          <div class="flex w-[260px] flex-col gap-2">
            <UiInput
              v-model="findQuery"
              placeholder="Tìm kiếm..."
              aria-label="Tìm kiếm"
              @keydown.enter.prevent="findNextMatch"
            />
            <UiInput
              v-model="replaceQuery"
              placeholder="Thay thế bằng..."
              aria-label="Thay thế bằng"
              @keydown.enter.prevent="onReplaceAll"
            />
            <div class="flex justify-end gap-1.5">
              <UiButton variant="secondary" size="sm" :disabled="!findQuery" @click="findNextMatch">
                Tìm tiếp
              </UiButton>
              <UiButton size="sm" :disabled="!findQuery" @click="onReplaceAll">
                Thay tất cả
              </UiButton>
            </div>
          </div>
        </ToolbarPopover>

        <span class="rte-divider" aria-hidden="true" />

        <!-- 0b. Kiểu chữ (Styles preset dropdown) -->
        <ToolbarSelect
          value=""
          label="Kiểu định dạng mẫu"
          placeholder="Kiểu"
          :groups="STYLE_PRESET_GROUPS"
          :disabled="isSourceMode"
          :width="92"
          @change="onStylePresetChange"
        />

        <!-- 1. Kiểu văn bản (Heading / Paragraph) -->
        <ToolbarSelect
          :value="activeHeading"
          label="Kiểu văn bản"
          :options="HEADING_OPTIONS"
          :disabled="isSourceMode"
          :width="125"
          @change="onHeadingChange"
        />

        <!-- 1b. Phông chữ (Font Family) -->
        <ToolbarSelect
          :value="activeFontFamily"
          label="Phông chữ"
          :options="FONT_FAMILY_OPTIONS"
          :disabled="isSourceMode"
          :width="118"
          @change="onFontFamilyChange"
        />

        <!-- 2. Cỡ chữ (Font Size) -->
        <ToolbarSelect
          :value="activeFontSize"
          label="Cỡ chữ"
          :options="FONT_SIZE_OPTIONS"
          :disabled="isSourceMode"
          :width="90"
          @change="onFontSizeChange"
        />

        <!-- 2b. Dãn dòng (Line Height) -->
        <ToolbarSelect
          :value="activeLineHeight"
          label="Dãn dòng"
          :options="LINE_HEIGHT_OPTIONS"
          :disabled="isSourceMode"
          :width="96"
          @change="onLineHeightChange"
        />

        <!-- 2c. Khoảng cách chữ (Letter Spacing) -->
        <ToolbarSelect
          :value="activeLetterSpacing"
          label="Giãn chữ"
          :options="LETTER_SPACING_OPTIONS"
          :disabled="isSourceMode"
          :width="100"
          @change="onLetterSpacingChange"
        />

        <span class="rte-divider" aria-hidden="true" />

        <!-- 3. Inline Marks: Bold, Italic, Underline, Strike, Code, Subscript, Superscript -->
        <ToolbarButton
          label="In đậm (Ctrl+B)"
          :active="editor?.isActive('bold')"
          :disabled="isSourceMode"
          @click="editor?.chain().focus().toggleBold().run()"
        >
          <Bold />
        </ToolbarButton>

        <ToolbarButton
          label="In nghiêng (Ctrl+I)"
          :active="editor?.isActive('italic')"
          :disabled="isSourceMode"
          @click="editor?.chain().focus().toggleItalic().run()"
        >
          <Italic />
        </ToolbarButton>

        <ToolbarButton
          label="Gạch chân (Ctrl+U)"
          :active="editor?.isActive('underline')"
          :disabled="isSourceMode"
          @click="editor?.chain().focus().toggleUnderline().run()"
        >
          <Underline />
        </ToolbarButton>

        <ToolbarButton
          label="Gạch ngang chữ"
          :active="editor?.isActive('strike')"
          :disabled="isSourceMode"
          @click="editor?.chain().focus().toggleStrike().run()"
        >
          <Strikethrough />
        </ToolbarButton>

        <ToolbarButton
          label="Code nội tuyến"
          :active="editor?.isActive('code')"
          :disabled="isSourceMode"
          @click="editor?.chain().focus().toggleCode().run()"
        >
          <CodeIcon />
        </ToolbarButton>

        <ToolbarButton
          label="Chỉ số dưới (X₂)"
          :active="editor?.isActive('subscript')"
          :disabled="isSourceMode"
          @click="onToggleSubscript"
        >
          <Subscript />
        </ToolbarButton>

        <ToolbarButton
          label="Chỉ số trên (X²)"
          :active="editor?.isActive('superscript')"
          :disabled="isSourceMode"
          @click="onToggleSuperscript"
        >
          <Superscript />
        </ToolbarButton>

        <span class="rte-divider" aria-hidden="true" />

        <!-- 4. Màu chữ & Màu nền Highlight -->
        <ToolbarPopover v-model:open="colorPopoverVisible" label="Màu chữ" :disabled="isSourceMode">
          <template #trigger>
            <ToolbarButton
              label="Màu chữ"
              aria-haspopup="dialog"
              :aria-expanded="colorPopoverVisible"
              :active="Boolean(activeColor)"
              :disabled="isSourceMode"
            >
              <span class="flex flex-col items-center" aria-hidden="true">
                <span class="text-[13px] leading-none font-bold">A</span>
                <span
                  class="rte-indicator-bar"
                  :style="{ backgroundColor: activeColor || '#595959' }"
                />
              </span>
            </ToolbarButton>
          </template>
          <div class="w-[186px]">
            <div class="mb-2 text-xs font-semibold text-[var(--ui-text-muted)]">Màu chữ</div>
            <div class="grid grid-cols-6 gap-1.5">
              <button
                v-for="color in TEXT_COLORS"
                :key="color"
                type="button"
                class="rte-color-dot"
                :class="{ 'is-active': activeColor === color }"
                :style="{ backgroundColor: color }"
                :title="color"
                :aria-label="`Màu chữ ${color}`"
                :aria-pressed="activeColor === color"
                @click="applyTextColor(color)"
              />
            </div>
            <div
              class="mt-2.5 flex items-center justify-between border-t border-[var(--ui-border)] pt-2"
            >
              <label
                class="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--ui-text-muted)]"
              >
                <span>Tùy chọn:</span>
                <input
                  type="color"
                  class="rte-color-input"
                  :value="colorToHex(activeColor) || '#000000'"
                  @input="onCustomColorInput"
                />
              </label>
              <button type="button" class="rte-text-button" @click="applyTextColor(null)">
                Mặc định
              </button>
            </div>
          </div>
        </ToolbarPopover>

        <ColorButton
          ref="highlightButtonRef"
          label="Bút dạ quang"
          pick-label="Chọn màu bút dạ quang"
          title="Bút dạ quang (tô nền chữ)"
          initial-color="#fff59d"
          :color="colorToHex(activeBgColor)"
          :disabled="isSourceMode"
          @apply="applyBgColor"
        >
          <template #icon><Highlighter /></template>
        </ColorButton>

        <ColorButton
          ref="shadingButtonRef"
          label="Tô màu nền"
          pick-label="Chọn màu nền"
          title="Tô màu nền (đoạn văn, ô bảng, khung)"
          initial-color="#ccdeee"
          :color="activeShading.color"
          :disabled="isSourceMode || !activeShading.available"
          @apply="applyShading"
        >
          <template #icon><PaintBucket /></template>
        </ColorButton>

        <span class="rte-divider" aria-hidden="true" />

        <!-- 5. Căn lề văn bản & hình ảnh -->
        <ToolbarButton
          label="Căn trái"
          :active="activeAlign === 'left'"
          :disabled="isSourceMode"
          @click="onAlign('left')"
        >
          <TextAlignStart />
        </ToolbarButton>
        <ToolbarButton
          label="Căn giữa"
          :active="activeAlign === 'center'"
          :disabled="isSourceMode"
          @click="onAlign('center')"
        >
          <TextAlignCenter />
        </ToolbarButton>
        <ToolbarButton
          label="Căn phải"
          :active="activeAlign === 'right'"
          :disabled="isSourceMode"
          @click="onAlign('right')"
        >
          <TextAlignEnd />
        </ToolbarButton>
        <ToolbarButton
          label="Căn đều"
          :active="activeAlign === 'justify'"
          :disabled="isSourceMode || editor?.isActive('figureImage')"
          @click="onAlign('justify')"
        >
          <TextAlignJustify />
        </ToolbarButton>

        <span class="rte-divider" aria-hidden="true" />

        <!-- 6. Danh sách -->
        <ToolbarButton
          label="Danh sách không thứ tự"
          :active="editor?.isActive('bulletList')"
          :disabled="isSourceMode"
          @click="editor?.chain().focus().toggleBulletList().run()"
        >
          <List />
        </ToolbarButton>
        <ToolbarButton
          label="Danh sách có thứ tự"
          :active="editor?.isActive('orderedList')"
          :disabled="isSourceMode"
          @click="editor?.chain().focus().toggleOrderedList().run()"
        >
          <ListOrdered />
        </ToolbarButton>
        <ToolbarButton label="Giảm thụt lề" :disabled="isSourceMode" @click="onAdjustIndent(-1)">
          <ListIndentDecrease />
        </ToolbarButton>
        <ToolbarButton label="Tăng thụt lề" :disabled="isSourceMode" @click="onAdjustIndent(1)">
          <ListIndentIncrease />
        </ToolbarButton>
        <ToolbarButton
          label="Hướng văn bản Trái → Phải (LTR)"
          :active="activeDir === 'ltr'"
          active-tone="soft"
          :disabled="isSourceMode"
          @click="onSetDir('ltr')"
        >
          <span class="text-[11px] font-semibold">LTR</span>
        </ToolbarButton>
        <ToolbarButton
          label="Hướng văn bản Phải → Trái (RTL)"
          :active="activeDir === 'rtl'"
          :disabled="isSourceMode"
          @click="onSetDir('rtl')"
        >
          <span class="text-[11px] font-semibold">RTL</span>
        </ToolbarButton>

        <span class="rte-divider" aria-hidden="true" />

        <!-- 7. Trích dẫn & Kẻ ngang -->
        <ToolbarButton
          label="Trích dẫn"
          :active="editor?.isActive('blockquote')"
          :disabled="isSourceMode"
          @click="editor?.chain().focus().toggleBlockquote().run()"
        >
          <Quote />
        </ToolbarButton>
        <ToolbarButton
          label="Đường kẻ ngang"
          :disabled="isSourceMode"
          @click="editor?.chain().focus().setHorizontalRule().run()"
        >
          <Minus />
        </ToolbarButton>

        <span class="rte-divider" aria-hidden="true" />

        <!-- 8. Link Popover -->
        <ToolbarPopover
          :open="linkPopoverVisible"
          label="Chèn / sửa liên kết"
          :disabled="isSourceMode"
          @update:open="linkPopoverVisible = $event && !isImageSelected()"
        >
          <template #trigger>
            <ToolbarButton
              label="Chèn / sửa liên kết"
              aria-haspopup="dialog"
              :aria-expanded="linkPopoverVisible"
              :active="editor?.isActive('link')"
              :disabled="isSourceMode"
              @click="openLinkPopover"
            >
              <LinkIcon />
            </ToolbarButton>
          </template>
          <div class="flex w-[300px] flex-col gap-2">
            <UiInput
              v-model="linkText"
              placeholder="Văn bản hiển thị"
              aria-label="Văn bản hiển thị"
            />
            <UiInput
              v-model="linkUrl"
              placeholder="https://... hoặc #ten-neo"
              aria-label="Địa chỉ liên kết"
              @keydown.enter.prevent="applyLink"
            />
            <div class="flex justify-end gap-2">
              <UiButton
                v-if="editor?.isActive('link')"
                variant="danger"
                size="sm"
                @click="removeLink"
              >
                Gỡ
              </UiButton>
              <UiButton size="sm" :disabled="!linkUrl.trim()" @click="applyLink">Áp dụng</UiButton>
            </div>
          </div>
        </ToolbarPopover>

        <ToolbarButton
          label="Gỡ liên kết"
          :disabled="isSourceMode || !editor?.isActive('link')"
          @click="editor?.chain().focus().unsetLink().run()"
        >
          <Unlink />
        </ToolbarButton>

        <ToolbarPopover
          v-model:open="anchorPopoverVisible"
          label="Chèn điểm neo (Anchor)"
          :disabled="isSourceMode"
        >
          <template #trigger>
            <ToolbarButton
              label="Chèn điểm neo (Anchor)"
              aria-haspopup="dialog"
              :aria-expanded="anchorPopoverVisible"
              :active="Boolean(activeAnchorId)"
              :disabled="isSourceMode"
              @click="openAnchorPopover"
            >
              <Flag />
            </ToolbarButton>
          </template>
          <div class="flex w-[280px] items-center gap-2">
            <UiInput
              v-model="anchorIdInput"
              class="flex-1"
              placeholder="Tên neo (vd: muc-1)"
              aria-label="Tên điểm neo"
              @keydown.enter.prevent="applyAnchor"
            />
            <UiButton size="sm" @click="applyAnchor">Lưu</UiButton>
          </div>
        </ToolbarPopover>

        <!-- 9. Chèn ảnh -->
        <template v-if="allowImageUpload">
          <ToolbarButton
            label="Chèn ảnh từ máy tính"
            :loading="imageUploading"
            :disabled="isSourceMode"
            @click="triggerImageUpload"
          >
            <ImageIcon />
          </ToolbarButton>
          <input
            ref="imageInputRef"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/gif,image/webp"
            class="sr-only"
            tabindex="-1"
            aria-hidden="true"
            @change="onImageFileSelected"
          />
        </template>

        <!-- 10. Chèn video YouTube -->
        <ToolbarPopover
          v-model:open="videoPopoverVisible"
          label="Chèn video YouTube"
          :disabled="isSourceMode"
        >
          <template #trigger>
            <ToolbarButton
              label="Chèn video YouTube"
              aria-haspopup="dialog"
              :aria-expanded="videoPopoverVisible"
              :disabled="isSourceMode"
              @click="openVideoPopover"
            >
              <Youtube />
            </ToolbarButton>
          </template>
          <div class="flex w-[340px] items-center gap-2">
            <UiInput
              v-model="videoUrl"
              class="flex-1"
              placeholder="https://www.youtube.com/watch?v=..."
              aria-label="Liên kết video YouTube"
              @keydown.enter.prevent="applyVideo"
            />
            <UiButton size="sm" :disabled="!videoUrl.trim()" @click="applyVideo">Chèn</UiButton>
          </div>
        </ToolbarPopover>

        <!-- 11. Bảng -->
        <ToolbarPopover
          :open="tableMenuVisible"
          role="menu"
          label="Bảng"
          :disabled="isSourceMode"
          @update:open="onTableMenuToggle"
        >
          <template #trigger>
            <ToolbarButton
              label="Bảng (kéo mép cột để chỉnh rộng)"
              aria-haspopup="menu"
              :aria-expanded="tableMenuVisible"
              :active="editor?.isActive('table')"
              :disabled="isSourceMode"
            >
              <TableIcon />
            </ToolbarButton>
          </template>
          <template v-for="item in tableMenuItems" :key="item.key">
            <div v-if="item.divider" class="rte-menu-separator" role="separator" />
            <button
              type="button"
              role="menuitem"
              class="rte-menu-item"
              :class="{ 'is-danger': item.danger }"
              :disabled="item.disabled"
              @click="onTableMenuSelect(item.key)"
            >
              {{ item.label }}
            </button>
          </template>
        </ToolbarPopover>

        <ToolbarButton
          v-if="editor?.isActive('table')"
          label="Tùy chỉnh bảng / hàng / cột / ô"
          :disabled="isSourceMode"
          @click="tableModalsRef?.openFormat()"
        >
          <Settings2 />
        </ToolbarButton>

        <!-- Vị trí khối: bảng hoặc Special Container đang chứa con trỏ -->
        <ToolbarPopover
          v-if="activeBlockAlign"
          v-model:open="blockAlignMenuVisible"
          role="menu"
          label="Vị trí khối"
          :disabled="isSourceMode"
        >
          <template #trigger>
            <ToolbarButton
              label="Vị trí khối (bảng / Special Container)"
              aria-haspopup="menu"
              :aria-expanded="blockAlignMenuVisible"
              :disabled="isSourceMode"
            >
              <component :is="BLOCK_ALIGN_ICONS[activeBlockAlign]" />
            </ToolbarButton>
          </template>
          <button
            v-for="option in BLOCK_ALIGN_OPTIONS"
            :key="option.key"
            type="button"
            role="menuitemradio"
            class="rte-menu-item"
            :class="{ 'is-selected': activeBlockAlign === option.key }"
            :aria-checked="activeBlockAlign === option.key"
            @click="onBlockAlignSelect(option.key)"
          >
            <component :is="BLOCK_ALIGN_ICONS[option.key]" class="size-4 shrink-0" />
            {{ option.label }}
          </button>
        </ToolbarPopover>

        <!-- 11b. Emoji & Ký tự đặc biệt & Ngắt trang -->
        <ToolbarPopover
          v-model:open="emojiPopoverVisible"
          label="Chèn biểu tượng cảm xúc (Emoji)"
          :disabled="isSourceMode"
        >
          <template #trigger>
            <ToolbarButton
              label="Chèn biểu tượng cảm xúc (Emoji)"
              aria-haspopup="dialog"
              :aria-expanded="emojiPopoverVisible"
              :disabled="isSourceMode"
            >
              <Smile />
            </ToolbarButton>
          </template>
          <div class="rte-symbol-grid">
            <button
              v-for="emoji in COMMON_EMOJIS"
              :key="emoji"
              type="button"
              class="rte-symbol-btn"
              @click="insertSymbol(emoji, 'emoji')"
            >
              {{ emoji }}
            </button>
          </div>
        </ToolbarPopover>

        <ToolbarPopover
          v-model:open="charPopoverVisible"
          label="Chèn ký tự đặc biệt (Ω)"
          :disabled="isSourceMode"
        >
          <template #trigger>
            <ToolbarButton
              label="Chèn ký tự đặc biệt (Ω)"
              aria-haspopup="dialog"
              :aria-expanded="charPopoverVisible"
              :disabled="isSourceMode"
            >
              <Omega />
            </ToolbarButton>
          </template>
          <div class="rte-symbol-grid">
            <button
              v-for="ch in SPECIAL_CHARS"
              :key="ch"
              type="button"
              class="rte-symbol-btn"
              @click="insertSymbol(ch, 'char')"
            >
              {{ ch }}
            </button>
          </div>
        </ToolbarPopover>

        <ToolbarButton
          label="Chèn ngắt trang (khi in)"
          :disabled="isSourceMode"
          @click="insertPageBreak"
        >
          <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
            <polygon points="1,5 4.5,8 1,11" />
            <rect x="6" y="3" width="9" height="2.6" rx="0.4" />
            <rect x="6" y="7.2" width="2.2" height="1.6" rx="0.3" />
            <rect x="9.4" y="7.2" width="2.2" height="1.6" rx="0.3" />
            <rect x="12.8" y="7.2" width="2.2" height="1.6" rx="0.3" />
            <rect x="6" y="10.4" width="9" height="2.6" rx="0.4" />
          </svg>
        </ToolbarButton>

        <!-- 12. Sao chép & Xóa định dạng -->
        <ToolbarButton
          :label="
            formatPainterActive
              ? 'Đang bật sao chép định dạng — bôi đen văn bản đích để áp dụng'
              : 'Sao chép định dạng'
          "
          :active="formatPainterActive"
          :disabled="isSourceMode"
          @click="toggleFormatPainter"
        >
          <Paintbrush />
        </ToolbarButton>

        <ToolbarButton
          label="Xóa toàn bộ định dạng"
          :disabled="isSourceMode"
          @click="onClearFormatting"
        >
          <RemoveFormatting />
        </ToolbarButton>

        <span class="rte-divider" aria-hidden="true" />

        <!-- 13. Undo / Redo -->
        <ToolbarButton
          label="Hoàn tác (Ctrl+Z)"
          :disabled="isSourceMode || !editor?.can().undo()"
          @click="editor?.chain().focus().undo().run()"
        >
          <Undo2 />
        </ToolbarButton>
        <ToolbarButton
          label="Làm lại (Ctrl+Y)"
          :disabled="isSourceMode || !editor?.can().redo()"
          @click="editor?.chain().focus().redo().run()"
        >
          <Redo2 />
        </ToolbarButton>

        <span class="rte-divider" aria-hidden="true" />

        <!-- 14. Hiện khối & Toàn màn hình -->
        <ToolbarButton
          label="Hiện / ẩn viền khung khối HTML"
          :active="showBlocks"
          :disabled="isSourceMode"
          @click="showBlocks = !showBlocks"
        >
          <SquareDashed />
        </ToolbarButton>
        <ToolbarButton
          :label="isFullscreen ? 'Thu nhỏ' : 'Phóng to toàn màn hình'"
          :active="isFullscreen"
          @click="toggleFullscreen"
        >
          <Minimize v-if="isFullscreen" />
          <Maximize v-else />
        </ToolbarButton>
      </div>
    </fieldset>

    <!-- Vùng soạn thảo nội dung -->
    <textarea
      v-if="isSourceMode"
      v-model="sourceHtml"
      class="rte-source-textarea"
      aria-label="Mã HTML của nội dung"
      :readonly="readonly"
      :disabled="disabled"
      spellcheck="false"
      @input="onSourceHtmlInput"
    />
    <div
      v-else
      ref="rteBodyRef"
      class="rte-body"
      :class="{ 'is-row-resizing': rowResizingHover }"
      @click="onContentClick"
      @dblclick="onContentDblClick"
      @contextmenu="onContextMenu"
      @mouseup="onContentMouseUp"
      @mousemove="onRowResizeHover"
      @mouseleave="onRowResizeLeave"
      @mousedown.capture="onRowResizeStart"
    >
      <div
        v-if="rowResizeGuideTop !== null"
        class="rte-row-resize-guide"
        :style="{ top: `${rowResizeGuideTop}px` }"
      />
      <EditorContent
        :editor="editor"
        class="rte-content rich-text-content"
        :class="{ 'rte-content--empty': isEmpty, 'rte-content--fixed-width': contentWidth }"
        :style="contentWidth ? { '--rte-content-width': `${contentWidth}px` } : undefined"
      />
    </div>

    <!-- Đếm ký tự -->
    <div v-if="showCharCount" class="rte-footer">
      <span class="text-xs text-[var(--ui-text-soft)]">{{ charCount }} ký tự</span>
    </div>
  </div>

  <!-- Modal Xem trước -->
  <UiModal
    :open="previewVisible"
    title="Xem trước nội dung"
    max-width="wide"
    @close="previewVisible = false"
  >
    <!-- Nội dung đã qua sanitizePreviewHtml trước khi gán vào previewHtml. -->
    <!-- eslint-disable vue/no-v-html -->
    <div class="rte-preview-content rich-text-content" v-html="previewHtml" />
    <!-- eslint-enable vue/no-v-html -->
  </UiModal>

  <!-- Modals Chèn bảng & Tùy chỉnh bảng / hàng / cột / ô -->
  <TableModals
    ref="tableModalsRef"
    :editor="editor"
    :locked="locked"
    @updated="updateActiveStates"
  />

  <!-- Modal kích thước / vị trí / chú thích ảnh -->
  <ImageModal ref="imageModalRef" :editor="editor" :locked="locked" @updated="updateActiveStates" />

  <!-- Menu chuột phải trong khung soạn thảo -->
  <EditorContextMenu ref="contextMenuRef" @select="onContextMenuSelect" />
</template>

<script setup lang="ts">
import { ref, shallowRef, computed, watch, onBeforeUnmount, type Component } from 'vue'
import { Editor, EditorContent, getMarkRange } from '@tiptap/vue-3'
import { NodeSelection } from '@tiptap/pm/state'
import {
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  Bold,
  ClipboardPaste,
  ClipboardType,
  CodeIcon,
  CodeXml,
  Columns3,
  Copy,
  ExternalLink,
  Eye,
  Flag,
  Highlighter,
  ImageIcon,
  Italic,
  LinkIcon,
  List,
  ListIndentDecrease,
  ListIndentIncrease,
  ListOrdered,
  Maximize,
  Minimize,
  Minus,
  Omega,
  PaintBucket,
  Paintbrush,
  PanelTop,
  Pencil,
  Plus,
  Printer,
  Quote,
  Redo2,
  RemoveFormatting,
  Rows3,
  Scissors,
  SearchIcon,
  Settings2,
  Smile,
  SquareDashed,
  Strikethrough,
  Subscript,
  Superscript,
  TableCellsMerge,
  TableCellsSplit,
  TableIcon,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignJustify,
  TextAlignStart,
  TextSelect,
  Trash2,
  Underline,
  Undo2,
  Unlink,
  Youtube,
} from 'lucide-vue-next'

import { UiButton, UiInput, UiModal } from '@/components/ui'
import { useToast } from '@/composables/useToast'
import {
  TEXT_STYLE_PRESETS,
  applyTextStylePreset,
  type TextStylePresetKey,
  FONT_FAMILIES,
  FONT_SIZES,
  LINE_HEIGHTS,
  LETTER_SPACINGS,
  COMMON_EMOJIS,
  SPECIAL_CHARS,
  TEXT_COLORS,
  createEditorExtensions,
  setTextStyleAttr,
  setHeading,
  getActiveHeading,
  colorToHex,
  getActiveTextStyle,
  getActiveBlockAlign,
  getActiveShading,
  getActiveBlockAttrs,
  setBlockAlign,
  type BlockAlign,
  setBlockAttr,
  setShading,
  adjustIndent,
  replaceAllText,
  toggleSubscript,
  toggleSuperscript,
  clearFormatting,
  isValidLinkUrl,
  normalizeLinkUrl,
  insertYoutubeVideo,
  TABLE_ACTIONS,
  runTableAction,
  type TableAction,
} from './tiptap-extensions'
import TableModals from './TableModals.vue'
import ImageModal from './ImageModal.vue'
import ColorButton from './ColorButton.vue'
import ToolbarButton from './ToolbarButton.vue'
import ToolbarPopover from './ToolbarPopover.vue'
import ToolbarSelect, {
  type ToolbarSelectGroup,
  type ToolbarSelectOption,
} from './ToolbarSelect.vue'
import { cleanWordHtml, isWordHtml } from './paste-cleanup'
import EditorContextMenu, { type EditorMenuItem } from './EditorContextMenu.vue'
import { KeywordHighlight, keywordHighlightKey } from './keyword-highlight'
import { sanitizePreviewHtml } from './html-utils'

// Component có nhiều node gốc (khung soạn thảo + các modal): class/attr truyền từ ngoài gắn vào
// khung soạn thảo.
defineOptions({ inheritAttrs: false })

const toast = useToast()

const props = withDefaults(
  defineProps<{
    modelValue?: string
    placeholder?: string
    disabled?: boolean
    /** Chế độ xem: không có thanh công cụ, chữ không mờ, sao chép được và bấm được link. */
    readonly?: boolean
    editorId?: string
    ariaLabel?: string
    uploadImage?: (files: File[]) => Promise<string[]>
    showCharCount?: boolean
    /** Từ khóa (SEO) được tô nền trong nội dung; chỉ để hiển thị, không lưu vào HTML. */
    highlightTerm?: string
    error?: boolean
    /**
     * Độ rộng (px) của cột hiển thị nội dung trên trang công khai. Nội dung được dàn theo đúng độ
     * rộng đó, nên độ rộng bảng tính bằng px và độ rộng Special Container tính bằng % trông giống
     * như ngoài trang.
     */
    contentWidth?: number
  }>(),
  {
    modelValue: '',
    placeholder: 'Nhập nội dung...',
    disabled: false,
    readonly: false,
    editorId: undefined,
    ariaLabel: undefined,
    uploadImage: undefined,
    error: false,
    showCharCount: false,
    highlightTerm: '',
    contentWidth: undefined,
  },
)

const hasError = computed(() => props.error && !props.disabled && !props.readonly)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  /** Người dùng vừa sửa nội dung (thay cho onFieldChange của form-item bên bản gốc). */
  (e: 'change', value: string): void
  /** Vùng soạn thảo mất focus (thay cho onFieldBlur của form-item bên bản gốc). */
  (e: 'blur'): void
}>()

/** Không cho sửa nội dung (bị khóa hoặc đang xem). */
const locked = computed(() => props.disabled || props.readonly)
const editor = shallowRef<Editor>()
// Placeholder vẽ bằng CSS khi tài liệu trống (không cài thêm extension Placeholder).
const isEmpty = ref(true)
const placeholderText = computed(() => JSON.stringify(props.placeholder))
const imageInputRef = ref<HTMLInputElement | null>(null)
const imageUploading = ref(false)
const allowImageUpload = computed(() => Boolean(props.uploadImage))
let disabledRevision = 0

const imageModalRef = ref<InstanceType<typeof ImageModal> | null>(null)
const contextMenuRef = ref<InstanceType<typeof EditorContextMenu> | null>(null)
/** Phần đầu của key ứng với một lệnh bảng trong menu chuột phải. */
const TABLE_MENU_PREFIX = 'table:'

// ─── Active States ──────────────────────────────────────────────────────────
const activeHeading = ref('paragraph')
const activeFontFamily = ref('')
const activeFontSize = ref('')
const activeLineHeight = ref('')
const activeLetterSpacing = ref('')
const activeColor = ref('')
const activeBgColor = ref('')
const activeAlign = ref('left')
/** Vị trí của bảng hoặc Special Container đang chứa con trỏ; null khi con trỏ ở ngoài. */
const activeBlockAlign = ref<BlockAlign | null>(null)
const BLOCK_ALIGN_ICONS: Record<BlockAlign, Component> = {
  left: AlignHorizontalJustifyStart,
  center: AlignHorizontalJustifyCenter,
  right: AlignHorizontalJustifyEnd,
}
const BLOCK_ALIGN_OPTIONS: { key: BlockAlign; label: string }[] = [
  { key: 'left', label: 'Khối nằm bên trái' },
  { key: 'center', label: 'Khối nằm giữa' },
  { key: 'right', label: 'Khối nằm bên phải' },
]
const blockAlignMenuVisible = ref(false)
const activeDir = ref<'ltr' | 'rtl'>('ltr')
const activeAnchorId = ref('')

// ─── Extended toolbar states ────────────────────────────────────────────────
const isSourceMode = ref(false)
const sourceHtml = ref('')
const isFullscreen = ref(false)
const showBlocks = ref(false)

function toggleFullscreen(event: MouseEvent) {
  isFullscreen.value = !isFullscreen.value
  ;(event.currentTarget as HTMLElement | null)?.blur()
}
const previewVisible = ref(false)
const previewHtml = ref('')

const findPopoverVisible = ref(false)
const findQuery = ref('')
const replaceQuery = ref('')
let lastFindOffset = 0

const anchorPopoverVisible = ref(false)
const anchorIdInput = ref('')

const emojiPopoverVisible = ref(false)
const charPopoverVisible = ref(false)

const formatPainterActive = ref(false)
let copiedMarks: Array<{ type: string; attrs: Record<string, any> }> = []

function editorAccessibilityAttributes(): Record<string, string> {
  const attributes: Record<string, string> = {
    role: 'textbox',
    'aria-multiline': 'true',
    'aria-readonly': String(locked.value),
  }
  if (props.editorId) {
    attributes.id = props.editorId
  }
  if (props.ariaLabel) {
    attributes['aria-label'] = props.ariaLabel
  }
  return attributes
}

function guardDisabledInteraction(event: Event) {
  if (!locked.value) {
    return
  }
  event.preventDefault()
  event.stopImmediatePropagation()
}

const highlightButtonRef = ref<InstanceType<typeof ColorButton>>()
const shadingButtonRef = ref<InstanceType<typeof ColorButton>>()
const activeShading = ref(getActiveShading(undefined))

function applyShading(color: string | null) {
  if (locked.value) {
    return
  }
  setShading(editor.value, color)
}

function closeDisabledOverlays() {
  colorPopoverVisible.value = false
  highlightButtonRef.value?.close()
  shadingButtonRef.value?.close()
  linkPopoverVisible.value = false
  videoPopoverVisible.value = false
  findPopoverVisible.value = false
  anchorPopoverVisible.value = false
  emojiPopoverVisible.value = false
  charPopoverVisible.value = false
  tableMenuVisible.value = false
  blockAlignMenuVisible.value = false
  previewVisible.value = false
  tableModalsRef.value?.closeAll()
  imageModalRef.value?.close()
  contextMenuRef.value?.close()
  formatPainterActive.value = false
  copiedMarks = []
  savedSelection.value = null
  if (imageInputRef.value) {
    imageInputRef.value.value = ''
  }
}

function updateActiveStates() {
  if (!editor.value) {
    return
  }
  activeHeading.value = getActiveHeading(editor.value)
  const styles = getActiveTextStyle(editor.value)
  activeFontFamily.value = styles.fontFamily
  activeFontSize.value = styles.fontSize
  activeLetterSpacing.value = styles.letterSpacing
  activeColor.value = styles.color
  activeBgColor.value = styles.backgroundColor

  const blockAttrs = getActiveBlockAttrs(editor.value)
  activeLineHeight.value = blockAttrs.lineHeight
  activeDir.value = blockAttrs.dir
  activeAnchorId.value = blockAttrs.anchorId
  activeShading.value = getActiveShading(editor.value)

  activeBlockAlign.value = getActiveBlockAlign(editor.value)
  if (!activeBlockAlign.value) {
    // Nút "Vị trí khối" biến mất khi con trỏ ra ngoài: không để menu tự mở lại lần sau.
    blockAlignMenuVisible.value = false
  }

  if (editor.value.isActive('figureImage')) {
    activeAlign.value = editor.value.getAttributes('figureImage').alignment || 'left'
  } else if (editor.value.isActive({ textAlign: 'center' })) {
    activeAlign.value = 'center'
  } else if (editor.value.isActive({ textAlign: 'right' })) {
    activeAlign.value = 'right'
  } else if (editor.value.isActive({ textAlign: 'justify' })) {
    activeAlign.value = 'justify'
  } else {
    activeAlign.value = 'left'
  }
}

/** Nội dung chép từ Word được đưa về HTML gọn trước khi trình soạn thảo đọc. */
function cleanPastedHtml(html: string) {
  if (!isWordHtml(html)) {
    return html
  }
  const cleaned = cleanWordHtml(html, props.contentWidth)
  if (cleaned.droppedImages) {
    toast.push(
      `Không dán được ${cleaned.droppedImages} ảnh từ Word. Hãy chèn ảnh bằng nút Ảnh trên thanh công cụ.`,
      'warning',
    )
  }
  return cleaned.html
}

// ─── Khởi tạo Editor ───────────────────────────────────────────────────────
const charCount = ref(0)
editor.value = new Editor({
  extensions: [...createEditorExtensions(), KeywordHighlight],
  editable: !locked.value,
  content: props.modelValue || '',
  editorProps: {
    attributes: editorAccessibilityAttributes(),
    // Con trỏ không bao giờ cuộn vào dưới thanh công cụ đang ghim hay thanh nút lưu ở cuối trang.
    scrollThreshold: { top: 170, right: 0, bottom: 90, left: 0 },
    scrollMargin: { top: 170, right: 5, bottom: 90, left: 5 },
    transformPastedHTML: cleanPastedHtml,
  },
  onUpdate() {
    const html = editor.value?.getHTML() ?? ''
    emit('update:modelValue', html)
    emit('change', html)
    updateActiveStates()
  },
  onBlur() {
    emit('blur')
  },
  onSelectionUpdate() {
    updateActiveStates()
  },
  // Chạy cả khi nội dung được nạp từ ngoài (setContent không phát onUpdate).
  onTransaction({ editor: current }) {
    isEmpty.value = current.isEmpty
    charCount.value = current.state.doc.textContent.length
  },
})
isEmpty.value = editor.value.isEmpty
charCount.value = editor.value.state.doc.textContent.length

watch(
  () => props.modelValue,
  (newVal) => {
    if (!editor.value) {
      return
    }
    const current = editor.value.getHTML()
    if (newVal !== current) {
      // Nội dung nạp từ ngoài không phải một lần sửa: undo không được đưa về khung trống trước đó.
      // Chữ gõ ở chế độ mã HTML cũng đi qua đây, và vẫn undo được.
      editor.value
        .chain()
        .setMeta('addToHistory', isSourceMode.value)
        .setContent(newVal || '', { emitUpdate: false })
        .run()
      updateActiveStates()
    }
  },
)

watch(
  () => props.highlightTerm,
  (term) => {
    const view = editor.value?.view
    view?.dispatch(view.state.tr.setMeta(keywordHighlightKey, term ?? ''))
  },
  { immediate: true },
)

watch(locked, (isLocked) => {
  disabledRevision += 1
  editor.value?.setEditable(!isLocked)
  editor.value?.view.setProps({ attributes: editorAccessibilityAttributes() })
  if (isLocked) {
    closeDisabledOverlays()
  }
})

watch(
  () => [props.editorId, props.ariaLabel] as const,
  () => editor.value?.view.setProps({ attributes: editorAccessibilityAttributes() }),
)

// ─── Handlers điều khiển định dạng ─────────────────────────────────────────
/** <option> chỉ nhận vài thuộc tính CSS: giữ phông, màu chữ và màu nền của kiểu mẫu. */
function optionPreviewStyle(style: string) {
  return style
    .split(';')
    .map((declaration) => declaration.trim())
    .filter((declaration) => /^(font|color|background)/.test(declaration))
    .join('; ')
}

function stylePresetOptions(group: 'block' | 'inline'): ToolbarSelectOption[] {
  return TEXT_STYLE_PRESETS.filter((preset) => preset.group === group).map((preset) => ({
    value: preset.key,
    label: preset.label,
    style: optionPreviewStyle(preset.previewStyle ?? '') || undefined,
  }))
}

const STYLE_PRESET_GROUPS: ToolbarSelectGroup[] = [
  { label: 'Kiểu khối', options: stylePresetOptions('block') },
  { label: 'Kiểu trực tiếp', options: stylePresetOptions('inline') },
]

const HEADING_OPTIONS: ToolbarSelectOption[] = [
  { value: 'paragraph', label: 'Đoạn văn' },
  { value: 'h1', label: 'Tiêu đề 1 (H1)' },
  { value: 'h2', label: 'Tiêu đề 2 (H2)' },
  { value: 'h3', label: 'Tiêu đề 3 (H3)' },
  { value: 'h4', label: 'Tiêu đề 4 (H4)' },
  { value: 'h5', label: 'Tiêu đề 5 (H5)' },
  { value: 'h6', label: 'Tiêu đề 6 (H6)' },
]
const FONT_FAMILY_OPTIONS: ToolbarSelectOption[] = FONT_FAMILIES
const FONT_SIZE_OPTIONS: ToolbarSelectOption[] = [{ value: '', label: 'Cỡ chữ' }, ...FONT_SIZES]
const LINE_HEIGHT_OPTIONS: ToolbarSelectOption[] = [
  { value: '', label: 'Dãn dòng' },
  ...LINE_HEIGHTS.slice(1),
]
const LETTER_SPACING_OPTIONS: ToolbarSelectOption[] = [
  { value: '', label: 'Giãn chữ' },
  ...LETTER_SPACINGS.slice(1),
]

function onStylePresetChange(value: string) {
  if (locked.value || !value) {
    return
  }
  applyTextStylePreset(editor.value, value as TextStylePresetKey)
  updateActiveStates()
}

function onHeadingChange(value: string) {
  if (locked.value) {
    return
  }
  setHeading(editor.value, value)
  updateActiveStates()
}

function onFontSizeChange(value: string) {
  if (locked.value) {
    return
  }
  setTextStyleAttr(editor.value, 'fontSize', value)
  updateActiveStates()
}

function onFontFamilyChange(value: string) {
  if (locked.value) {
    return
  }
  setTextStyleAttr(editor.value, 'fontFamily', value)
  updateActiveStates()
}

function onLineHeightChange(value: string) {
  if (locked.value) {
    return
  }
  setBlockAttr(editor.value, 'lineHeight', value || null)
  updateActiveStates()
}

function onLetterSpacingChange(value: string) {
  if (locked.value) {
    return
  }
  setTextStyleAttr(editor.value, 'letterSpacing', value)
  updateActiveStates()
}

function onAdjustIndent(delta: 1 | -1) {
  if (locked.value) {
    return
  }
  adjustIndent(editor.value, delta)
  updateActiveStates()
}

function onSetDir(dir: 'ltr' | 'rtl') {
  if (locked.value) {
    return
  }
  setBlockAttr(editor.value, 'dir', dir)
  updateActiveStates()
}

// ─── Source HTML, Preview, Print, Clipboard, Find & Replace ────────────────
function toggleSourceMode() {
  if (!editor.value) {
    return
  }
  if (!isSourceMode.value) {
    sourceHtml.value = editor.value.getHTML()
    isSourceMode.value = true
  } else {
    editor.value.commands.setContent(sourceHtml.value || '', { emitUpdate: true })
    emit('update:modelValue', editor.value.getHTML())
    isSourceMode.value = false
    updateActiveStates()
  }
}

function onSourceHtmlInput() {
  if (locked.value) {
    return
  }
  emit('update:modelValue', sourceHtml.value)
  emit('change', sourceHtml.value)
}

function getCurrentHtml(): string {
  return isSourceMode.value ? sourceHtml.value : (editor.value?.getHTML() ?? props.modelValue ?? '')
}

function openPreviewModal() {
  previewHtml.value = sanitizePreviewHtml(getCurrentHtml())
  previewVisible.value = true
}

function printContent() {
  const html = sanitizePreviewHtml(getCurrentHtml())
  const win = window.open('', '_blank', 'width=900,height=700')
  if (!win) {
    toast.push('Trình duyệt đã chặn cửa sổ in. Vui lòng cho phép pop-up.', 'warning')
    return
  }
  win.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>In nội dung</title><style>body{font-family:Arial,sans-serif;line-height:1.7;padding:24px;max-width:800px;margin:0 auto}img{max-width:100%;height:auto;box-sizing:border-box}table{border-collapse:collapse;width:100%}table:not([data-borderless='true']) th,table:not([data-borderless='true']) td{border:1px solid #d9d9d9}th,td{padding:6px 10px}.rte-page-break{page-break-after:always;border:0}figure img{object-fit:cover}figure[data-align^=wrap-]{max-width:60%}figure[data-align=wrap-left]{float:left;margin:4px 24px 12px 0}figure[data-align=wrap-right]{float:right;margin:4px 0 12px 24px}figure[style*='--image-vspace']{margin-block:var(--image-vspace)}figure[data-align=left][style*='--image-hspace'],figure[data-align=wrap-right][style*='--image-hspace']{margin-left:var(--image-hspace)}figure[data-align=right][style*='--image-hspace'],figure[data-align=wrap-left][style*='--image-hspace']{margin-right:var(--image-hspace)}[data-align^=wrap-]~:is(ul,ol,blockquote){display:flow-root}[data-align^=wrap-]~:is(table,div,hr,figure){clear:both}</style></head><body>${html}</body></html>`,
  )
  win.document.close()
  win.focus()
  win.print()
}

async function runClipboard(action: 'cut' | 'copy' | 'paste') {
  if (locked.value || !editor.value) {
    return
  }
  // Focus ngay (lệnh focus của TipTap chờ một frame): trình duyệt chép từ phần tử đang focus.
  editor.value.view.focus()
  if (action === 'paste') {
    await pasteFormatted()
    return
  }
  const ok = document.execCommand(action)
  if (!ok) {
    toast.push(`Vui lòng dùng phím tắt Ctrl+${action === 'cut' ? 'X' : 'C'}.`, 'info')
  }
}

/** Dán như Ctrl+V, giữ định dạng; dán chữ thuần khi trình duyệt không đưa HTML. */
async function pasteFormatted() {
  let html = ''
  try {
    // `unsanitized`: HTML đúng như Ctrl+V nhận, không bị ghi kèm mọi style đã tính.
    const read = navigator.clipboard.read as (
      options?: object,
    ) => ReturnType<typeof navigator.clipboard.read>
    const items = await read.call(navigator.clipboard, { unsanitized: ['text/html'] })
    const item = items.find((entry) => entry.types.includes('text/html'))
    html = item ? await (await item.getType('text/html')).text() : ''
  } catch {
    // Không hỗ trợ hoặc bị từ chối: pastePlainText thử đọc chữ và báo cho người dùng nếu bị chặn.
  }
  if (!html) {
    await pastePlainText()
    return
  }
  if (locked.value || !editor.value || editor.value.isDestroyed) {
    return
  }
  editor.value.view.pasteHTML(html)
  editor.value.commands.focus()
}

async function pastePlainText() {
  if (locked.value || !editor.value) {
    return
  }
  try {
    const text = await navigator.clipboard.readText()
    if (text) {
      // Như chữ gõ vào: xuống dòng thành đoạn mới và "<b>" vẫn là các ký tự "<b>".
      editor.value.view.pasteText(text)
      editor.value.commands.focus()
    }
  } catch {
    toast.push('Trình duyệt chặn đọc clipboard. Vui lòng dùng Ctrl+V.', 'info')
  }
}

function selectAllContent() {
  if (!editor.value) {
    return
  }
  editor.value.chain().focus().selectAll().run()
}

function findNextMatch() {
  if (!editor.value || !findQuery.value) {
    return
  }
  const query = findQuery.value.toLowerCase()
  const matches: Array<{ from: number; to: number }> = []
  editor.value.state.doc.descendants((node, pos) => {
    if (!node.isText || !node.text) {
      return
    }
    const lower = node.text.toLowerCase()
    let idx = lower.indexOf(query)
    while (idx !== -1) {
      matches.push({ from: pos + idx, to: pos + idx + query.length })
      idx = lower.indexOf(query, idx + query.length)
    }
  })
  const next = matches.find((m) => m.from > lastFindOffset) ?? matches[0]
  if (!next) {
    toast.push('Không tìm thấy kết quả phù hợp.', 'info')
    lastFindOffset = 0
    return
  }
  lastFindOffset = next.from
  editor.value.chain().focus().setTextSelection({ from: next.from, to: next.to }).run()
}

function onReplaceAll() {
  if (locked.value || !editor.value || !findQuery.value) {
    return
  }
  const count = replaceAllText(editor.value, findQuery.value, replaceQuery.value)
  lastFindOffset = 0
  if (count > 0) {
    toast.push(`Đã thay thế ${count} vị trí.`, 'success')
  } else {
    toast.push('Không tìm thấy kết quả phù hợp.', 'info')
  }
}

function openAnchorPopover() {
  if (locked.value) {
    return
  }
  anchorIdInput.value = activeAnchorId.value
  anchorPopoverVisible.value = true
}

function applyAnchor() {
  if (locked.value) {
    return
  }
  const id = anchorIdInput.value.trim().replace(/\s+/g, '-')
  setBlockAttr(editor.value, 'id', id || null)
  anchorPopoverVisible.value = false
  updateActiveStates()
}

function insertSymbol(symbol: string, type: 'emoji' | 'char') {
  if (locked.value || !editor.value) {
    return
  }
  editor.value.chain().focus().insertContent(symbol).run()
  if (type === 'emoji') {
    emojiPopoverVisible.value = false
  } else {
    charPopoverVisible.value = false
  }
}

function insertPageBreak() {
  if (locked.value || !editor.value) {
    return
  }
  editor.value.chain().focus().insertContent({ type: 'pageBreak' }).run()
}

function toggleFormatPainter() {
  if (locked.value || !editor.value) {
    return
  }
  if (formatPainterActive.value) {
    formatPainterActive.value = false
    copiedMarks = []
    return
  }
  const { state } = editor.value
  const { from, to, empty, $from } = state.selection
  let marks = state.storedMarks || $from.marks()
  if (!empty) {
    // Lấy của đoạn chữ đầu tiên được chọn: $from sẽ trả định dạng của chữ đứng trước vùng chọn.
    let first = null as typeof marks | null
    state.doc.nodesBetween(from, to, (node) => {
      if (node.isText) {
        first ??= node.marks
      }
    })
    marks = first ?? marks
  }
  // Liên kết là địa chỉ, không phải định dạng.
  marks = marks.filter((mark) => mark.type.name !== 'link')
  copiedMarks = marks.map((m) => ({ type: m.type.name, attrs: { ...m.attrs } }))
  if (!copiedMarks.length) {
    toast.push('Vị trí hiện tại chưa có định dạng để sao chép.', 'info')
    return
  }
  formatPainterActive.value = true
}

function onContentMouseUp() {
  if (!formatPainterActive.value || locked.value || !editor.value) {
    return
  }
  const { from, to } = editor.value.state.selection
  if (from === to) {
    return
  }
  let chain = editor.value.chain().focus().unsetAllMarks()
  for (const mark of copiedMarks) {
    chain = chain.setMark(mark.type, mark.attrs)
  }
  chain.run()
  formatPainterActive.value = false
  copiedMarks = []
  updateActiveStates()
}

function onToggleSubscript() {
  if (locked.value) {
    return
  }
  toggleSubscript(editor.value)
}

function onToggleSuperscript() {
  if (locked.value) {
    return
  }
  toggleSuperscript(editor.value)
}

function onClearFormatting() {
  if (locked.value) {
    return
  }
  clearFormatting(editor.value)
  updateActiveStates()
}

function onAlign(align: string) {
  if (locked.value || !editor.value) {
    return
  }
  if (editor.value.isActive('figureImage')) {
    if (align === 'justify') {
      return
    }
    editor.value.commands.updateAttributes('figureImage', { alignment: align })
    updateActiveStates()
  } else {
    editor.value.chain().focus().setTextAlign(align).run()
    updateActiveStates()
  }
}

function onBlockAlign({ key }: { key: string | number }) {
  if (locked.value) {
    return
  }
  setBlockAlign(editor.value, key as BlockAlign)
  updateActiveStates()
}

function onBlockAlignSelect(key: BlockAlign) {
  blockAlignMenuVisible.value = false
  onBlockAlign({ key })
}

// ─── Popovers màu sắc ──────────────────────────────────────────────────────
const colorPopoverVisible = ref(false)

function applyTextColor(color: string | null) {
  if (locked.value) {
    return
  }
  setTextStyleAttr(editor.value, 'color', color)
  updateActiveStates()
  colorPopoverVisible.value = false
}

function applyBgColor(color: string | null) {
  if (locked.value) {
    return
  }
  setTextStyleAttr(editor.value, 'backgroundColor', color)
  updateActiveStates()
}

function onCustomColorInput(event: Event) {
  const color = (event.target as HTMLInputElement).value
  applyTextColor(color)
}

// ─── Link Popover ──────────────────────────────────────────────────────────
const linkPopoverVisible = ref(false)
const linkText = ref('')
const linkUrl = ref('')
const savedSelection = ref<{ from: number; to: number } | null>(null)

function isImageSelected() {
  const selection = editor.value?.state.selection
  return selection instanceof NodeSelection && selection.node.type.name === 'figureImage'
}

function openLinkPopover() {
  if (locked.value || !editor.value) {
    return
  }
  // Liên kết của ảnh là một thuộc tính của ảnh: không có chữ nào để gắn liên kết.
  if (isImageSelected()) {
    imageModalRef.value?.open(editor.value.state.selection.from, 'link')
    return
  }
  const { state } = editor.value
  const { empty, $from } = state.selection
  // Chỉ có con trỏ nằm trong liên kết: sửa cả liên kết đó.
  const linkType = state.schema.marks.link
  const range = (empty && linkType && getMarkRange($from, linkType)) || state.selection
  const { from, to } = range
  savedSelection.value = { from, to }

  linkText.value = state.doc.textBetween(from, to, ' ')
  linkUrl.value = editor.value.getAttributes('link').href || ''
  linkPopoverVisible.value = true
}

function applyLink() {
  if (locked.value || !editor.value) {
    return
  }
  const url = normalizeLinkUrl(linkUrl.value)
  if (!url) {
    return
  }

  if (!isValidLinkUrl(url)) {
    toast.push(
      'URL không hợp lệ. Chỉ chấp nhận http, https, mailto, tel hoặc điểm neo (#ten-neo).',
      'warning',
    )
    return
  }

  const isExternal = /^https?:/i.test(url)
  const textToInsert = linkText.value.trim() || url
  const { from, to } = savedSelection.value || editor.value.state.selection

  if (from === to) {
    editor.value
      .chain()
      .focus()
      .insertContentAt(from, {
        type: 'text',
        text: textToInsert,
        marks: [
          {
            type: 'link',
            attrs: { href: url, target: isExternal ? '_blank' : null },
          },
        ],
      })
      .run()
  } else {
    const originalSelectedText = editor.value.state.doc.textBetween(from, to, ' ')
    if (textToInsert !== originalSelectedText) {
      editor.value
        .chain()
        .focus()
        .deleteRange({ from, to })
        .insertContentAt(from, {
          type: 'text',
          text: textToInsert,
          marks: [
            {
              type: 'link',
              attrs: { href: url, target: isExternal ? '_blank' : null },
            },
          ],
        })
        .run()
    } else {
      editor.value
        .chain()
        .focus()
        .setTextSelection({ from, to })
        .setLink({ href: url, target: isExternal ? '_blank' : null })
        .run()
    }
  }

  linkPopoverVisible.value = false
}

function removeLink() {
  if (locked.value || !editor.value) {
    return
  }
  const { from, to } = savedSelection.value || editor.value.state.selection
  editor.value.chain().focus().setTextSelection({ from, to }).unsetLink().run()
  linkPopoverVisible.value = false
}

// ─── Video YouTube ─────────────────────────────────────────────────────────
const videoPopoverVisible = ref(false)
const videoUrl = ref('')

function openVideoPopover() {
  if (locked.value) {
    return
  }
  videoUrl.value = ''
  videoPopoverVisible.value = true
}

function applyVideo() {
  if (locked.value || !videoUrl.value.trim()) {
    return
  }
  if (!insertYoutubeVideo(editor.value, videoUrl.value)) {
    toast.push('Chỉ hỗ trợ liên kết video YouTube.', 'warning')
    return
  }
  videoPopoverVisible.value = false
}

// ─── Bảng ──────────────────────────────────────────────────────────────────
const tableModalsRef = ref<InstanceType<typeof TableModals> | null>(null)
const availableTableActions = ref(new Set<TableAction>())
const tableMenuVisible = ref(false)

const tableMenuItems = computed(() =>
  TABLE_ACTIONS.map((item) => ({
    key: item.key,
    label: item.label,
    danger: item.danger,
    /** Có đường kẻ ngăn nhóm phía trên mục này. */
    divider:
      item.key === 'tableProperties' || item.key === 'addRowBefore' || item.key === 'deleteRow',
    disabled: !availableTableActions.value.has(item.key),
  })),
)

// Tính lại các lệnh dùng được tại vị trí con trỏ mỗi lần mở menu.
function onTableMenuOpen(open: boolean) {
  if (!open) {
    return
  }
  availableTableActions.value = new Set(
    locked.value
      ? []
      : TABLE_ACTIONS.map((item) => item.key).filter((key) =>
          runTableAction(editor.value, key, true),
        ),
  )
}

function onTableMenuToggle(open: boolean) {
  onTableMenuOpen(open)
  tableMenuVisible.value = open
}

function onTableAction({ key }: { key: string | number }) {
  if (locked.value) {
    return
  }
  const action = key as TableAction
  if (action === 'insertCustomTable') {
    tableModalsRef.value?.openInsert()
    return
  }
  if (action === 'tableProperties') {
    tableModalsRef.value?.openFormat()
    return
  }
  runTableAction(editor.value, action)
  updateActiveStates()
}

function onTableMenuSelect(key: TableAction) {
  tableMenuVisible.value = false
  onTableAction({ key })
}

watch(isFullscreen, (open) => {
  if (typeof document === 'undefined') {
    return
  }
  document.body.style.overflow = open ? 'hidden' : ''
})

// ─── Kéo chỉnh độ cao hàng trong bảng ──────────────────────────────────────
const rteBodyRef = ref<HTMLElement | null>(null)
const rowResizingHover = ref(false)
const rowResizeGuideTop = ref<number | null>(null)
let activeRowDrag: {
  rowPos: number
  startY: number
  startHeight: number
  minTop: number
  finalHeight: number
} | null = null

/** Tìm hàng có đường kẻ ngang gần con trỏ (±6px). */
function hitRowEdge(event: MouseEvent): HTMLTableRowElement | null {
  const target = event.target as HTMLElement | null
  const cell = target?.closest?.('td, th') as HTMLTableCellElement | null
  if (!cell || !cell.closest('.ProseMirror')) {
    return null
  }
  const rect = cell.getBoundingClientRect()
  // Chừa mép phải cho việc kéo độ rộng cột
  if (rect.right - event.clientX <= 6) {
    return null
  }
  let row = cell.parentElement as HTMLTableRowElement | null
  if (Math.abs(rect.bottom - event.clientY) <= 6) {
    // Ô gộp dọc: mép dưới thuộc về hàng cuối của vùng gộp
    for (let i = 1; i < cell.rowSpan && row; i++) {
      row = row.nextElementSibling as HTMLTableRowElement | null
    }
    return row
  }
  if (Math.abs(event.clientY - rect.top) <= 6) {
    return (row?.previousElementSibling as HTMLTableRowElement | null) ?? null
  }
  return null
}

function toBodyTop(clientY: number): number {
  const body = rteBodyRef.value
  return body ? clientY - body.getBoundingClientRect().top + body.scrollTop : 0
}

function onRowResizeHover(event: MouseEvent) {
  if (locked.value || activeRowDrag) {
    return
  }
  const row = hitRowEdge(event)
  rowResizingHover.value = Boolean(row)
  rowResizeGuideTop.value = row ? toBodyTop(row.getBoundingClientRect().bottom) : null
}

function onRowResizeLeave() {
  if (activeRowDrag) {
    return
  }
  rowResizingHover.value = false
  rowResizeGuideTop.value = null
}

function onRowResizeStart(event: MouseEvent) {
  if (locked.value || event.button !== 0 || !editor.value) {
    return
  }
  const row = hitRowEdge(event)
  if (!row) {
    return
  }
  const view = editor.value.view
  const $pos = view.state.doc.resolve(view.posAtDOM(row, 0))
  let depth = $pos.depth
  while (depth > 0 && $pos.node(depth).type.name !== 'tableRow') {
    depth--
  }
  if (depth === 0) {
    return
  }
  event.preventDefault()
  event.stopImmediatePropagation()

  const rect = row.getBoundingClientRect()
  const startHeight = Math.round(rect.height)
  activeRowDrag = {
    rowPos: $pos.before(depth),
    startY: event.clientY,
    startHeight,
    minTop: toBodyTop(rect.top),
    finalHeight: startHeight,
  }
  rowResizingHover.value = true
  rowResizeGuideTop.value = toBodyTop(rect.bottom)
  window.addEventListener('mousemove', onRowResizeMove)
  window.addEventListener('mouseup', onRowResizeEnd)
}

function onRowResizeMove(event: MouseEvent) {
  if (!activeRowDrag) {
    return
  }
  event.preventDefault()
  const { startHeight, startY, minTop } = activeRowDrag
  activeRowDrag.finalHeight = Math.max(28, Math.round(startHeight + event.clientY - startY))
  rowResizeGuideTop.value = minTop + activeRowDrag.finalHeight
}

function onRowResizeEnd() {
  window.removeEventListener('mousemove', onRowResizeMove)
  window.removeEventListener('mouseup', onRowResizeEnd)
  const drag = activeRowDrag
  activeRowDrag = null
  rowResizingHover.value = false
  rowResizeGuideTop.value = null

  if (!drag || !editor.value || locked.value || drag.finalHeight === drag.startHeight) {
    return
  }
  const view = editor.value.view
  const node = view.state.doc.nodeAt(drag.rowPos)
  if (node?.type.name !== 'tableRow') {
    return
  }
  view.dispatch(
    view.state.tr.setNodeMarkup(drag.rowPos, undefined, {
      ...node.attrs,
      rowHeight: `${drag.finalHeight}px`,
    }),
  )
  updateActiveStates()
}

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onRowResizeMove)
  window.removeEventListener('mouseup', onRowResizeEnd)
  if (typeof document !== 'undefined' && isFullscreen.value) {
    document.body.style.overflow = ''
  }
  editor.value?.destroy()
})

// ─── Upload ảnh ─────────────────────────────────────────────────────────────
function triggerImageUpload() {
  if (locked.value) {
    return
  }
  imageInputRef.value?.click()
}

async function onImageFileSelected(event: Event) {
  const input = event.target as HTMLInputElement
  if (locked.value || !props.uploadImage) {
    input.value = ''
    return
  }
  const files = Array.from(input.files || [])
  if (!files.length) {
    return
  }
  input.value = ''

  const uploadDisabledRevision = disabledRevision
  imageUploading.value = true
  try {
    const urls: string[] = await props.uploadImage(files)
    if (locked.value || uploadDisabledRevision !== disabledRevision || editor.value?.isDestroyed) {
      return
    }
    // Chèn một lượt: ảnh vừa chèn đang được chọn, ảnh kế tiếp sẽ thay thế nó.
    editor.value
      ?.chain()
      .focus()
      .insertContent(urls.map((url) => ({ type: 'figureImage', attrs: { src: url } })))
      .run()
    // Mở modal nhập kích thước, vị trí, chú thích cho ảnh vừa tải lên
    const lastUrl = urls[urls.length - 1]
    let uploadedPos = -1
    if (lastUrl !== undefined) {
      editor.value?.state.doc.descendants((node, pos) => {
        if (node.type.name === 'figureImage' && node.attrs.src === lastUrl) {
          uploadedPos = pos
        }
      })
    }
    if (uploadedPos >= 0) {
      imageModalRef.value?.open(uploadedPos)
    }
  } catch (err) {
    console.error(err)
    toast.push('Tải ảnh thất bại. Vui lòng thử lại.', 'error')
  } finally {
    imageUploading.value = false
  }
}

/** Khi xem, link mở ở tab mới để không rời trang quản trị. */
function onContentClick(event: MouseEvent) {
  if (!props.readonly) {
    return
  }
  const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href]')
  if (link) {
    event.preventDefault()
    window.open(link.href, '_blank', 'noopener,noreferrer')
  }
}

function onContentDblClick(event: MouseEvent) {
  if ((event.target as HTMLElement | null)?.tagName === 'IMG') {
    editSelectedImage()
  }
}

/** Vị trí của ảnh (hoặc khối không chứa chữ khác) do phần tử này vẽ ra; -1 nếu không có. */
function posOfNodeView(element: Element) {
  let found = -1
  editor.value?.state.doc.descendants((node, pos) => {
    if (found < 0 && node.isAtom && editor.value?.view.nodeDOM(pos) === element) {
      found = pos
    }
    return found < 0
  })
  return found
}

/**
 * Chuột phải mở menu riêng của trình soạn thảo; giữ Shift, hoặc khi không sửa được, thì hiện
 * menu của trình duyệt (chính tả, liên kết).
 */
function onContextMenu(event: MouseEvent) {
  const current = editor.value
  if (locked.value || !current || event.shiftKey) {
    return
  }
  event.preventDefault()
  const target = event.target as Element
  const image = target.closest('.rte-figure-wrap')
  const imagePos = image ? posOfNodeView(image) : -1
  if (imagePos >= 0) {
    current.commands.setNodeSelection(imagePos)
  } else if (!target.closest('.selectedCell')) {
    // Bấm ngoài vùng chọn thì đưa con trỏ tới đó; bấm trong vùng chọn thì thao tác trên vùng chọn.
    const at = current.view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
    const { selection } = current.state
    if (at !== undefined && (at < selection.from || at > selection.to)) {
      current.commands.setTextSelection(at)
    }
  }
  current.view.focus()

  const nothingSelected = current.state.selection.empty
  const items: EditorMenuItem[] = [
    {
      key: 'cut',
      label: 'Cắt',
      icon: Scissors,
      shortcut: 'Ctrl+X',
      disabled: nothingSelected,
    },
    {
      key: 'copy',
      label: 'Sao chép',
      icon: Copy,
      shortcut: 'Ctrl+C',
      disabled: nothingSelected,
    },
    { key: 'paste', label: 'Dán', icon: ClipboardPaste, shortcut: 'Ctrl+V' },
    {
      key: 'pastePlain',
      label: 'Dán không định dạng',
      icon: ClipboardType,
      shortcut: 'Ctrl+Shift+V',
    },
  ]
  if (imagePos >= 0) {
    // Liên kết của ảnh nằm trong thuộc tính của ảnh.
    items.push({
      key: 'image',
      label: 'Thuộc tính của ảnh',
      icon: ImageIcon,
      separated: true,
    })
  } else {
    items.push(...linkContextMenuItems(current.isActive('link')))
    if (current.isActive('table')) {
      items.push(...tableContextMenuItems())
    }
  }
  void contextMenuRef.value?.open(event.clientX, event.clientY, items)
}

/** Phần liên kết của menu chuột phải: trên một liên kết thì có các lệnh như Word. */
function linkContextMenuItems(onLink: boolean): EditorMenuItem[] {
  if (!onLink) {
    return [{ key: 'linkEdit', label: 'Chèn liên kết…', icon: LinkIcon, separated: true }]
  }
  return [
    { key: 'linkEdit', label: 'Sửa liên kết…', icon: Pencil, separated: true },
    { key: 'linkOpen', label: 'Mở liên kết', icon: ExternalLink },
    { key: 'linkRemove', label: 'Gỡ liên kết', icon: Unlink },
  ]
}

/** Đi tới nơi liên kết tại con trỏ dẫn đến: điểm neo trong bài này, hoặc một tab mới. */
function openLinkAtCursor() {
  const href: string = editor.value?.getAttributes('link').href ?? ''
  if (href.startsWith('#')) {
    editor.value?.view.dom
      .querySelector(`[id="${CSS.escape(href.slice(1))}"]`)
      ?.scrollIntoView({ block: 'center' })
  } else if (href) {
    window.open(href, '_blank', 'noopener,noreferrer')
  }
}

/** Phần bảng của menu chuột phải, như Word: chèn và xóa bên cạnh, rồi tới các ô. */
function tableContextMenuItems(): EditorMenuItem[] {
  const item = (action: TableAction, label: string, icon: Component): EditorMenuItem => ({
    key: `${TABLE_MENU_PREFIX}${action}`,
    label,
    icon,
    disabled: !runTableAction(editor.value, action, true),
  })
  const group = (key: string, label: string, icon: Component, children: EditorMenuItem[]) => ({
    key,
    label,
    icon,
    children,
    disabled: children.every((child) => child.disabled),
  })
  return [
    {
      ...group('table-insert', 'Chèn', Plus, [
        item('addColumnBefore', 'Chèn cột bên trái', ArrowLeftToLine),
        item('addColumnAfter', 'Chèn cột bên phải', ArrowRightToLine),
        item('addRowBefore', 'Chèn hàng phía trên', ArrowUpToLine),
        item('addRowAfter', 'Chèn hàng phía dưới', ArrowDownToLine),
      ]),
      separated: true,
    },
    group('table-delete', 'Xóa', Trash2, [
      { ...item('deleteColumn', 'Xóa cột', Columns3), danger: true },
      { ...item('deleteRow', 'Xóa hàng', Rows3), danger: true },
      { ...item('deleteTable', 'Xóa bảng', Trash2), danger: true },
    ]),
    item('mergeCells', 'Gộp ô', TableCellsMerge),
    item('splitCell', 'Tách ô', TableCellsSplit),
    item('toggleHeaderRow', 'Bật / tắt hàng tiêu đề', PanelTop),
    { ...item('tableProperties', 'Thuộc tính của bảng…', TableIcon), separated: true },
  ]
}

function onContextMenuSelect(key: string) {
  if (key === 'image') {
    editSelectedImage()
  } else if (key.startsWith(TABLE_MENU_PREFIX)) {
    onTableAction({ key: key.slice(TABLE_MENU_PREFIX.length) })
  } else if (key === 'pastePlain') {
    void pastePlainText()
  } else if (key === 'linkEdit') {
    openLinkPopover()
  } else if (key === 'linkOpen') {
    openLinkAtCursor()
  } else if (key === 'linkRemove') {
    // Gỡ cả liên kết, kể cả khi chỉ có con trỏ nằm trong đó.
    editor.value?.chain().focus().extendMarkRange('link').unsetLink().run()
  } else {
    void runClipboard(key as 'cut' | 'copy' | 'paste')
  }
}

/** Mở phần chi tiết của ảnh đang được chọn (bấm vào ảnh là chọn ảnh đó). */
function editSelectedImage() {
  const selection = editor.value?.state.selection
  if (selection instanceof NodeSelection && selection.node.type.name === 'figureImage') {
    imageModalRef.value?.open(selection.from)
  }
}
</script>

<style scoped>
/* Cùng màu với KeywordHighlight ở ô tiêu đề và các ô SEO. */
:deep(.seo-keyword) {
  background: #fff1b8;
}

.rich-text-editor {
  border: 1px solid var(--ui-border-strong);
  border-radius: var(--ui-radius-md);
  background: var(--ui-surface);
  transition: all 0.2s cubic-bezier(0.645, 0.045, 0.355, 1);
}

.rich-text-editor:hover {
  border-color: var(--ui-primary);
}

.rich-text-editor:focus-within {
  border-color: var(--ui-primary);
  box-shadow: 0 0 0 4px var(--ui-primary-ring, rgba(2, 132, 199, 0.16));
}

.rich-text-editor.is-error,
.rich-text-editor.is-error:hover {
  border-color: var(--ui-danger);
}

.rich-text-editor.is-error:focus-within {
  border-color: var(--ui-danger);
}

.rich-text-editor.is-disabled {
  background: var(--ui-surface-soft);
  border-color: var(--ui-border-strong);
  opacity: 0.65;
  pointer-events: none;
}

.rich-text-editor.is-readonly {
  background: var(--ui-surface-soft);
}

.rich-text-editor.is-fullscreen {
  position: fixed;
  inset: 0;
  /* Trên Topbar/sidebar của admin (z-30), dưới UiModal (z-50: modal ảnh, bảng, xem trước), toast
     (z-60) và các popover/bảng màu (z-80). */
  z-index: 40;
  display: flex;
  flex-direction: column;
  border-radius: 0;
  overflow: hidden;
}

.rich-text-editor.is-fullscreen .rte-toolbar,
.rich-text-editor.is-fullscreen .rte-footer {
  flex-shrink: 0;
}

.rich-text-editor.is-fullscreen .rte-toolbar {
  border-radius: 0;
}

.rich-text-editor.is-fullscreen .rte-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.rich-text-editor.is-fullscreen .rte-content {
  min-height: 100%;
}

.rich-text-editor.is-fullscreen .rte-source-textarea {
  flex: 1;
  min-height: 0;
  resize: none;
  overflow-y: auto;
}

.rte-source-textarea {
  display: block;
  width: 100%;
  min-height: 284px;
  padding: 12px 16px;
  border: 0;
  outline: none;
  resize: vertical;
  font-family: 'Courier New', Consolas, monospace;
  font-size: 13px;
  line-height: 1.6;
  color: var(--ui-text);
  /* Trong suốt: nền và góc bo lấy của khung ngoài. */
  background: transparent;
}

.rte-divider {
  flex-shrink: 0;
  width: 1px;
  height: 18px;
  margin: 0 2px;
  background: var(--ui-border-strong);
}

.rte-menu-item {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 6px;
  color: var(--ui-text);
  font-size: 13px;
  line-height: 20px;
  text-align: left;
  cursor: pointer;
}

.rte-menu-item:hover:not(:disabled),
.rte-menu-item:focus-visible {
  background: var(--ui-surface-soft);
  outline: none;
}

.rte-menu-item:focus-visible {
  box-shadow: inset 0 0 0 2px var(--ui-primary);
}

.rte-menu-item.is-selected {
  background: var(--ui-primary-soft, var(--ui-surface-soft));
  color: var(--ui-primary);
  font-weight: 600;
}

.rte-menu-item.is-danger {
  color: var(--ui-danger);
}

.rte-menu-item:disabled {
  color: var(--ui-text-soft);
  opacity: 0.55;
  cursor: not-allowed;
}

.rte-menu-separator {
  height: 1px;
  margin: 4px 0;
  background: var(--ui-border);
}

.rte-text-button {
  padding: 2px 4px;
  border-radius: 4px;
  color: var(--ui-primary);
  font-size: 12px;
  cursor: pointer;
}

.rte-text-button:hover {
  text-decoration: underline;
}

.rte-text-button:focus-visible,
.rte-color-dot:focus-visible,
.rte-symbol-btn:focus-visible {
  outline: 2px solid var(--ui-primary);
  outline-offset: 1px;
}

.rte-color-input {
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}

.rte-symbol-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
  width: 216px;
}

.rte-symbol-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  font-size: 16px;
  cursor: pointer;
}

.rte-symbol-btn:hover {
  border-color: var(--ui-border-strong);
  background: var(--ui-surface-soft);
}

.rte-content :deep(.rte-page-break),
.rte-preview-content :deep(.rte-page-break) {
  margin: 14px 0;
  border-top: 2px dashed #bfbfbf;
  position: relative;
}

.rte-content :deep(.rte-page-break)::after {
  content: 'Ngắt trang';
  position: absolute;
  top: -10px;
  left: 50%;
  transform: translateX(-50%);
  padding: 0 8px;
  font-size: 11px;
  color: #8c8c8c;
  background: var(--ui-surface);
}

.show-blocks .rte-content :deep(p),
.show-blocks .rte-content :deep(h1),
.show-blocks .rte-content :deep(h2),
.show-blocks .rte-content :deep(h3),
.show-blocks .rte-content :deep(h4),
.show-blocks .rte-content :deep(h5),
.show-blocks .rte-content :deep(h6),
.show-blocks .rte-content :deep(blockquote),
.show-blocks .rte-content :deep(ul),
.show-blocks .rte-content :deep(ol),
.show-blocks .rte-content :deep(table),
.show-blocks .rte-content :deep(figure) {
  outline: 1px dashed #91caff;
  outline-offset: 2px;
}

/* UiModal tự cuộn phần thân nên khung xem trước không cần chiều cao tối đa riêng. */
.rte-preview-content {
  line-height: 1.7;
  color: var(--ui-text);
  font-size: 15px;
}

.rte-preview-content :deep(img) {
  max-width: 100%;
  height: auto;
  box-sizing: border-box;
}

.rte-preview-content :deep(table) {
  width: 100%;
  max-width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

/* Kiểu chữ nền của nội dung: bản gốc lấy từ ant-typography; ở đây Tailwind preflight xóa hết
   margin, cỡ tiêu đề và dấu đầu dòng nên phải khai báo lại. Tiêu đề, danh sách, trích dẫn và
   liên kết theo SafeHtmlContent của trang công khai. */
:is(.rte-content, .rte-preview-content) :deep(p) {
  margin: 0 0 1em;
}

:is(.rte-content, .rte-preview-content) :deep(:is(h1, h2, h3, h4, h5, h6)) {
  margin: 1.5em 0 0.6em;
  font-weight: 900;
  line-height: 1.2;
}
:is(.rte-content, .rte-preview-content) :deep(:is(h1, h2, h3, h4, h5, h6):first-child) {
  margin-top: 0;
}
:is(.rte-content, .rte-preview-content) :deep(h1) {
  font-size: 2rem;
}
:is(.rte-content, .rte-preview-content) :deep(h2) {
  font-size: 1.5rem;
}
:is(.rte-content, .rte-preview-content) :deep(h3) {
  font-size: 1.25rem;
}
:is(.rte-content, .rte-preview-content) :deep(h4) {
  font-size: 1.125rem;
}
:is(.rte-content, .rte-preview-content) :deep(h5) {
  font-size: 1rem;
  font-weight: 700;
}
:is(.rte-content, .rte-preview-content) :deep(h6) {
  font-size: 0.9em;
  font-weight: 700;
}

:is(.rte-content, .rte-preview-content) :deep(:is(ul, ol)) {
  margin: 0 0 1em;
  padding-left: 1.5rem;
}
:is(.rte-content, .rte-preview-content) :deep(ul) {
  list-style: disc;
}
:is(.rte-content, .rte-preview-content) :deep(ul ul) {
  list-style: circle;
}
:is(.rte-content, .rte-preview-content) :deep(ol) {
  list-style: decimal;
}
:is(.rte-content, .rte-preview-content) :deep(li > :is(p, ul, ol)) {
  margin-bottom: 0;
}

:is(.rte-content, .rte-preview-content) :deep(a) {
  color: var(--ui-primary);
  text-decoration: underline;
}

/* Trích dẫn trông như ngoài trang công khai. */
:is(.rte-content, .rte-preview-content) :deep(blockquote) {
  margin: 1.5rem 0;
  padding-left: 1rem;
  border-left: 4px solid var(--ui-text);
  font-size: 1.125rem;
  font-weight: 700;
}
:is(.rte-content, .rte-preview-content) :deep(blockquote > :last-child) {
  margin-bottom: 0;
}

:is(.rte-content, .rte-preview-content) :deep(code) {
  padding: 0.1em 0.35em;
  border: 1px solid var(--ui-border);
  border-radius: 4px;
  background: var(--ui-surface-soft);
  font-family: 'Courier New', Consolas, monospace;
  font-size: 0.9em;
}
:is(.rte-content, .rte-preview-content) :deep(pre) {
  margin: 0 0 1em;
  padding: 1rem;
  overflow: auto;
  border-radius: 0.75rem;
  background: #0f172a;
  color: #fff;
}
:is(.rte-content, .rte-preview-content) :deep(pre code) {
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
}

:is(.rte-content, .rte-preview-content) :deep(hr) {
  margin: 1.5em 0;
  border: 0;
  border-top: 1px solid var(--ui-border-strong);
}
.rte-content :deep(:is(hr, .rte-page-break).ProseMirror-selectednode) {
  border-top-color: var(--ui-primary);
}

.rte-preview-content :deep(figure) {
  margin: 0 0 1em;
}

/* Đoạn văn được tô nền: chữ không dính mép, các đoạn liền nhau thì nền nối liền như Word. */
:is(.rte-content, .rte-preview-content)
  :deep(:is(p, h1, h2, h3, h4, h5, h6)[style*='background-color']) {
  padding: 8px 12px;
}
:is(.rte-content, .rte-preview-content)
  :deep(
    :is(p, h1, h2, h3, h4, h5, h6)[style*='background-color']:has(
        + :is(p, h1, h2, h3, h4, h5, h6)[style*='background-color']
      )
  ) {
  margin-bottom: 0;
}
:is(.rte-content, .rte-preview-content)
  :deep(
    :is(p, h1, h2, h3, h4, h5, h6)[style*='background-color']
      + :is(p, h1, h2, h3, h4, h5, h6)[style*='background-color']
  ) {
  margin-top: 0;
}

.rte-preview-content :deep(div[data-special-container]) {
  box-sizing: border-box;
  max-width: 100%;
}

.rte-preview-content :deep(:is(table, div[data-special-container])[data-align='center']) {
  margin-inline: auto;
}

.rte-preview-content :deep(:is(table, div[data-special-container])[data-align='right']) {
  margin-left: auto;
}

.rte-preview-content :deep(table:not([data-borderless='true'])) th,
.rte-preview-content :deep(table:not([data-borderless='true'])) td {
  border: 1px solid var(--ui-border-strong);
}

.rte-preview-content :deep(th),
.rte-preview-content :deep(td) {
  padding: 6px 10px;
}

.rte-toolbar {
  min-width: 0;
  margin: 0;
  padding: 6px 8px;
  border: 0;
  border-bottom: 1px solid var(--ui-border);
  /* Nền đặc để chữ không lộ qua khi thanh công cụ đang ghim. */
  background: var(--ui-surface-soft);
  /* style.css đặt `font: inherit` cho button/select (không nằm trong layer nên thắng text-xs):
     cỡ chữ của các nút và ô chọn lấy từ đây. */
  font-size: 12px;
  line-height: 1.5;
  border-radius: calc(var(--ui-radius-md) - 1px) calc(var(--ui-radius-md) - 1px) 0 0;
}

/* Bài dài: thanh công cụ ghim ở mép trên vùng cuộn khi cuộn qua nội dung (đặt
   --rte-toolbar-top nếu phía trên có thanh cố định khác). Màn hẹp không ghim, vì ở đó thanh
   xuống nhiều hàng và che gần hết màn hình. */
@media (min-width: 768px) {
  .rich-text-editor:not(.is-fullscreen) .rte-toolbar {
    position: sticky;
    top: var(--rte-toolbar-top, 0px);
    z-index: 9;
  }
}

.rte-indicator-bar {
  width: 14px;
  height: 2.5px;
  border-radius: 1px;
  margin-top: 1px;
}

.rte-color-dot {
  width: 22px;
  height: 22px;
  border: 1px solid var(--ui-border-strong);
  border-radius: 6px;
  cursor: pointer;
  transition: transform 0.1s;
}

.rte-color-dot:hover {
  transform: scale(1.15);
}

.rte-color-dot.is-active {
  outline: 2px solid var(--ui-primary);
}

.rte-content {
  padding: 12px 16px;
  min-height: 260px;
}

.rte-content--fixed-width :deep(.ProseMirror) {
  max-width: var(--rte-content-width);
  margin-inline: auto;
}

.rte-content :deep(.ProseMirror) {
  min-height: 260px;
  outline: none;
  line-height: 1.7;
  color: var(--ui-text);
  font-size: 15px;
}

/* only-child: vài dòng trống liên tiếp vẫn là "empty" với TipTap, khi đó không vẽ placeholder. */
.rte-content--empty :deep(.ProseMirror > p:only-child::before) {
  content: v-bind(placeholderText);
  color: var(--ui-text-soft);
  pointer-events: none;
  float: left;
  height: 0;
}

.rte-content :deep(img) {
  max-width: 100%;
  height: auto;
  box-sizing: border-box;
  cursor: default;
}

/* Ảnh: khung rộng bằng ảnh để chú thích nằm ngay dưới ảnh (như ngoài trang). */
.rte-content :deep(.rte-figure-wrap) {
  display: flex;
  width: 100%;
  justify-content: flex-start;
}
.rte-content :deep(.rte-figure-wrap[data-align='center']) {
  justify-content: center;
}
.rte-content :deep(.rte-figure-wrap[data-align='right']) {
  justify-content: flex-end;
}
.rte-content :deep(.rte-figure-inner) {
  min-width: min(100%, 12rem);
  max-width: 100%;
}
.rte-content :deep(.rte-figure-inner img) {
  display: block;
}
.rte-content :deep(.rte-figure-wrap[data-align='center'] img) {
  margin-inline: auto;
}
.rte-content :deep(.rte-figure-wrap[data-align='right'] img) {
  margin-left: auto;
}

.rte-content :deep(.rte-figure-wrap.ProseMirror-selectednode img) {
  outline: 2px solid var(--ui-primary);
  outline-offset: 2px;
}

/* Chiều cao chọn riêng so với chiều rộng thì cắt ảnh thay vì kéo méo. */
.rte-content :deep(.rte-figure-wrap img),
.rte-preview-content :deep(figure img) {
  object-fit: cover;
}

/* Ảnh có chữ chạy bên cạnh, dàn như ngoài trang. */
.rte-content :deep(.rte-figure-wrap[data-align^='wrap-']) {
  width: fit-content;
  max-width: 60%;
}
.rte-preview-content :deep(figure[data-align^='wrap-']) {
  max-width: 60%;
}
.rte-content :deep(.rte-figure-wrap[data-align='wrap-left']),
.rte-preview-content :deep(figure[data-align='wrap-left']) {
  float: left;
  margin: 4px 24px 12px 0;
}
.rte-content :deep(.rte-figure-wrap[data-align='wrap-right']),
.rte-preview-content :deep(figure[data-align='wrap-right']) {
  float: right;
  margin: 4px 0 12px 24px;
}
/* Danh sách và trích dẫn giữ nguyên khối bên cạnh ảnh; khối rộng thì bắt đầu bên dưới ảnh. */
:is(.rte-content, .rte-preview-content) :deep([data-align^='wrap-'] ~ :is(ul, ol, blockquote)) {
  display: flow-root;
}
:is(.rte-content, .rte-preview-content)
  :deep(
    [data-align^='wrap-']
      ~ :is(
        table,
        .tableWrapper,
        div[data-special-container],
        div[data-youtube-video],
        hr,
        .rte-page-break,
        .rte-figure-wrap,
        figure
      )
  ) {
  clear: both;
}
/* Khung bao quanh ảnh kiểu này cao bằng ảnh. */
:is(.rte-content, .rte-preview-content)
  :deep(:is(.ProseMirror, div, blockquote):has(> [data-align^='wrap-'])) {
  display: flow-root;
}

/* Khoảng cách quanh ảnh nhập trong popup: trên/dưới đúng số đã nhập, vì margin của khối kế bên
   nhường chỗ. Hai bên: tính từ mép cột, hoặc từ phần chữ chạy cạnh ảnh. */
.rte-content :deep(.rte-figure-wrap[style*='--image-vspace']) {
  margin-block: var(--image-vspace);
}
.rte-content :deep(:has(+ .rte-figure-wrap[style*='--image-vspace']:not([data-align^='wrap-']))) {
  margin-bottom: 0;
}
.rte-content
  :deep(
    .rte-figure-wrap[style*='--image-vspace']:not([data-align^='wrap-'])
      + :not(.rte-figure-wrap[style*='--image-vspace'])
  ) {
  margin-top: 0;
}
.rte-content :deep(.rte-figure-wrap[data-align='left'][style*='--image-hspace']) {
  padding-left: var(--image-hspace);
}
.rte-content :deep(.rte-figure-wrap[data-align='right'][style*='--image-hspace']) {
  padding-right: var(--image-hspace);
}
.rte-content :deep(.rte-figure-wrap[data-align='wrap-left'][style*='--image-hspace']) {
  margin-right: var(--image-hspace);
}
.rte-content :deep(.rte-figure-wrap[data-align='wrap-right'][style*='--image-hspace']) {
  margin-left: var(--image-hspace);
}

.rte-preview-content :deep(figure[style*='--image-vspace']) {
  margin-block: var(--image-vspace);
}
.rte-preview-content :deep(:has(+ figure[style*='--image-vspace']:not([data-align^='wrap-']))) {
  margin-bottom: 0;
}
.rte-preview-content
  :deep(
    figure[style*='--image-vspace']:not([data-align^='wrap-'])
      + :not(figure[style*='--image-vspace'])
  ) {
  margin-top: 0;
}
.rte-preview-content :deep(figure[data-align='left'][style*='--image-hspace']) {
  max-width: calc(100% - var(--image-hspace));
  margin-left: var(--image-hspace);
}
.rte-preview-content :deep(figure[data-align='right'][style*='--image-hspace']) {
  max-width: calc(100% - var(--image-hspace));
  margin-right: var(--image-hspace);
}
.rte-preview-content :deep(figure[data-align='wrap-left'][style*='--image-hspace']) {
  margin-right: var(--image-hspace);
}
.rte-preview-content :deep(figure[data-align='wrap-right'][style*='--image-hspace']) {
  margin-left: var(--image-hspace);
}

:is(.rte-content, .rte-preview-content) :deep(figure[data-align='center']) {
  text-align: center;
}
:is(.rte-content, .rte-preview-content) :deep(figure[data-align='right']) {
  text-align: right;
}
:is(.rte-content, .rte-preview-content) :deep(figure[data-align='left']) {
  text-align: left;
}
/* Preflight đặt img là block: căn ảnh trong <figure> bằng margin thay cho text-align. */
.rte-preview-content :deep(figure[data-align='center'] img) {
  margin-inline: auto;
}
.rte-preview-content :deep(figure[data-align='right'] img) {
  margin-left: auto;
}

:is(.rte-content, .rte-preview-content) :deep(figcaption),
.rte-content :deep(.rte-figcaption) {
  font-size: 13px;
  color: var(--ui-text-soft);
  text-align: center;
  font-style: italic;
  margin-top: 6px;
  line-height: 1.5;
  padding: 0 8px;
}
.rte-content :deep(.rte-figure-wrap .rte-figcaption) {
  /* Lấy độ rộng của ảnh thay vì nới rộng ảnh. */
  box-sizing: border-box;
  width: 0;
  min-width: 100%;
}

.rte-content :deep(img[style*='text-align: center']),
.rte-content :deep(img[style*='text-align:center']) {
  display: block;
  margin-left: auto;
  margin-right: auto;
}
.rte-content :deep(img[style*='text-align: right']),
.rte-content :deep(img[style*='text-align:right']) {
  display: block;
  margin-left: auto;
  margin-right: 0;
}
.rte-content :deep(img[style*='text-align: left']),
.rte-content :deep(img[style*='text-align:left']) {
  display: block;
  margin-left: 0;
  margin-right: auto;
}

:is(.rte-content, .rte-preview-content) :deep(div[data-youtube-video]) {
  margin: 1em 0;
}

:is(.rte-content, .rte-preview-content) :deep(div[data-youtube-video] iframe) {
  display: block;
  max-width: 100%;
  border: 0;
  border-radius: 6px;
}

.rte-content :deep(div[data-youtube-video].ProseMirror-selectednode iframe) {
  outline: 2px solid var(--ui-primary);
  outline-offset: 2px;
}

/* Special Container: kéo mép tự do để đổi độ rộng (tính theo %, hiện số trong lúc kéo). */
.rte-content :deep(.rte-special-container) {
  position: relative;
  box-sizing: border-box;
  max-width: 100%;
}

.rte-content :deep(.rte-special-container__handle) {
  position: absolute;
  top: 0;
  right: -4px;
  bottom: 0;
  width: 7px;
  cursor: ew-resize;
  z-index: 10;
}

.rte-content :deep(.rte-special-container[data-align='right'] > .rte-special-container__handle) {
  right: auto;
  left: -4px;
}

.rte-content :deep(.rte-special-container[data-align='center']),
.rte-content :deep(table[data-align='center']) {
  margin-inline: auto;
}

.rte-content :deep(.rte-special-container[data-align='right']),
.rte-content :deep(table[data-align='right']) {
  margin-left: auto;
}

.rte-content :deep(.rte-special-container__handle)::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 2px;
  width: 3px;
  height: 28px;
  max-height: 100%;
  border-radius: 2px;
  background: var(--ui-primary);
  opacity: 0;
  transform: translateY(-50%);
  transition: opacity 0.15s;
}

.rte-content :deep(.rte-special-container:hover > .rte-special-container__handle)::after,
.rte-content :deep(.rte-special-container.is-resizing > .rte-special-container__handle)::after {
  opacity: 1;
}

.rte-content :deep(.rte-special-container.is-resizing) {
  user-select: none;
}

.rte-content :deep(.rte-special-container[data-width])::before {
  content: attr(data-width);
  position: absolute;
  top: 2px;
  right: 8px;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--ui-primary);
  color: #fff;
  font-size: 11px;
  line-height: 18px;
  z-index: 11;
}

.is-readonly .rte-content :deep(.rte-special-container__handle) {
  display: none;
}

.rte-content :deep(.tableWrapper) {
  overflow-x: auto;
  overflow-y: hidden;
  max-width: 100%;
  margin: 1em 0;
}

.rte-content :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 0;
  table-layout: fixed;
}

.rte-content :deep(th),
.rte-content :deep(td) {
  position: relative;
  border: 1px solid var(--ui-border-strong);
  padding: 6px 10px;
  min-width: 40px;
  vertical-align: top;
}

/* Ô/bảng không viền: hiện nét đứt rất mờ khi đang soạn để nhìn thấy ô, ra Preview/In sẽ ẩn hoàn toàn. */
.rte-content :deep(table[data-borderless='true'] th),
.rte-content :deep(table[data-borderless='true'] td),
.rte-content :deep(th[style*='border-style: none']),
.rte-content :deep(td[style*='border-style: none']) {
  outline: 1px dashed rgba(0, 0, 0, 0.14);
  outline-offset: -1px;
}

.rte-content :deep(.column-resize-handle) {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 3px;
  background-color: var(--ui-primary);
  pointer-events: none;
  z-index: 20;
}

.rte-content :deep(.resize-cursor) {
  cursor: col-resize;
}

.rte-body {
  position: relative;
  /* Giữ z-index của các tay kéo ở bên trong, nằm dưới thanh công cụ đang ghim. */
  isolation: isolate;
}

.rte-row-resize-guide {
  position: absolute;
  left: 0;
  right: 0;
  height: 2px;
  background-color: var(--ui-primary);
  pointer-events: none;
  z-index: 30;
}

.rte-body.is-row-resizing,
.rte-body.is-row-resizing :deep(*) {
  cursor: row-resize !important;
  user-select: none;
}
.rte-content :deep(td p),
.rte-content :deep(th p) {
  margin: 0;
}

.rte-content :deep(.selectedCell) {
  background: var(--ui-primary-soft, rgba(2, 132, 199, 0.12));
}

.rte-content :deep(th) {
  background: var(--ui-surface-soft);
  font-weight: 600;
}

.rte-footer {
  padding: 4px 12px;
  border-top: 1px solid var(--ui-border);
  text-align: right;
}

/* Chế độ xem: ảnh, video đang được chọn không hiện viền. */
.is-readonly .rte-content :deep(.rte-figure-wrap.ProseMirror-selectednode img),
.is-readonly .rte-content :deep(div[data-youtube-video].ProseMirror-selectednode iframe) {
  outline: none;
}
</style>
