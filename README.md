<p align="center">
  <img src="build/icon.ico" width="100" height="100" alt="iKeeTeacherTool">
</p>
<h1 align="center">iKeeTeacherTool</h1>
<p align="center">
  <strong>教师班级管理工具 · 数据本地加密 · 开箱即用</strong>
</p>
<p align="center">
  <a href="https://github.com/zk26/iKeeTeacherTool/releases"><img src="https://img.shields.io/github/v/release/zk26/iKeeTeacherTool?style=flat-square" alt="Version"></a>
  <a href="https://github.com/zk26/iKeeTeacherTool/blob/main/LICENSE"><img src="https://img.shields.io/github/license/zk26/iKeeTeacherTool?style=flat-square" alt="License"></a>
  <img src="https://img.shields.io/badge/平台-Windows-blue?style=flat-square" alt="Platform">
  <img src="https://img.shields.io/badge/Electron-33-47848F?style=flat-square" alt="Electron">
  <img src="https://img.shields.io/badge/数据-AES%20256%20本地加密-orange?style=flat-square" alt="AES">
  <img src="https://img.shields.io/badge/AI%20助手-离线运行-9B59B6?style=flat-square" alt="AI">
</p>

---

## 功能特性

| 功能 | 说明 |
|------|------|
| 📊 **数据看板** | 班级概览、当前节课、请假趋势、今日请假名单 |
| 📅 **课表** | 支持单时间与双时间（如小学/初高中对照），导入自动识别，右键直接编辑课程格 |
| 👥 **学生名册** | 14 项信息（含身份证/父母/家庭住址），花名册 OCR 批量导入（识别前自动增强图像）+ 可修正预览 |
| 🏖️ **请假登记** | 请假/销假全流程登记、类型统计、Excel 导出 |
| 📝 **作业管理** | 发布与提交跟踪，截止提醒 |
| 🎯 **成绩管理** | 考试录入与分析 |
| 💬 **家校沟通** | 沟通记录 |
| 📋 **班级事务** | 待办事项与通知公告，上课/截止自动提醒 |
| 🪑 **座位表** | 标准网格 / 小组 / 两列对坐，自定义摆放 |
| ✨ **超级小助手** | 离线本地 AI（Qwen3-1.7B），多会话历史，不上传任何数据 |
| 💾 **数据备份** | AES 加密导出 / 导入 |
| 📡 **推送服务** | Webhook 推送任务与渠道管理 |
| 🏠 **多班级看板** | 多班级数据对比 |

## 下载安装

前往 [Releases](https://github.com/zk26/iKeeTeacherTool/releases) 下载最新安装包：

- `iKeeTeacherTool.Setup.3.1.2.exe`（约 1.2GB，内置本地 AI 模型与全部离线组件）
- 同目录的 `.sha256` 文件可校验安装包完整性
- NSIS 标准安装程序，双击安装，自动创建桌面快捷方式，支持控制面板卸载

> 国内网络下载慢时，可在 [Gitee 镜像](https://gitee.com/ikee002/iKeeTeacherTool/releases) 查看同步的发布页。

## 自动更新

安装版启动时自动检查更新，也可在「关于」页点击版本号手动检查与安装。更新源按顺序尝试，任一可用即可：

| 顺序 | 更新源 | 说明 |
|------|--------|------|
| 1 | jsDelivr | `updates/latest.json` 的 CDN 镜像 |
| 2 | 国内镜像 A | jsDelivr 国内反代（jsd.onmicrosoft.cn） |
| 3 | 国内镜像 B | jsDelivr 国内反代（cdn.jsdmirror.com） |
| 4 | 官网 | `ikee002.top/updates/iKeeTeacherTool/latest.json` |
| 5 | GitHub | Releases API（权威源） |
| 6 | Gitee | Releases API（ikee002 镜像） |

- `updates/latest.json` 由发布 workflow 自动生成并提交，包含版本号、更新说明、安装包 SHA-256 与多镜像下载地址
- 下载后强制校验 SHA-256，校验不通过直接丢弃，不会执行任何未经验证的文件
- 全部走 HTTPS，重定向仅允许 GitHub / Gitee 官方域名

## 快速上手

1. 首次启动设置主密码（用于加密本地数据，每次启动需输入解锁）
2. 新建班级，导入学生名册（支持 Excel / CSV / OCR 拍照识别）
3. 导入课表（支持单时间与双时间 Excel，自动识别预览后确认导入）
4. 在 **设置** 中可配置：开机启动、关闭主界面行为、系统通知、本地 AI 开关

## 安全特性

- AES-GCM 256 位加密存储所有数据
- 每次启动需输入密码解锁
- 密码 SHA-256 哈希存储
- 数据全部本地存储，不上传服务器
- AI 助手完全离线推理，无任何网络请求

## 技术栈

- Electron 33（桌面应用框架）
- 原生 HTML/CSS/JS（无前端框架依赖）
- Web Crypto API（AES-GCM 加密）
- node-llama-cpp + Qwen3-1.7B GGUF（本地 AI 推理）
- Tesseract.js（OCR 识别）
- NSIS（安装程序打包）

## 常见问题

**Q：忘记主密码怎么办？**
A：数据使用密码派生密钥加密，密码丢失将无法恢复数据，请务必牢记。

**Q：AI 助手显示"不可用"？**
A：在 设置 → AI 中打开本地模型开关，会弹出启动自检清单，逐项检查本地推理组件、模型文件与模型加载；三项全部通过后开关才会真正打开。若某项失败，清单会显示具体原因。

**Q：更新检查提示"暂时无法连接更新源"？**
A：所有镜像都不可达时会出现，通常是网络受限。可稍后重试，或直接到 Releases 页面手动下载覆盖安装（数据不受影响）。

**Q：换电脑如何迁移数据？**
A：使用 数据备份 → 导出，在新电脑导入加密备份文件即可。

## 开发者

大茂小可 · [ikee002.top](https://ikee002.top)

## 开源协议

本项目采用 [GNU General Public License v2.0 (GPL-2.0)](LICENSE) 开源协议。

- 可以自由使用、修改、再分发
- 再分发的衍生作品必须同样以 GPL-2.0 开源，并附带协议文本
- 不提供任何担保
