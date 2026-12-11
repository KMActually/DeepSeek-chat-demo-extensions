# chat-demo-extensions

给官方开源的 [chat-demo](https://github.com/deepseek-ai/chat-demo)（v0.1.4）用的一键修改脚本。

双击运行，脚本会把 `files/` 里改好的文件复制进 chat-demo，然后正常启动即可。

## 改动内容

1. 移除请求中的 `safety_check: high` 参数，不再主动要求最高强度审核。
2. 服务端拒绝时保留已生成的思考和正文，不替换成模板答复，下方提示“已停止（服务端强制中断输出，以上内容可能不完整）”。
3. 设置 → 通用设置新增“系统提示词”编辑框，可修改随消息发送的提示词，留空则不发送。
4. 被拒绝的消息同样可以朗读和重新生成。
5. 增加会话搜索，会话置顶，批量管理会话功能
6. 增加思考强度选择
7. 增加消息统计

## 使用方法

1. 下载官方 chat-demo v0.1.4 源码并解压，得到 `chat-demo` 文件夹。
2. 把本文件夹放到 `chat-demo` 旁边（或里面），确保 `files` 文件夹和脚本在一起。
3. 双击 `install-extensions.cmd`。
4. 进入 `chat-demo` 双击 `start.cmd`，浏览器打开后按 Ctrl+F5，填写自己的 API Key。

详细步骤和常见问题见 [使用说明.txt](使用说明.txt)。

## 卸载

双击 `uninstall-extensions.cmd`，脚本会用 `originals/` 里的官方 v0.1.4 源码覆盖回原文件，并删除安装时新增的文件。只对未手动改过源码的 v0.1.4 仓库有效。

## 原理与边界

- 本工具只修改本机源码文件，不联网不上传任何内容。
- 审核本身在服务端，工具只是不再主动要求最高档，敏感内容仍可能被服务端拒绝。
- API Key 保存在浏览器本地存储中不在本工具内。
- 只支持官方 v0.1.4，其他版本或改动过的源码会被拒绝不会改坏文件。

## 许可证

- 本工具：MIT，Copyright (c) 2026 KMActually，见 [LICENSE](LICENSE)。
- `files/` 内包含基于 [deepseek-ai/chat-demo](https://github.com/deepseek-ai/chat-demo) 修改的源码，遵循其 MIT 许可证，Copyright (c) 2026 DeepSeek，见 [LICENSE-chat-demo.txt](LICENSE-chat-demo.txt)。

本项目与 DeepSeek 官方无关。使用时请遵守 DeepSeek 服务条款及当地法律法规。
