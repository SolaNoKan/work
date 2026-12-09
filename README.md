# 视，听与文字。（work.souletter.com）

> 已从停更的 Maverick（Python 3.7 + GitHub Pages）迁移至 **Astro 5 + Cloudflare Workers Static Assets**。  
> 原始 Maverick 历史提交完整保留在 `legacy-maverick` 分支。

## 日常写作

在 `src/content/posts/` 下新建 `.md` 文件（例如 `my-new-post.md`）：

```markdown
---
title: "文章标题"
date: "2026-12-09T16:00:00+08:00"
author: "娲"
excerpt: "一句话摘要"
categories:
  - "Impressions"
tags:
  - "Impressions"
---

正文内容……
```

## 本地预览与构建

```bash
npm install
npm run dev      # 本地预览 http://localhost:4321
npm run build    # 构建静态产物到 dist/
```

## 部署到 Cloudflare

- **方式一（推荐）：Cloudflare Workers Builds**  
  在 Cloudflare Dashboard → Workers & Pages → `work-blog` → Settings → Builds 连接 GitHub 仓库 `SolaNoKan/work`（`main` 分支），构建命令 `npm run build`，以后 `git push` 即自动构建发布。
- **方式二：本地 Wrangler 部署**  
  ```bash
  npm run deploy   # 等价于 astro build && wrangler deploy
  ```
- **方式三：GitHub Actions**  
  模板位于 [`docs/github-actions-deploy.yml`](./docs/github-actions-deploy.yml)。如需启用，将其复制到 `.github/workflows/deploy.yml` 并在仓库 Secrets 中配置 `CLOUDFLARE_API_TOKEN` 与 `CLOUDFLARE_ACCOUNT_ID`。
