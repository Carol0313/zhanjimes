# 现在先做什么（对照 2026-08-23 后台）

后台已经是「上海展吉」账户，余额约 **810.25 元**，合规信用值 100，搜索推广日预算 **60 元** 已建好。首页数据全是 0，账户名旁边黄标 **未通过审核**。

新站 `zhanjipacks.com` 可以投，但不要把广告指向 `www.zhanjipacks.com`：该主机证书实际签给 `mes.zhanjipacks.com`，百度审核机器人打不开，创意/网址会反复拒审。

## 今天在后台点的 4 件事

1. **账户中心 → 资质管理**
   - 点开黄标「未通过审核」，看驳回原因（过期执照、缺行业资质、网址不合格，都走这里）。
   - 营业执照主体必须和投放主体一致。域名备案主体是 **上海展吉包装设计有限公司**（沪ICP备2026039026号-1）；官网对外写的是 **上海展吉包装制品有限公司**。若审核写「主体不一致」，用与执照/备案一致的那一家重新传资质，或在网站「关于我们」说明两家关系。
2. **网址管理 / 推广落地页**
   - 添加并验证：`https://zhanjipacks.com`（不要填 www）。
   - 站点验证：文件放到本仓库 `public/` 后重新部署，或把验证码写入 `.env` 的 `VITE_BAIDU_SITE_VERIFY`。
   - 旧站（如 `shzhanji.com`）创意全部暂停或改链到新落地页。
3. **先不要开信息流**
   - 信息流预算显示「不限」，新站过审前开信息流会空烧。电商推广也不用申请。
   - 只做搜索推广。日预算可先维持 60，跑通后再加到 80。
4. **工具中心 → 转化追踪 + 百度统计**
   - 按 [02-tracking-setup.md](./02-tracking-setup.md) 拿到 HM ID 和转化 token，部署后再测表单。

## 网站侧已经备好的

部署本分支后即可给审核看：

| 页面 | 作用 |
|------|------|
| https://zhanjipacks.com | 官网首页（HTTPS 正常） |
| https://zhanjipacks.com/about | 主体、备案号、地址电话 |
| https://zhanjipacks.com/privacy | 隐私政策（表单站需要） |
| https://zhanjipacks.com/lp/premium-gift-box | 搜索广告落地页 |
| 页脚 | 沪ICP备2026039026号-1 |

统计代码要等你把 ID 填进服务器 `.env` 并重新构建才会出现。

## 过审后再建计划

资质变绿、新域名「已通过」之后，按 [03-campaign-build.md](./03-campaign-build.md) 建计划 A（贵州），落地页用：

```
https://zhanjipacks.com/lp/premium-gift-box?utm_source=baidu&utm_medium=cpc&utm_campaign=gz_giftbox
```

未过审时不要点「启用计划」，避免余额被无效点击打光。
