<p align="center"><a href="https://www.bilibili.com/video/BV1TiCBzLEN2/"><img src="docs/gallery/cover.webp" alt="在 B 站观看晴空之室宣传片" width="960"></a></p>

<h1 align="center">晴空之室 · Sunroom</h1>

<p align="center">给 Windows 版 Codex 添一扇窗。</p>
<p align="center"><strong>原作者：<a href="https://github.com/sunmy0619">sunmy0619</a></strong> · <a href="https://github.com/sunmy0619/codex-sunroom-theme">原项目仓库</a></p>

<p align="center"><strong><a href="https://www.bilibili.com/video/BV1TiCBzLEN2/">▶ 在 B 站观看宣传片</a></strong></p>

<p align="center"><a href="#窗边预览">看预览</a>　·　<a href="https://github.com/wlxlx666/codex-sunroom-theme/releases/tag/v0.1.1-hotfix.3">下载 Windows 安装包</a>　·　<a href="#安装与恢复">安装与恢复</a>　·　<a href="#english">English</a></p>

## 原作者与项目来源

**「晴空之室」由 [sunmy0619](https://github.com/sunmy0619) 原创。** 本仓库基于[原项目的 v0.1.1](https://github.com/sunmy0619/codex-sunroom-theme/releases/tag/v0.1.1)；主题的设计、主要功能、上方宣传片和下方预览都来自原项目，原有署名与许可保留。

我（`wlxlx666`）只在原版上做了少量修改和优化：修复 Windows 启动与设置保存问题，降低主题的后台开销。这是非官方维护版，不是我原创的主题，也不是原作者或 OpenAI 发布的版本。

**如果你喜欢晴空之室，请多关注 [原作者 sunmy0619](https://github.com/sunmy0619)，也欢迎到 [原项目仓库](https://github.com/sunmy0619/codex-sunroom-theme) 点 Star 支持原作者。**

## 窗边预览

![白昼预览，浅色窗景下显示合成的聊天正文、代码和输入框](docs/gallery/day.webp)

<details>
<summary>天黑以后 · 深色预览</summary>

![星夜预览，深色窗景下的同一段合成聊天](docs/gallery/night.webp)

</details>

两张图用默认窗景渲染，聊天内容为合成示例。[换图方法](docs/guide.md#安装与启动)

## 窗边可以做什么

- **她会看过来**　在「房间」里开启「角色动态」和「鼠标视线跟随」，窗边的小龙娘会跟着鼠标看。
- **输入框边的小伙伴**　小龙娘可以跟着输入位置左右移动，也能在「房间」里单独关掉。
- **龙角边的思考圆环**　Codex 正在生成回复时，龙角旁会亮起一个小圆环。
- **四个时段的窗景**　晨曦、白昼、暮色和星夜可随本机时间切换，也能固定在喜欢的时段。背景浓淡可调，还可以只留底色。
- **把字调舒服**　「字体」页内置云朵圆体、铃兰手札和龙角布丁，也可选本机字体。云朵圆体配合开放补字覆盖 GB 2312 全部 6763 个汉字。图标可以切回原生样式。[字体来源与许可](sunroom-fonts-notice.txt)
- **偶尔留一句悄悄话**　这是默认关闭的实验功能。完成本地接入后，可以选择在哪些阶段允许悄悄话，并给单个聊天静音。[悄悄话与隐私](docs/guide.md#权限隐私和悄悄话)

## 0.1.1-hotfix.3

- **商店身份与升级**：通过 Windows 商店包启动 Codex，核验进程的包身份；验证失败时使用官方入口。升级时，如果旧快捷方式的哈希改变但目标、参数和工作目录仍匹配，会识别并备份后更新。
- **设置保存**：先创建隔离世界，再安装并检查通知通道；按桌面端的落盘回执反馈结果，不再把通知超时显示成写入失败。在实际 Codex 窗口中验证了修改设置、写入磁盘和改回原值。
- 默认保留静态窗景和小龙娘，角色动态和环境动效可在「房间」按需开启。减少动态画布和实时模糊；界面主要由事件更新，空闲兜底巡检由 0.65 秒一次改为 65 秒一次。这是巡检频率的 100 倍降幅，不是整机 CPU 或内存指标。
- 同机隔离 Edge、同一合成聊天页（两轮，每轮采样 6 秒）：主题画布原始像素减少 75%，进程树 CPU 时间减少约 60%，峰值工作集之和减少约 226 MiB。这不是实际 Codex 会话的整机内存测量。
- `manage.py` 管理安装、备份和回退；`launch.py` / `package_launch.py` 管理商店版启动；`engine.py` / `transport.py` 处理隔离通道；`fontprefs.py` 保存偏好；`room.js` / `fonts.js` / `room.css` 渲染窗景与设置。可运行 `python -B tests/runtime_check.py` 和 `python -B tests/install_check.py` 回归核心流程。

## 安装与恢复

需要 Windows、**微软商店版 Codex** 和 **Python 3.11 或更新版本**（含 `pythonw.exe`，且 `python` 可在 PowerShell 中运行）。

1. 从[本版 Release](https://github.com/wlxlx666/codex-sunroom-theme/releases/tag/v0.1.1-hotfix.3) 下载 `Sunroom-0.1.1-hotfix.3-win64.zip` 并解压（不必下载 GitHub 自动生成的 Source code）。
2. 保存工作，从 Windows 系统托盘**完全退出 Codex**。在解压后包含 `manage.py` 的目录打开 PowerShell，依次运行：

```powershell
python -B manage.py check
python -B manage.py install
```

3. `check` 应识别微软商店版 Codex、显示相关进程数为 `0`；看到 `完成 install` 后，**双击桌面「晴空之室」**（蓝紫色小云图标）。此后日常启动只用该快捷方式，不需要重复安装。

已安装旧版的用户同样执行上述步骤；安装器会保留偏好，并备份可识别的旧版。若需回退，完全退出后在解压目录运行 `python -B manage.py rollback`。

**想回到官方界面时，从托盘完全退出，再用原来的 Codex 图标打开。**

卸载时，从托盘退出晴空之室，在解压后的目录运行下方命令。个人偏好和自选窗景会保留。[使用手册与回退方法](docs/guide.md)

```powershell
python -B manage.py uninstall
```

已在 Windows 11 与微软商店版 Codex 26.1201.5006.0 上验证。晴空之室是独立第三方项目。

## 开发与打包

```text
manage.py                  安装、校验与回退
launch.py / package_launch.py / transport.py  商店包启动与进程间通信
engine.py / fontprefs.py   主题控制与本地偏好
room.* / fonts.* / icons.* 画面、设置面板和图标
assets                     窗景、字体和图标文件（位于项目根目录）
docs/ / tests/ / tools/    使用手册、回归检查与发布脚本
```

运行 `python -B tests/runtime_check.py`、`python -B tests/settings_check.py fixed` 和 `python -B tests/install_check.py`。运行 `python -B tools/build_release.py` 可在 `dist/` 生成 Windows 安装 ZIP 和 SHA-256 校验文件；打包脚本只读取运行清单及明确列出的发行文件，不包含本地偏好、日志或缓存。

## English

Sunroom is a cozy theme for the Microsoft Store version of Codex on Windows. It adds a window that changes with the time of day, a little dragon companion, custom icons and fonts, and an optional whisper feature. Download and extract the latest ZIP, quit Codex from the system tray, and run `python -B manage.py install` from the extracted folder. Launch it from the blue-purple cloud shortcut named 「晴空之室」. To remove Sunroom, quit it from the tray and run `python -B manage.py uninstall`. [Release v0.1.1-hotfix.3](https://github.com/wlxlx666/codex-sunroom-theme/releases/tag/v0.1.1-hotfix.3). Sunroom was originally created by [sunmy0619](https://github.com/sunmy0619). I (`wlxlx666`) made only a few Windows fixes and performance improvements to [the original v0.1.1 release](https://github.com/sunmy0619/codex-sunroom-theme/releases/tag/v0.1.1). If you enjoy Sunroom, please follow its original creator and consider starring [the upstream project](https://github.com/sunmy0619/codex-sunroom-theme).

## 许可证与致谢

项目代码与文档采用 [MIT](LICENSE)。窗景和小龙娘立绘采用 **CC BY-NC-SA 4.0**，角色设计来自 **ZipZipPipe**。Cloud Companion CN 补字字体采用 **SIL OFL 1.1**。[美术署名](art-license.txt) · [字体说明](sunroom-fonts-notice.txt) · [第三方致谢](third-party.md)
