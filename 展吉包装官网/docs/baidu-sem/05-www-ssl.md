# 修好 www 证书（过审后再做）

现在广告和 canonical 一律用 `https://zhanjipacks.com`。

现场实测：`www.zhanjipacks.com` 的 HTTPS 证书 **CN=mes.zhanjipacks.com**，SAN 不含 www，浏览器/百度爬虫都会握手失败。根域 `zhanjipacks.com` 正常。

## 服务器上要改什么

在放官网的 Nginx（或 SLB）上：

1. 申请一张同时覆盖两个名字的证书：
   - `zhanjipacks.com`
   - `www.zhanjipacks.com`
2. `www` 的 `server_name` 必须指向**官网根目录**，不要落到 MES（`mes.zhanjipacks.com`）那个 server。
3. 建议 www 301 到 apex，避免两套地址：

```nginx
server {
  listen 443 ssl http2;
  server_name www.zhanjipacks.com;
  ssl_certificate     /path/to/fullchain.pem;
  ssl_certificate_key /path/to/privkey.pem;
  return 301 https://zhanjipacks.com$request_uri;
}
```

阿里云可以用「SSL 证书」控制台申请免费 DV，域名填 `zhanjipacks.com`，并勾选 www。

## 修完之后

- 用无痕窗口打开 `https://www.zhanjipacks.com`，应跳到或打开官网，锁标有效。
- 再在百度网址管理里**可选**添加 www；落地页仍建议继续用无 www，少一套审核。
