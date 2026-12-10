iKeeTeacherTool v2.1 - 项目说明
================================

【安装程序】
  iKeeTeacherTool_v2.1_安装程序.exe
  NSIS 标准安装程序，双击安装到 Program Files
  安装后自动创建桌面快捷方式和开始菜单
  支持通过控制面板卸载

【应用源码】
  src/index.html     - 应用主界面（HTML+CSS+JS 单文件）
  main.js            - Electron 主进程配置
  package.json       - 项目配置
  build/icon.ico     - 应用图标

【安装脚本】
  installer/install.bat   - 安装脚本（备用）
  installer/installer.nsi - NSIS 安装脚本

【功能模块】
  1. 数据看板 - 班级概览、当前节课、考勤趋势
  2. 课表     - 传统/双时间组合，含授课教师
  3. 学生名册 - 14项信息，含身份证/父母/家庭地址
  4. 考勤管理 - 按每节课记录
  5. 作业管理 - 发布与提交跟踪
  6. 成绩管理 - 考试录入与分析
  7. 家校沟通 - 沟通记录
  8. 班级事务 - 待办事项与通知公告
  9. 座位表   - 标准网格/小组/两列对坐
  10. 数据备份 - JSON 导入导出
  11. OCR识别  - 拍照/截图识别学生信息或课表

【开发者】
  大茂小可 · ikee002.top

【安全特性】
  - AES-GCM 256位加密存储所有数据
  - 每次启动需输入密码解锁
  - 密码 SHA-256 哈希存储
  - 数据全部本地存储，不上传服务器

【技术栈】
  - Electron 33 (桌面应用框架)
  - Web Crypto API (AES-GCM 加密)
  - NSIS 3.09 (安装程序打包)
  - 原生 HTML/CSS/JS (无框架依赖)

开发者：大茂小可 · ikee002.top

【开源协议】
  本项目采用 GNU General Public License v2.0 (GPL-2.0) 开源协议。
  完整协议文本见项目根目录的 LICENSE 文件，安装程序中也会展示。
  简述：
    - 可以自由使用、修改、再分发
    - 再分发的衍生作品必须同样以 GPL-2.0 开源，并附带协议文本
    - 不提供任何担保

AI生成
