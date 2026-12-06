# 云纪的小窝 (`blog.sqnori.com`)

基于 [Astro](https://astro.build) + [Fuwari](https://github.com/saicaca/fuwari) 构建的个人博客，面向 Cloudflare Pages 零成本托管，并与 `readme.sqnori.com`、`counter.sqnori.com`、`img.sqnori.com` 联动。

## 日常常用命令

```powershell
# 本地启动预览（页脚计数器在开发模式下自动带 &peek=1，不污染真实计数）
pnpm dev

# 新建文章草稿
pnpm new-post <slug>

# 类型检查 + 静态构建 + Pagefind 全文搜索索引
pnpm check
pnpm build

# 本地预览生产构建结果
pnpm preview
```

## 关键文件位置

- 模块化设计契约与扩展规范：`docs/UI_CONTRACT.md`（后续新增任何功能请先读此规范）
- 标准 UI 积木库：`src/components/ui/`（`SectionCard` / `SubCard` / `StatusPill` / `EmptySlot` / `SideWidget` / `ThemePicture`）
- 站点信息、导航栏、个人名片与 Giscus 评论配置：`src/config.ts`
- 首页欢迎手账条与随机小纸条：`src/components/HomeHeroStrip.astro`
- 博文目录：`src/content/posts/`
- 友链名单与本站名片：`src/data/friends.ts`（当前预留空数组，确认好朋友意向后再追加）
- 作品页数据源：`src/data/projects.ts`（构建时自动拉取 `https://readme.sqnori.com/api/suite`，离线自动回退）
- 关于页内容与素材版权声明：`src/content/spec/about.md`
- Cloudflare Pages 缓存与响应头：`public/_headers`

## 1. 部署到 Cloudflare Pages（零成本）

1. 将本目录推送到你的 GitHub 仓库（如 `Unnori/unnori-blog`）。
2. 打开 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，选择你的博客仓库。
3. 构建参数填写：
   - **Framework preset**：`Astro`
   - **Build command**：`pnpm run build`
   - **Build output directory**：`dist`
   - **Environment variables**：`NODE_VERSION` = `22`
4. 首次部署完成后，在项目 **Custom domains** 中绑定 `blog.sqnori.com`（同账号 Cloudflare DNS 会自动配好 CNAME 与 HTTPS）。

> 也可以在本地登录 Cloudflare 后直接用 CLI 手动部署预览：`pnpm run build` 后运行 `npx wrangler pages deploy dist --project-name unnori-blog`。

## 2. 开启 Giscus 评论区（30 秒）

1. 在你的博客 GitHub 公开仓库进入 **Settings → Features**，勾选 **Discussions**。
2. 前往 [giscus.app/zh-CN](https://giscus.app/zh-CN) 输入仓库名 `Unnori/unnori-blog`，选择 `Announcements` 分类与 `pathname` 映射，复制生成的 `data-repo-id` 和 `data-category-id`。
3. 填入 `src/config.ts` 的 `giscusConfig` 并将 `enable` 改为 `true`，推送代码即刻在全部文章页与友链页生效（已自动适配 Swup 无刷新跳转与亮/暗主题同步）。

## 3. 与 GitHub 主页 RSS 联动

本博客构建时会自动生成标准 RSS：`https://blog.sqnori.com/rss.xml`（包含标题、时间、摘要、分类与标签，且在 `public/_headers` 中设置了 10 分钟边缘缓存）。上线后即可在 `readme.sqnori.com` Worker 新增 `/svg/blog-rss` 路由，把最新文章直接渲染成手账风明暗自适应 SVG 挂进 `Unnori/Unnori` GitHub 主页。
