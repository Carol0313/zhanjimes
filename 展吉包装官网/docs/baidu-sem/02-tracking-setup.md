# 百度统计 & 转化追踪安装

网站代码已预留环境变量与埋点。你只需在后台拿到 ID，写入 `.env` 并重新部署。

## 1. 百度统计（必做）

1. 打开 [https://tongji.baidu.com](https://tongji.baidu.com) 用同一企业账号登录
2. 新增网站：`zhanjipacks.com`（不要填 www）
3. 复制统计代码里的 **HM ID**（`hm.js?` 后面那串）
4. 写入项目 `.env`：
   ```
   VITE_BAIDU_HM_ID=你的HM_ID
   ```
5. 构建部署后，在百度统计「实时访客」打开官网，应能看到自己

## 2. 搜索推广转化追踪（必做）

1. 登录 [e.baidu.com](https://e.baidu.com) → 搜索推广
2. **工具中心 → 转化追踪 → 新建**
3. 追踪目标选 **网页**，接入方式选 **JS 布码**
4. 复制后台给出的 **production token**（示例形如 `_f7L2XwGXjyszb4d1e2oxPybgD`）
5. 写入 `.env`：
   ```
   VITE_BAIDU_CONVERT_TOKEN=你的production_token
   ```

### 本站已绑定的转化事件

| 行为 | 事件 | AGL convertType |
|------|------|-----------------|
| 询价表单提交成功 | 主转化 | 5（表单） |
| 复制微信号 | 次转化 | 1（咨询） |
| 点击拨打电话 | 次转化 | 2（电话） |

表单提交成功后还会向百度统计推送自定义事件 `inquiry / submit`。

## 3. 自测清单（开消耗前）

- [ ] 打开任意页面，百度统计实时访客有人
- [ ] 在落地页 `https://zhanjipacks.com/lp/premium-gift-box` 提交一次测试表单，后台转化有记录（或调试工具显示已触发）
- [ ] 点「复制微信号」、点电话链接，次转化有触发
- [ ] 生产环境用 HTTPS 正式域名测试（本地 localhost 可能不计入）

## 4. 环境变量完整示例

```env
VITE_BAIDU_HM_ID=
VITE_BAIDU_CONVERT_TOKEN=
VITE_BAIDU_SITE_VERIFY=
VITE_FORMSPREE_ID=
```

改 `.env` 后必须 **重新 `npm run build` 并部署**，前端才会带上新 ID。
