# tvbox-dytt

电影天堂（web.aa4747.lol）的 FongMi / TVBox 订阅源，基于 QuickJS 爬虫，无须自建服务器。

## 订阅地址

| 用途 | 地址 |
| --- | --- |
| 主用（jsDelivr，国内快） | `https://cdn.jsdelivr.net/gh/chengli13343-alt/tvbox-dytt@main/tvbox.json` |
| 备用（raw） | `https://raw.githubusercontent.com/chengli13343-alt/tvbox-dytt/main/tvbox-raw.json` |
| 加速镜像（ghproxy） | `https://ghproxy.net/https://raw.githubusercontent.com/chengli13343-alt/tvbox-dytt/main/tvbox.json` |

## 文件说明

- `dytt_spider.js` — FongMi QuickJS 爬虫，实现 AES-128-CFB 加解密与站点接口调用
- `tvbox.json` — 订阅配置（api 指向 jsDelivr 域名）
- `tvbox-raw.json` — 订阅配置（api 指向 raw.githubusercontent 域名）

## 站点接口要点

- 接口域名：`https://api.dyapis.cn`（由 DoH TXT `dns.dyttdns.com` 下发，可能变更）
- 公共参数：`appid=__UNI__687ABC2&version=2.2.5&versionCode=1&platform=1101`
- 加密：AES-128-CFB，key=`UeFk58Si151OmxqH`；响应 `data` 为 `前16位密文 + 32位 hex IV + 其余密文`

## 注意事项

- jsDelivr 对仓库内容有缓存，更新脚本后若未生效，请换个版本号标签（如 `@v2`）或改用 raw 地址。
- 若站点再换域名且旧域名彻底失效，需修改 `dytt_spider.js` 中的 `HOSTS`。
