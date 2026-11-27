# 步步卡（这次我自己来）

一个给「有基本手机使用能力、可以独立外出的父母」使用的移动端 PWA：
子女把一件外出事务拆成一步一步，长辈在子女不在身边时按步骤自己完成。

当前版本以医院复诊为演示场景，但数据、文案和流程都保持通用；示例卡片中的医院、联系人、号码均为虚构。

## 能做什么

- **子女端**：新建 / 编辑 / 删除行动卡，管理准备清单、步骤、两级提示、照片提示和求助联系人。
- **长辈端**：大字号单步执行，自动保存进度，可继续上次；三级帮助（轻提示 → 详细说明 → 联系家人）。
- **完成反馈**：本机完成记录、感受与困难步骤标记、报平安文案复制 / 系统分享。
- **分享与导入**：文字模板（自动遮蔽常见电话、证件号、邮箱）与手机链接（内容在 URL `#` 片段里，不上传）；导入后是独立副本。
- **PWA**：可安装到主屏，生产构建支持离线打开；数据只存本机，无账号、无后端、无埋点。

## 本地运行

```bash
npm install
npm run dev        # http://127.0.0.1:5173
```

生产构建与预览：

```bash
npm run build      # tsc --noEmit + vite build + 注入 SW 预缓存
npm run preview    # http://127.0.0.1:4173
```

PWA 安装与 Service Worker 只在安全上下文生效：`localhost` / `127.0.0.1` 或 HTTPS。
手机通过局域网 IP 的普通 HTTP 访问时，界面可用，但不能安装 / 离线。

## 验证

```bash
npm test           # Vitest，核心纯函数 + 关键视图
npm run verify:pwa # 需先 build 并在 4173 端口 preview
npm run verify:ui  # 需先在 5173 端口 dev
```

`verify:ui` 会用真实 Chrome 走完整移动端流程并截图到 `.artifacts/`；`verify:pwa` 检查 manifest、图标、Service Worker、预缓存、安装性和断网刷新。

两个脚本都通过 `playwright-core` 调用本机 Chrome，不额外下载浏览器。默认路径：

```bash
# Windows
C:/Program Files/Google/Chrome/Application/chrome.exe

# 可覆盖
CHROME_PATH=/path/to/chrome npm run verify:pwa
BASE_URL=http://127.0.0.1:4173 npm run verify:pwa
BASE_URL=http://127.0.0.1:5173 npm run verify:ui
```

## 部署

`dist/` 可直接放到任意静态托管：

- 构建使用相对资源路径（`base: './'`），部署在根目录或子路径均可。
- 页面使用 hash 路由，不需要服务器做 SPA fallback 重写。
- Service Worker 与 manifest 使用相对作用域，部署在子目录时也能正常安装和离线。
- 生产环境需要 HTTPS 才能启用 PWA 能力。

## 数据与隐私

- `zcwl.cards.v1`：行动卡（localStorage）
- `zcwl.completions.v1`：最近 50 条完成记录（localStorage）
- `zcwl.seeded.v1`：示例是否已注入（localStorage）
- `zcwl.cardDraft.v1.*`：未保存的编辑草稿（sessionStorage）

照片在浏览器内压缩为 JPEG data URL，单张上限约 540k 字符，单卡所有照片合计上限 1.2M 字符；超出时编辑器会阻止保存并提示删减。照片、地点、时间、联系人和完成记录不会进入分享链接或文字模板。

手机链接的内容写在 URL 的 `#` 片段里，不会上传到服务器，但也**不是加密**：拿到链接的人可以查看内容。链接生成前会检查常见手机号、座机、证件号和邮箱，发现时停用链接；文字模板会自动遮蔽这些格式。自动检查不能覆盖姓名、地址、病情等信息，分享前仍需自己确认。

## 目录

```
src/
├── components/       通用按钮、弹层、输入、Toast、长辈端预览
├── data/demo.ts      示例卡片
├── lib/              存储、照片、校验、脱敏、链接、消息、路由、PWA
├── views/            入口、子女列表/编辑、长辈选卡/开场/步骤/完成
├── App.tsx
└── index.css
public/               manifest、Service Worker、图标
scripts/              预缓存注入、浏览器验证
docs/PRD.md           产品与设计说明
```

## 边界

- 不提供医疗建议、诊断或用药判断；「完成」只代表用户自己确认的任务状态。
- 不做账号、云同步或跨设备实时同步；导入和分享都是手动、独立副本。
- 求助与报平安消息不会自动发送，必须由用户在系统里确认。