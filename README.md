# Orbit · 个人空间

Orbit 用一颗可拖动的三维地球组织个人工具。项目沿用原 Musica 仓库和曲谱链接，使用 React、TypeScript 与 Vite。浏览器完成渲染、节拍调度和牌局计算，运行时只需静态文件。

![Orbit 首页](docs/assets/atlas.jpg)

| 入口 | 路径 | 功能 |
| --- | --- | --- |
| 地球 | `/` | 查看本地时间、各城市时钟和日照，点击标记或目的地进入工具 |
| 维也纳 | `/music` | 按谱种筛选曲目，继续上次练习，打开节拍器 |
| 维也纳 · 乐谱 | `/songs`、`/songs/:songId` | 搜索、缩放、按 BPM 高亮和自动滚动，进入专注模式后可按 Esc 退出 |
| 维也纳 · 节拍器 | `/metronome` | 拍号、细分、循环、重音、静音拍与五种音色 |
| 旅游导览 | `/?travel=1`、`/travel/:placeId` | 从地球探索旅游城市，查看季节、天数、预算和旅行亮点 |
| 拉斯维加斯 | `/poker` | 德州扑克独赢、平局、落败概率和底池权益 |
| 拉斯维加斯 · 高级场 | `/poker/advanced` | 2 至 8 人牌桌，可设置对手形象、宽范围、窄范围和离场状态 |

## 本地开发

需要 Node.js 22.12 或更高版本。开发服务器默认使用 5173 端口。

```bash
npm ci
npm run dev
```

`npm run check` 运行类型检查、生产构建、单元测试与曲谱校验。端到端测试使用生产构建，首次运行前可执行 `npx playwright install chromium`，然后执行 `npm run test:e2e`。

### 开发分支与发布约定

- 每个 feature 都要从最新的 `main` 新建分支开发。
- 本地编译和测试必须在当前 feature 分支执行。
- 只有 `main` 分支可以部署。部署前先将 feature 合入 `main` 并推送远端，再执行部署。

## 地球与城市

鼠标和触屏可以直接拖动地球。使用滚轮或加减按钮缩放，也可聚焦地球后用方向键旋转、Home 键复位。地球背面的城市仍可通过目的地列表访问。

[球面投影](src/features/globe/geometry.ts) 根据 UTC 和季节估算太阳直射点，每分钟更新一次。WebGL 2 渲染带大气边缘的球体，若浏览器不支持 WebGL 2 则由 Canvas 计算球面采样。各地时钟通过浏览器的时区数据库处理夏令时。

## 旅行导览

首页的「旅行导览」入口会从 [旅游地点清单](public/travel/index.json) 中随机点亮少量城市，并按地理距离保持点位分散。点击旅游城市后，地球会聚焦并放大，右侧面板展示全部可用城市、旅行摘要、最佳季节、建议天数、预算等级和亮点。工具城市仍然直接进入音乐或扑克功能。

当前清单是根据地点筛选阶段资料整理的示例数据。后续扩展时保持 `schemaVersion` 和必需字段不变，只有 `published` 为 `true` 且坐标完整的地点会显示在地球上。

旅行导览运行时读取 [旅行导览数据协议](docs/travel-data-protocol.md) 规定的 `public/travel/index.json`。清单包含地点筛选依据、景点、美食、实用说明和来源信息。替换同一路径的 JSON 文件即可更新数据，前端会在进入首页时读取，并按五分钟周期刷新。

要加入新工具，在 `src/pages/` 实现页面，然后在 [destinations.ts](src/app/destinations.ts) 添加一条记录，填写唯一 ID、名称、经纬度、IANA 时区、配色、图标、路由及懒加载组件。城市列表、地球标记、切换菜单和主路由都会读取这份配置。可选的城市轮廓插图在 [Skyline.tsx](src/features/globe/Skyline.tsx) 中。

地形、灯光和云层都是静态贴图，随站点本地加载。地表和夜灯取自 NASA Earth Observatory 的 [Blue Marble](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/) 与 [Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/)。云层与银河来自 [Solar System Scope](https://www.solarsystemscope.com/textures/)，使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，在浏览器中实时着色。

## 维也纳 · Musica

[曲库清单](public/songs/index.json) 决定每首曲目的谱种和默认速度。alphaTab 负责渲染，跟谱和节拍声共享同一条时间轴。练习时可以直接缩放乐谱。独立节拍器在调整速度、拍号和细分时保留当前拍内的进度，立即更新谱面并重新安排后续节拍。

音乐室、乐谱和节拍器按设备本地时间在晨光、晴昼、暮色和月夜之间渐变。顶栏的「音乐室外观」可固定色调、关闭粒子。系统启用「减弱动态效果」时会自动隐藏粒子并简化过渡。外观偏好、最近的曲目、速度、缩放及节拍器设置均保存在当前浏览器的 localStorage 中。

[练琴技术方案](docs/technical-design.md) 描述音乐模块的初版设计。

![音乐室](docs/assets/music.jpg)

[查看乐谱练习截图](docs/assets/songs.jpg) · [查看节拍器截图](docs/assets/metronome.jpg)

## 拉斯维加斯 · 德州扑克

普通场只需要选择自己的 2 张手牌、翻牌前或完整的翻牌、转牌、河牌，以及玩家人数。人数不设人工上限，只受 52 张牌、已知牌和待发公共牌的物理容量限制，对手手牌随机生成。

高级场渲染 2 至 8 人牌桌。每个对手可以设为随机范围、紧手或松手形象、宽范围或窄范围，还可以指定每张牌的点数范围和花色。宽范围支持起止牌力、同花关系及两张牌各自的花色。对手也可以标记为离场。

范围支持 AA、AKs、TT+、22-99、AA-27o 等常用写法。已知的范围和形象会缩小可用组合，离场玩家不参与胜负比较，但仍会从牌堆中消耗两张符合其设定的牌。公共牌只接受 0、3、4 或 5 张，避免出现只翻一张或两张公共牌的非法阶段。

- 可行分配不超过 110 万种时逐一枚举，覆盖单挑翻牌、转牌、河牌以及三人河牌。
- 更大的牌局模拟 20 万次，重复计算会有轻微波动。二项比例在这个样本量下的标准误差最大约为 0.112 个百分点。
- 胜率只计算独赢。平局率表示与其他赢家平分底池的概率。底池权益按每局实际赢家人数计算份额，再取平均值。
- Web Worker 在本机执行计算。取消、改牌或更改人数会终止旧任务。结果暂不纳入边池或抽水。

![德州扑克胜率计算器](docs/assets/poker.jpg)

## 部署

`npm run build` 产出 `dist/`（约 11 MB），把它交给任意静态服务器即可。

> 必须在构建环境里执行 `npm ci && npm run build`：`public/font`、`public/soundfont` 不入库，由构建过程自动生成。

### 一键部署到自己的服务器

先准备部署目标（这个文件在 `.gitignore` 里，不会入库）：

```bash
cp .deploy.env.example .deploy.env
# 填写 DEPLOY_HOST 等字段
```

然后：

```bash
npm run deploy              # 本地构建 + 只推送 dist
npm run deploy -- --remote  # 改在服务器上构建（需 DEPLOY_REMOTE_USER）
npm run deploy -- --dry-run # 只演练，不改服务器
```

| 变量 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- |
| `DEPLOY_HOST` | 是 | — | SSH 目标，`~/.ssh/config` 里的别名或 `user@host` |
| `DEPLOY_DIR` | 否 | `/var/www/musica` | 静态文件目录，Nginx 的 `root` 指向它 |
| `DEPLOY_URL` | 否 | 空 | 填了才会在发布后自动检查首页 / 深链 / 节拍器 |
| `DEPLOY_BASE` | 否 | `/` | 子路径部署时填 `/musica/` |
| `DEPLOY_REMOTE_USER` | 仅 `--remote` | — | 在服务器上执行构建的用户 |
| `DEPLOY_REMOTE_SRC` | 仅 `--remote` | `/opt/musica` | 远端源码目录 |

### Docker

```bash
docker build -t musica .
docker run -d --name musica -p 127.0.0.1:8080:80 --restart unless-stopped musica
```

HTTPS 交给宿主机反向代理或 Caddy；镜像内已包含 Nginx 站点配置。

### 手动部署到 Nginx

```bash
npm ci && npm run build
sudo rsync -a --delete dist/ /var/www/musica/
sudo cp deploy/nginx.conf /etc/nginx/sites-available/musica
# 修改 server_name 与 root /var/www/musica;
sudo ln -s /etc/nginx/sites-available/musica /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d musica.example.com
```

[deploy/nginx.conf](deploy/nginx.conf) 已经处理了 SPA 路由回退、`/songs` 目录与路由同名、字体 MIME、静态资源缓存这些容易踩的坑。

### 托管平台

- **Netlify**：仓库已含 [netlify.toml](netlify.toml)，构建命令 `npm run build`、发布目录 `dist`。
- **Vercel**：仓库已含 [vercel.json](vercel.json)，导入仓库即可。
- **Cloudflare Pages**：构建命令 `npm run build`，输出目录 `dist`，开启 SPA 回退。
- **GitHub Pages**：`DEPLOY_BASE=/<仓库名>/ npm run build:pages`，发布 `dist/` 内容。

### 子路径部署

```bash
DEPLOY_BASE=/musica/ npm run build
```

资源路径和路由前缀都会跟着这个值走，深链和刷新都能正常工作。

### 部署后自检

1. 直接打开 `/songs/practice-001` 并刷新，谱面正常显示；
2. `/songs`（不带尾斜杠）返回 200 而不是 403；
3. `/font/Bravura.woff2`、`/songs/index.json` 返回 200；
4. 不存在的 `/assets/nope.js` 返回 404 而不是 `index.html`；
5. 站点使用 HTTPS（浏览器限制音频的部分能力）。

## 许可

代码遵循 [MIT](LICENSE)。第三方素材遵循各自许可。
