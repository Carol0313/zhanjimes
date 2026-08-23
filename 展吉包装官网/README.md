# 展吉包装官网

上海展吉包装制品有限公司官方网站：精品灰板裱糊礼盒定制展示与获客站。

域名：https://zhanjipacks.com/（apex；www 证书未覆盖前请勿把广告指向 www）

## 技术栈

- React 19 + TypeScript + Vite 7
- React Router 7
- Tailwind CSS 3

## 本地开发

```bash
npm install
npm run dev
```

构建：

```bash
npm run build
npm run preview
```

图片优化（生成 WebP / favicon / OG 图）：

```bash
python scripts/optimize_images.py
```

## 联系表单

默认通过 [FormSubmit](https://formsubmit.co) 将留言发送到 `582382055@qq.com`（首次使用需在邮箱点确认）。

也可改用 Formspree：复制 `.env.example` 为 `.env`，填入：

```
VITE_FORMSPREE_ID=你的表单ID
```

## 主要路由

| 路径 | 说明 |
|------|------|
| `/` | 首页（含关于、工艺、联系锚点） |
| `/products` | 产品中心 |
| `/products/:slug` | 产品详情 |
| `/cases` | 案例列表 |
| `/cases/:id` | 案例详情 |
| `/about` | 关于我们（主体 / 备案公示） |
| `/privacy` | 隐私政策 |
| `/lp/premium-gift-box` | 百度搜索推广落地页 |
