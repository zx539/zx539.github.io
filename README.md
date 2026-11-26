# 风间惟花个人博客

这是一个采用樱花布局的 Hugo 个人博客，主地址为 [https://zxpage.online/](https://zxpage.online/)，同时支持 [https://www.zxpage.online/](https://www.zxpage.online/)。博客首页显示在根路径 `/`，文章、周报和每日一景分别位于 `/posts/`、`/weekly/` 和 `/photos/`。

## 首页功能

- 中栏依次展示个人封面、最近文章、项目经历、所获奖项和最近周报。
- 左栏提供导航与技能标签，点击“奖项”可直接跳转到奖项卡片。
- 右栏展示每日一景、个人简介和友情链接。
- 页面适配手机和桌面；浮动时钟显示本地时、分、秒，每秒更新，可拖动并记住位置。
- 全站页脚展示 ICP 与公安备案号，并链接到对应的官方查询页面。

## 内容目录

结构按后续维护拆分：

- `data/profile.yaml`：首页个人信息、技能、项目经历和所获奖项。
- `content/posts/`：博客文章，新增 Markdown 文件即可。
- `content/weekly/`：每周工作、学习、健身与复盘，首页展示最近三篇。
- `content/photos/`：每日一景，每次记录的 Markdown 和照片放在同一文件夹。
- `content/about.md`：个人介绍页面。
- `layouts/partials/`：页面模块组件。
- `assets/css/main.css`：卡通动漫风格样式。
- `static/images/`：头像、favicon、背景图等图片资源。
- `data/daily.yaml`、`static/images/daily/`：尚未发布照片记录时使用的原有风景配图。
- `data/friends.yaml`、`static/images/friends/`：友情链接信息与本地头像。
- `docs/CONTENT_API.md`：所有内容模块的字段和更新方法。

## 本地预览

安装 Hugo Extended 0.131.0、Python 3 和 Node.js（运行回归测试用），在源码分支工作：

```bash
git clone --branch codex/sakura-template-layout https://gitcode.com/2403_88363745/my-blog.git
cd my-blog
```

```bash
hugo server -D
```

打开 `http://localhost:1313/`；`-D` 会包含草稿。浮动时钟按访问者设备的本地时区显示 `HH:mm:ss`，每秒更新。按住时间区域可用鼠标或触屏拖动，位置会保存在当前浏览器，刷新和切换页面后保留；点击 `↺` 可复位。键盘聚焦时间区域后可用方向键移动，按住 Shift 加大步长，Home 键复位。

生产构建与路径检查：

```bash
hugo --gc --minify --cleanDestinationDir --panicOnWarning
```

提交前运行回归测试（Python 测试中的封面验证需要 Hugo）：

```bash
node tests/daily-scene.test.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
```

测试覆盖北京时间的七天照片窗口、跨年周报生成、重复文件保护和特殊文件名的封面查找。

## 新增文章

```bash
hugo new posts/my-new-post.md
```

文章由 Hugo Goldmark 渲染，支持标题锚点、列表、任务列表、定义列表、表格、引用、代码高亮、图片说明和脚注。具体格式见 `docs/CONTENT_API.md`。

## 所获奖项

编辑 `data/profile.yaml` 中的 `awards` 列表，按国家级、省级分组展示。点击有证书的卡片可弹窗查看荣誉照片，并打开原始 JPG 或 PDF；支持 Esc、关闭按钮和点击遮罩退出。

```yaml
awards:
  - year: 2026
    title: 比赛名称
    level: 全国二等奖
    scope: national
    image: images/award/2026比赛名称-全国二等奖.webp
    file: images/award/2026比赛名称-全国二等奖.pdf
```

`scope` 填 `national`（国家级）或 `provincial`（省级）。证书文件放在 `static/images/award/`，采用“年份＋比赛名-获奖等级”命名；`image` 使用图片预览，`file` 保留原始文件。尚未补齐证书时省略这两个字段，卡片显示“证书待补充”。修改后重新构建发布即可。

`static/images/software-copyright/` 和 `static/images/patent/` 暂不提交，也不会进入 Hugo 构建产物；资料补齐后再调整 Git 忽略和 `hugo.toml` 中的静态目录排除配置。

## 周报与每日一景

在仓库根目录运行以下命令，使用 Python 3 即可生成 Markdown 草稿：

```bash
python3 scripts/new-content.py weekly
python3 scripts/new-content.py photo evening-walk --title "傍晚散步"
python3 scripts/new-content.py post my-new-post --title "项目复盘"
```

周报按周一至周日组织，文件名使用周一的日期；同一周继续编辑同一个文件。模板包含工作成果、学习记录、健身日记、问题与复盘、下周计划。

首页右栏保留“每日一景”区域，轮播北京时间今天及此前六天的照片记录封面，每五秒切换，可手动切换、暂停和查看完整图文；七天内没有新照片时回顾最近一次记录。

填写内容、放入照片后，将 `draft` 改为 `false`，构建发布时自动收录，不需要手动修改首页清单。详细方法见 [内容维护指南](CONTENT_GUIDE.md)。

## 常用内容更新

- 修改昵称、签名、头像、项目和奖项：编辑 `data/profile.yaml`；奖项填写在 `awards` 列表中，首页项目经历后自动展示。
- 修改网站备案信息：编辑 `hugo.toml` 的 `params.icpRecord`、`params.policeRecord` 和 `params.policeRecordCode`。
- 修改浏览器标签图标：替换 `static/images/favicon.png` 和 `static/images/apple-touch-icon.png`。
- 添加友情链接：将头像放进 `static/images/friends/`，再向 `data/friends.yaml` 追加对象。
- 添加每日一景：使用 `python3 scripts/new-content.py photo 名称`，将图片放入生成的文件夹并编辑 `index.md`。
- 替换背景视频：覆盖 `static/media/background.mp4`，保留 MP4/H.264 格式。

## 服务器部署

按 [服务器部署指南](DEPLOYMENT.md) 操作：在 Ubuntu 服务器上拉取代码，用 Hugo 构建，再由 Nginx 托管并配置 HTTPS。完成指南第 6 节的 GitCode WebHook 配置后，向 `codex/sakura-template-layout` 分支推送就会自动拉取、构建和发布。

已经在腾讯云申请 SSL 证书时，按 [腾讯云 SSL 证书部署指南](docs/SSL_TENCENT_CLOUD.md) 下载 Nginx 证书并配置 HTTPS；文档包含域名覆盖检查、安装、验证、续期和回滚步骤。

主域名为 `zxpage.online`，同时支持 `www.zxpage.online`，网站显示在域名根路径 `/`。

已配置部署账号和网站目录权限后，可在服务器手动更新或重试：

```bash
cd ~/my-blog
DEPLOY_REMOTE=gitcode bash scripts/deploy.sh
```

`/var/www/myblog/html/` 应是专用网站目录，`--delete` 会清理其中过期的文件。更新静态文件无需重启 Nginx。
