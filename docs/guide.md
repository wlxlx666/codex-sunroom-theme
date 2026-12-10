# 晴空之室使用手册

晴空之室是 Windows 上用于微软商店版 Codex 的独立外观项目。它给聊天区添了一扇窗、三款字体与可选互动，可以通过专属快捷方式启动。项目代码与文档采用 MIT。[许可证](../LICENSE) · [素材来源与第三方致谢](../third-party.md)

## 安装与启动

1. 需要 Windows、微软商店发布的 Codex 和 Python 3.11 或更新版本，且 Python 安装包含 `pythonw.exe`。从[维护版 Release](https://github.com/wlxlx666/codex-sunroom-theme/releases/tag/v0.1.1-hotfix.3) 下载 `Sunroom-0.1.1-hotfix.3-win64.zip` 并解压，在解压后的目录运行 `python -B manage.py check` 检查依赖。
2. 保存当前工作，从 Codex 托盘菜单完全退出。运行 `python -B manage.py install` 后，双击桌面上的蓝紫色小云图标「晴空之室」。主题安装在 `%LOCALAPPDATA%\SunroomCandidate`，运行时使用当前 Windows 用户权限。
3. 默认使用晴空之室的窗景和小龙娘。可以在设置中选本机字体、原生图标、背景浓度，或使用「仅底色」。若想本机换窗景，将自己的 PNG 存为安装目录下的 `local-art.png`，退出并重开专属入口。支持 10 MiB 以内、长宽均不超过 4096 像素的 PNG。自选图按比例静态摆放。移走 `local-art.png` 即可恢复默认窗景。

从 0.1.1-hotfix.3 起，窗景和小龙娘默认静止；可在「晴空之室设置 → 房间」重新开启「角色动态」和「环境动效」。鼠标视线跟随需要开启角色动态。主题会遵循 Windows 的「减少动态效果」，并在窗口失焦或隐藏时停止连续绘制。升级保留设置文件；此前未显式保存的动效选项会采用新默认值。

## 升级、退出和恢复

| 要做的事 | 操作 |
| --- | --- |
| 暂时回到官方界面 | 从托盘退出后，使用原来的 Codex 官方入口。 |
| 升级到新版 | 退出晴空之室，在新版解压后的目录运行 `python -B manage.py install`。 |
| 回退一版 | 完全退出，在发行版解压后的目录运行 `python -B manage.py rollback`。偏好和自选窗景会保留。 |
| 仅移除桌面快捷方式 | 运行 `python -B manage.py remove-shortcut`。 |
| 卸载主题 | 完全退出后运行 `python -B manage.py uninstall`。个人偏好、自选图、聊天静音和备份默认保留。 |
| 清除主题数据及备份 | 先退出并卸载。备份所需内容后，手动删除 `%LOCALAPPDATA%\SunroomCandidate`。 |
| 关闭早期 CloudWindow 透明叠层 | 用旧版自带的「关闭自动加载」和退出入口处理。这是独立操作。 |

安装器会校验运行文件、已有快捷方式和安装记录。遇到来源不明的同名文件时会停止，普通写入错误会尝试恢复本次已写文件。如果安装突然中断，请先保留安装目录与回退备份，再检查文件状态。

早期日常试用版有独立的安装目录和桌面入口。如需迁移偏好，退出两个版本后，可将试用版的 `fonts.v1.json` 复制到当前主题的安装目录。

## 权限、隐私和悄悄话

主题通过独立入口启动 Codex。悄悄话默认关闭，需要主动完成本地接入才会发言。你可以单独静音当前聊天，也可以随时关闭总开关。

专属入口通过 Windows 商店包启动 Codex，在进程开始执行前核对包身份。启动器使用匿名 CDP 管道，在隔离世界载入主题。Windows 无法为主题启动建立包身份时，专属入口会通过官方入口打开 Codex 并提示本次使用原生外观。商店应用目录保持原样。

悄悄话属于实验功能，默认关闭。安装器不注册 MCP、Stop 钩子或宿主刷新选项。打开界面开关只表达偏好，实际发言还需要有权限的使用者另外配置并信任本地组件。此目录的 `whisper.py --daily` 是 stdio 工具服务，`whisper.py --finished` 只为独立配置的 Stop 钩子提供正常完成信号。需要撤销时，先关掉面板中的总开关，再移除自行添加的服务、钩子和对应信任记录，恢复自己改动过的宿主刷新设置。相关 MCP 进程随宿主关闭。

台词只短暂留在本地收件与窗口内存。模型工具实参仍可能留在宿主的工具详情或调用历史中。本地气泡的关闭、静音和重启不负责删除宿主记录。程序使用聊天及轮次标识完成路由。短句只取本轮已公开的细节。Stop 钩子检查是否存在最终答复信号，不保存或转发答复正文。偏好和静音存在主题安装目录，同一聊天同次运行最多保留最新一句。

工具列表能显示收尾能力。`skipped` 表示这次调用未被接收，可能是开关、静音、阶段、调用标识、收件端或重复限制所致。`received` 表示收到，收尾仍须等同轮正常完成、窗口显示对应聊天及最终答复标记。符合这些条件后仍无可见气泡，才继续检查绘制和侧栏空间。

## 常见问题与离线验证

- 专属入口提示已有 Codex 时，请先保存工作并从托盘彻底退出，或取消以保留当前窗口。
- 排查启动时，可在解压目录运行 `python -B launch.py --check`，用临时配置验证商店包启动和主题载入。旧对话的本地环境状态由 Codex 管理。若使用官方入口打开同一对话仍出现 `Conversation state not found`，可用同一工作区的新对话单独验证本地执行。
- 在「晴空之室设置 → 字体」可为界面或正文选择云朵圆体、铃兰手札和龙角布丁。三款字随主题加载。云朵圆体配合资源圆体补字覆盖 GB 2312 全部 6763 个汉字，另外两款各是 70 字符试样。缺字由本机字体补齐，代码可继续跟随 Codex 的等宽字体。[字体来源与许可](../sunroom-fonts-notice.txt)
- 默认窗景和小龙娘的来源与许可见[美术署名](../art-license.txt)。
- 复制此目录至新的中文或空格路径，运行 `python -B tests/smoke.py` 和 `python -B tests/install_check.py`。前者核对可离线装配的运行文件，可用 `--edge` 指定系统安装的 Edge 可执行文件测合成页面。后者仅在临时目录验证真实快捷方式、故障回退和偏好保留。
- `python -B tests/settings_check.py fixed` 在临时 Edge 配置中驱动真实设置面板，验证通知、保存和读回。如果把上一版 ZIP 解压到 `.hotfix-work/baseline`，可不带 `fixed` 参数同时复现旧版；`python -B tests/performance_check.py --reps 2 --window 6 --warm 6` 则比较两版在同一合成页的开销（需 Edge 和 `psutil`），不读写实际 Codex 配置。

## 版本说明

本维护版源自 [sunmy0619 的 v0.1.1](https://github.com/sunmy0619/codex-sunroom-theme/releases/tag/v0.1.1)。维护版的下载与改动见[本仓库 Releases](https://github.com/wlxlx666/codex-sunroom-theme/releases)，原项目历史见[上游 Releases](https://github.com/sunmy0619/codex-sunroom-theme/releases)。
