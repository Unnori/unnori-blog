# 云纪的小窝 · 模块化前端设计契约 (`UI_CONTRACT`)

本契约规定「云纪的小窝」所有页面、侧边栏小组件和未来复杂互动功能的视觉与代码边界。**无论后续接入多复杂的业务逻辑（在线状态面板、Steam 最近游玩、音乐播放条、小工具、数据图表等），前端壳子必须遵守本契约**，确保全站永远像同一位设计师的作品，不出现割裂或“缝合怪”。

---

## 一、三层解耦架构

```text
第 1 层：设计令牌（Tokens）
  └─ src/styles/variables.styl & src/styles/main.css
     唯一真源：全站色彩均由 --hue 动态推导（OKLCH），自动支持亮/暗模式与访客自由换色。

第 2 层：UI 积木库（Primitives）
  └─ src/components/ui/
     只负责外观壳子、层级、圆角、留白与交互微反馈，不含任何业务逻辑。

第 3 层：业务功能与页面（Features & Pages）
  ├─ src/data/          # 静态/构建期数据源（友链、作品快照等）
  ├─ src/features/      # 未来复杂交互模块（如 status/、steam/、music/、tools/）
  └─ src/pages/         # 路由装配：把数据/功能塞进 ui/ 积木里呈现
```

---

## 二、标准 UI 积木清单（`src/components/ui/`）

新增页面或复杂组件时，优先从以下 6 个标准积木组合，**不要在业务页面里重复手写卡片外框、标题竖条和虚线占位样式**：

| 组件 | 用途 | 关键 Props / Slots |
| :--- | :--- | :--- |
| `SectionCard.astro` | 页面主区块 / 功能面板外壳 | `title`, `subtitle`, `badge`, `headingLevel` (`h1`\|`h2`\|`h3`), `accent`, `compact`, `slot="actions"` |
| `SubCard.astro` | 内嵌卡片（友链、作品项、状态指标、工具卡片） | `href`, `external`, `interactive`, `padding` (`sm`\|`md`) |
| `StatusPill.astro` | 语义状态胶囊（分类、版本、在线状态、标签） | `tone` (`primary`\|`sakura`\|`sky`\|`mint`\|`amber`\|`muted`), `dot`, `mono`, `size` (`xs`\|`sm`) |
| `UnnoriIcon.astro` / `.svelte` | 作坊统一双色矢量图标（源自 `unnori-icon-kit` Phosphor `duotone` + 自绘四角星） | `name` (`IconId`), `class` |
| `EmptySlot.astro` | 空态 / 未配置 / 接口降级占位槽 | `title`, `description`, `stickerSrc`, `stickerAlt`, `icon`, 默认插槽 |
| `SideWidget.astro` | 侧边栏可插拔小组件外壳（与分类/标签栏同节奏） | `title`, `badge` |
| `ThemePicture.astro` | 明暗双版本远程 SVG/图片（响应站点手动切换 `html.dark`） | `lightSrc`, `darkSrc`, `alt`, `width`, `height`, `imgClass` |

> **Svelte 交互岛约定**：如果某个复杂功能需要用 `.svelte` 实现客户端状态（轮询、筛选、表单等），外层容器仍用 `SectionCard` / `SideWidget` 包裹，Svelte 内部子卡片与占位块直接复用全局类名 `.ui-subcard`、`.ui-subcard-interactive`、`.ui-slot-box` 和 CSS 变量。

---

## 三、语义令牌与视觉红线

### 1. 必须使用的语义令牌
- **主表面**：`var(--card-bg)`（外卡片）、`var(--surface-subtle)`（内嵌子卡）、`var(--surface-subtle-hover)`（交互悬停）
- **边框与虚线**：`var(--surface-border)`（细线边框）、`var(--surface-dashed-border)`（空态/槽位虚线）
- **主题强调**：`var(--primary)`、`var(--btn-regular-bg)`、`var(--btn-content)`
- **文字层级**：`.text-90` / `.text-75` / `.text-50` / `.text-30`（自动反转亮暗模式）
- **圆角三阶梯**：外卡 `var(--radius-large)` (`1rem`) → 内嵌子卡 `var(--radius-medium)` (`0.75rem`) → 胶囊/小标签 `var(--radius-small)` (`0.5rem`)
- **字体角色**：正文与标题统一走 `LXGW WenKai Screen`（霞鹜文楷屏幕阅读版，温润手账感），代码/版本号/包名走 `JetBrains Mono Variable`

### 2. 禁止踩的雷区
- **禁止**在业务组件里硬编码 `#ffffff`、`#111111`、`#f5f5f5` 等写死的背景色或文字色（会导致暗黑模式和访客拖动 `--hue` 主题色滑块时割裂）。
- **禁止**只用 HTML `<picture media="(prefers-color-scheme: dark)">` 来切换亮/暗 SVG——因为访客会点击站点右上角按钮手动切暗黑模式（给 `<html>` 增删 `.dark`），必须使用 `ThemePicture.astro` 或 Tailwind `dark:` 响应手动切换。
- **禁止**无固定尺寸的远程图片引起页面抖动（远程贴纸、计数器、SVG 卡片外层必须给明确 `width`/`height` 或 `min-h` 占位）。
- **禁止**给每个小元素滥加花哨入场动画、全大写英文标签头或高饱和霓虹渐变装饰，保持「清爽手账极客」的克制留白。

---

## 四、未来新增复杂功能的 4 步标准流程

以未来接入“云纪在线状态 / Steam 最近游玩 / 音乐卡片”为例：

1. **隔离逻辑**：在 `src/features/<feature-name>/` 下写数据拉取与交互逻辑（支持超时与离线降级，绝不阻塞静态构建或渲染出白屏报错）。
2. **套用积木**：页面级用 `SectionCard` + `SubCard` + `StatusPill`，侧边栏级用 `SideWidget`；无数据或离线时统一用 `EmptySlot` 兜底。
3. **适配 Swup 无刷新路由**：若功能包含客户端 DOM 绑定脚本，必须同时监听 `window.swup?.hooks?.on("page:view", init)`，避免从首页点进新页面后交互失效（参考 `src/components/misc/GiscusComments.astro`）。
4. **合规验收**：运行 `pnpm run check && pnpm run build`，确认亮/暗模式与拖动色相滑块时视觉和谐；若引入画师 `@十一飒` 约稿表情包（`Nori_*.webp`），须保持「关于页」既有画师署名与条款不变。
