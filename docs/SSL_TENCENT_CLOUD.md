# 腾讯云 SSL 证书部署到本站（Ubuntu + Nginx）

本文对应本站现有部署：Hugo 生成静态文件，Nginx 托管 `/var/www/myblog/html/`，站点配置为 `/etc/nginx/sites-available/myblog`，主域名为 `zxpage.online`，另有 `www.zxpage.online`。操作在 Ubuntu 服务器上执行；标注“本地电脑”的步骤除外。官方资料核对日期：2026-11-26。

这是下载证书后手动安装到 Nginx 的流程。证书不需要放进 Hugo 项目，更新博客内容也不需要重新安装证书。若实际使用 CDN、负载均衡或宝塔面板终止 HTTPS，应在对应入口配置证书，不能只改源站。[1][2]

## 1. 先确认已经签发，以及覆盖哪些域名

1. 在腾讯云 SSL 证书控制台打开“我的证书”，确认目标证书已经**签发/颁发**。仅提交申请还不能部署；如仍待验证，按控制台完成 DNS 或文件验证，等待签发。[3]
2. 查看证书详情中的绑定域名。下载后还要用下面的 OpenSSL 命令检查 `subjectAltName`（SAN）。本站完整双域名配置要求证书同时覆盖 `zxpage.online` 和 `www.zxpage.online`，不要凭申请时填写的主域名推断覆盖范围。[4][5]
3. 两个域名的 DNS 都要指向当前服务器；有 AAAA 记录时，IPv6 也必须指向可提供本站 HTTPS 的服务器。云安全组和已启用的系统防火墙均需允许 TCP 80、443，保留实际 SSH 端口。[1]

**如果证书只覆盖 `zxpage.online`：**先仅配置根域名，把下文两个 `server_name` 都改为 `zxpage.online`，并只执行根域名的检查。若 `www` 已有独立的有效 HTTPS 配置，保留它，避免重复声明；否则为 `www.zxpage.online` 另行申请证书并配置独立的 443 `server` 块，或取得同时覆盖两者的证书后再使用本文完整配置。`www` 的 HTTPS 握手发生在重定向之前，因此只写“跳转到根域名”不能修复 `www` 的证书不匹配问题。`*.zxpage.online` 也不自动代表覆盖根域名，仍以 SAN 为准。[4]

## 2. 下载 Nginx 格式证书

在目标证书的“下载”入口选择服务器类型 **Nginx**，在本地电脑解压。常见文件如下，具体以实际下载包为准：[1]

| 文件 | 用途 |
| --- | --- |
| `zxpage.online_bundle.crt` | 服务器证书及中间证书链，配置给 `ssl_certificate` |
| `zxpage.online_bundle.pem` | PEM 形式的证书文件；本流程使用上面的 `.crt`，无需同时配置 |
| `zxpage.online.key` | 与证书配套的私钥，配置给 `ssl_certificate_key` |
| `zxpage.online.csr` | 申请请求文件，部署时不使用 |

如果申请时自行提交 CSR、下载包中没有私钥，应使用生成该 CSR 时保存的配套私钥；不能随意新生成一个私钥来搭配已签发证书。私钥遗失时按腾讯云控制台流程重新签发。Nginx 的证书文件应包含完整链，顺序为站点证书在前、中间证书在后；优先使用下载包中的 `_bundle.crt`，不要只截取第一个证书段，也不要把私钥拼进公开证书文件。[4]

## 3. 上传到服务器，检查证书与私钥

先登录服务器创建临时上传目录：

```bash
install -d -m 700 ~/ssl-upload
```

在**本地电脑**进入解压后的 Nginx 证书目录，用 SCP 上传两个文件；将账号、IP、SSH 端口和文件名替换为实际值。也可以用 WinSCP 上传到同一目录。[1]

```bash
scp -P 22 ./zxpage.online_bundle.crt ./zxpage.online.key 'ubuntu@服务器公网IP:~/ssl-upload/'
```

回到**服务器**检查。以下文件名按上面的示例，若下载包使用其他名称，先相应修改：

```bash
chmod 700 ~/ssl-upload
chmod 600 ~/ssl-upload/zxpage.online.key
openssl x509 -in ~/ssl-upload/zxpage.online_bundle.crt -noout -subject -issuer -dates -ext subjectAltName
openssl x509 -in ~/ssl-upload/zxpage.online_bundle.crt -noout -checkhost zxpage.online
openssl x509 -in ~/ssl-upload/zxpage.online_bundle.crt -noout -checkhost www.zxpage.online
```

确认日期当前有效，两个域名检查均显示匹配；仅部署根域名时按第 1 节处理 `www`。`-checkhost` 用于检查名称，不代替证书链和有效期验证。[5]

再验证私钥本身和证书公钥是否匹配。以下只比较公钥摘要，不打印私钥：[5][6]

```bash
(
set -euo pipefail
openssl pkey -in ~/ssl-upload/zxpage.online.key -check -noout
MYBLOG_CERT_PUBLIC="$(openssl x509 -in ~/ssl-upload/zxpage.online_bundle.crt -pubkey -noout | openssl pkey -pubin -outform DER | openssl dgst -sha256)"
MYBLOG_KEY_PUBLIC="$(openssl pkey -in ~/ssl-upload/zxpage.online.key -pubout -outform DER | openssl dgst -sha256)"
test "$MYBLOG_CERT_PUBLIC" = "$MYBLOG_KEY_PUBLIC"
openssl x509 -in ~/ssl-upload/zxpage.online_bundle.crt -checkend 0 -noout
printf '%s\n' '证书与私钥匹配，证书未过期。请同时确认上面的域名与生效时间。'
)
```

如果报错，不要继续安装。若私钥需要密码，命令会提示输入；常规 systemd 启动的 Nginx 还需要安排可用的密码提供方式。本文后续命令按下载包提供可直接用于 Nginx 的无口令私钥编写，不适用于直接放置需交互解锁的私钥。

## 4. 备份现有配置并安装证书

先确认当前配置可用，记录备份文件名和旧证书目标；后面回滚需要这些值。备份不会放进自动加载的 `sites-enabled` 或 `conf.d` 目录：

```bash
sudo nginx -t
sudo cp -a /etc/nginx/sites-available/myblog "/etc/nginx/myblog.backup-$(date -u +%Y%m%dT%H%M%SZ).conf"
sudo readlink -f /etc/nginx/ssl/zxpage.online/current
```

首次安装时，最后一条可能无输出；原来用 Certbot 的证书仍在 `/etc/letsencrypt/`，不要覆盖或删除。检查当前站点中的额外规则，例如其他反代、访问限制或验证路径，修改时予以保留。下节配置包含本项目的 GitCode WebHook，但不包含服务器上另行添加的自定义规则。

把证书安装到按时间命名的独立目录，再让固定路径指向这一版本，之后续期也采用相同步骤。这里的 `700` 目录、`600` 私钥权限适用于 Ubuntu 默认由 root 启动 master 进程的 Nginx；非 root master 应按实际账号授予最小读取权限。[4]

```bash
(
set -euo pipefail
MYBLOG_CERT_DIR="/etc/nginx/ssl/zxpage.online/releases/$(date -u +%Y%m%dT%H%M%SZ)"
sudo install -d -o root -g root -m 700 "$MYBLOG_CERT_DIR"
sudo install -o root -g root -m 644 ~/ssl-upload/zxpage.online_bundle.crt "$MYBLOG_CERT_DIR/fullchain.pem"
sudo install -o root -g root -m 600 ~/ssl-upload/zxpage.online.key "$MYBLOG_CERT_DIR/privkey.pem"
sudo ln -sfn "$MYBLOG_CERT_DIR" /etc/nginx/ssl/zxpage.online/current
printf '新证书目录：%s\n' "$MYBLOG_CERT_DIR"
)
```

不要将 `.key`、完整下载压缩包或 `ssl-upload` 目录提交到 Git，也不要放进 `static/`、`content/`、`dist-server/`、`public/` 或 `/var/www/myblog/html/`。证书目录独立于网站发布目录，避免被静态发布同步覆盖。

## 5. 配置 Nginx 的 443 与 HTTP 跳转

编辑现有站点文件：

```bash
sudo nano /etc/nginx/sites-available/myblog
```

确认第 1 节的双域名条件后，将本站原有的 80/443 `server` 块调整为以下内容。**修改原有块，不要另加一套同域名的块**；不要改其他站点。这里保留两个域名访问，并把 HTTP 请求转到同名 HTTPS 地址。[1][4]

```nginx
server {
    listen 80;
    server_name zxpage.online www.zxpage.online;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name zxpage.online www.zxpage.online;

    ssl_certificate /etc/nginx/ssl/zxpage.online/current/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/zxpage.online/current/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;

    root /var/www/myblog/html;
    index index.html;
    charset utf-8;

    location / {
        try_files $uri $uri/ =404;
    }

    # 已按服务器部署指南安装 WebHook 服务时使用；仅监听本机的 9001 无需公网放行。
    location = /gitcode-webhook {
        client_max_body_size 1m;
        proxy_pass http://127.0.0.1:9001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_connect_timeout 5s;
        proxy_read_timeout 20s;
    }
}
```

如果尚未配置 WebHook 服务，可以暂不加入该 `location`；配置自动部署时再按 [服务器部署指南第 6 节](../DEPLOYMENT.md#6-gitcode-推送后自动更新) 添加。不要把已有 WebHook 放进只执行 `return 301` 的 HTTP 块。

有 AAAA 记录并实际提供 IPv6 服务时，在对应两个块里分别补上 `listen [::]:80;`、`listen [::]:443 ssl;`，并确认 IPv6 安全组与路由通畅；只配置 IPv4 时不要留下指向错误服务器的 AAAA 记录。

**如果之前用过 Certbot：**将本站的 `ssl_certificate` 和 `ssl_certificate_key` 两行改为上面的腾讯云路径；迁移时检查并替换原来的 Certbot HTTP 跳转规则，避免与新规则冲突。保留仍有用途的通用 TLS 配置和其他站点配置。不要把腾讯云文件写到 `/etc/letsencrypt/live/`，不要再对这个站点执行 `certbot --nginx` 来覆盖当前管理方式。原有 Certbot 定时续期只管理它自己的证书，不会续期这里的腾讯云证书；它若仍管理其他站点，不要全局禁用定时器。[7]

确认 `/etc/nginx/sites-enabled/myblog` 已链接到该配置；按原部署指南启用过则不用重复创建。最后先测试，再平滑重载：[8]

```bash
sudo nginx -t && sudo systemctl reload nginx
```

测试失败时先修复或按第 8 节恢复，不能跳过 `nginx -t`。成功安装和重载之前，不要删除旧证书版本。

## 6. 验证生效

在能够访问公网的电脑或服务器执行，不能用 `curl -k` 忽略校验：

```bash
curl -I http://zxpage.online/
curl -I https://zxpage.online/
curl -I http://www.zxpage.online/
curl -I https://www.zxpage.online/
```

预期 HTTP 返回 301 且 `Location` 指向对应 HTTPS 地址，HTTPS 首页正常返回 200。未部署 `www` 时跳过该域名测试，不应宣称双域名均已完成。

核对线上证书有效期、SAN 与签发者，确认返回的是刚安装的证书。以下管道用于查看证书详情；实际信任链和域名校验仍以 `curl` 成功及浏览器验证为准：[5][9]

```bash
openssl s_client -connect zxpage.online:443 -servername zxpage.online </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -dates -ext subjectAltName
```

浏览器依次查看首页、文章、周报、每日一景，确认图片、CSS 和背景视频正常，并在浏览器证书详情中核对域名与有效期。已有自动部署时，先在服务器检查 `curl --fail http://127.0.0.1:9001/health` 返回 `{"ok": true}`；后续按部署指南的真实推送流程确认 HTTPS WebHook 仍能触发更新。

若 DNS 尚在切换，可将 `服务器公网IP` 替换为实际值，直接校验源站，同时保留正确的 Host 与 TLS 域名：

```bash
curl --resolve zxpage.online:443:服务器公网IP -I https://zxpage.online/
```

## 7. 续期和证书替换

证书到期时间以控制台和证书的 `notAfter` 为准，不按固定“一年”推算。提前设置提醒，为重新申请、验证和签发留出时间。腾讯云控制台续费或重新申请生成的是**新证书**；本手动部署流程需要重新下载 Nginx 文件、上传、检查、安装并重载。只完成续费不会自动替换服务器上的文件，自动续费也不等于已完成本站 Nginx 的自动部署。[10][11][12]

续期时按第 2～4 节操作，先记录 `current` 的旧目标，再切到新目录；第 5 节的配置路径保持不变，执行 `sudo nginx -t && sudo systemctl reload nginx`，最后重复第 6 节核验线上证书。验证完成后再按自己的保留策略清理旧版本和临时上传文件，离线安全保存必要的私钥备份。

可定期查看剩余有效期；下面的检查在未来 30 天内过期时返回非零，可据此安排提醒，但它本身不会申请或安装新证书：[5]

```bash
sudo openssl x509 -in /etc/nginx/ssl/zxpage.online/current/fullchain.pem -noout -enddate
sudo openssl x509 -in /etc/nginx/ssl/zxpage.online/current/fullchain.pem -checkend 2592000 -noout
```

## 8. 常见问题与回滚

| 现象 | 优先检查 |
| --- | --- |
| 443 连接超时或拒绝 | `systemctl status nginx`、`sudo ss -lntp`、安全组/防火墙和 DNS/AAAA 是否正确 |
| 域名不匹配 | SAN 是否覆盖当前访问域名，是否命中其他站点的 443 块，是否经过 CDN/负载均衡 |
| 某些设备报证书链不完整 | 是否使用 `_bundle.crt`，是否包含正确顺序的中间证书，而非只有站点证书 [4] |
| `key values mismatch` | 证书与私钥是否同一申请、证书链首段是否为站点证书；重做第 3 节公钥摘要检查 [4] |
| Nginx 无法读取私钥 | 文件路径、上级目录权限、master 运行账号是否正确；不要将私钥改成所有用户可读 [4] |
| HTTPS 可访问但样式或图片异常 | 检查浏览器控制台和网络请求，资源是否硬编码为 HTTP；本站 `baseURL` 应为 `https://zxpage.online/` |
| 首页正常，WebHook 返回 502 | 检查本机 9001 服务是否启动，HTTPS 块中的反代规则是否保留 |
| 线上仍显示旧证书 | 检查 reload 结果、实际解析 IP、SNI 对应配置，以及 CDN/负载均衡入口上的证书 |

查看最近日志：

```bash
sudo journalctl -u nginx -n 50 --no-pager
sudo tail -n 50 /var/log/nginx/error.log
```

需要回滚时，使用第 4 节实际记录的备份文件名、旧证书目录替换下面的示例。若原来就是腾讯云目录模式，先把 `current` 指回**之前有效的旧版本**；首次从 HTTP 或 Certbot 迁移则只恢复原站点配置即可，原证书必须仍保留。

```bash
# 仅适用于原来已采用 current 目录模式的情况：
sudo ln -sfn /etc/nginx/ssl/zxpage.online/releases/旧版本目录 /etc/nginx/ssl/zxpage.online/current

# 所有回滚场景：替换为实际备份文件名。
sudo cp -a /etc/nginx/myblog.backup-实际时间戳.conf /etc/nginx/sites-available/myblog
sudo nginx -t && sudo systemctl reload nginx
```

恢复后重新验证访问。不能通过关闭浏览器校验、删除证书验证参数或放宽私钥权限来代替修复。

## 官方参考资料

本文中的路径、文件权限、版本目录与 WebHook 组合是针对本仓库的部署方案；腾讯云控制台界面和下载文件名以实际为准。

1. [腾讯云：Nginx 服务器 SSL 证书安装部署](https://cloud.tencent.com/document/product/400/35244)（核对 Nginx 下载包、文件用途、443 配置与重载步骤；本站采用 Ubuntu 的 `sites-available` 路径；另可参阅[官方国际站教程](https://intl.cloud.tencent.com/zh/document/product/1007/30954?lang=zh)）。
2. [腾讯云：SSL 证书部署到服务器概览](https://cloud.tencent.com/document/product/400/4143)。
3. [腾讯云：免费 SSL 证书申请流程](https://cloud.tencent.com/document/product/400/6814)（验证、签发与下载）。
4. [Nginx：Configuring HTTPS servers](https://nginx.org/en/docs/http/configuring_https_servers.html)（私钥保护、证书链顺序、多域名与 TLS 握手）。
5. [OpenSSL：openssl-x509](https://docs.openssl.org/3.0/man1/openssl-x509/)（SAN、日期、域名检查、公钥与过期检查）。
6. [OpenSSL：openssl-pkey](https://docs.openssl.org/3.0/man1/openssl-pkey/)（私钥检查与导出公钥）。
7. [Certbot：User Guide](https://eff-certbot.readthedocs.io/en/stable/using.html)（证书目录、Nginx 安装器与续期管理）。
8. [Nginx：Beginner’s Guide](https://nginx.org/en/docs/beginners_guide.html#control)（配置重载与失败时继续使用旧配置）。
9. [OpenSSL：openssl-s_client](https://docs.openssl.org/3.0/man1/openssl-s_client/)（连接指定服务器、发送 SNI 和查看证书）。
10. [腾讯云：免费证书续期流程](https://cloud.tencent.com/document/product/400/61353)。
11. [腾讯云：正式证书续期流程](https://cloud.tencent.com/document/product/400/13918)。
12. [腾讯云：SSL 证书自动续费指引](https://cloud.tencent.com/document/product/400/84479)（签发后仍需部署新证书）。
