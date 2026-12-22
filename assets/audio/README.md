# 竹里川麻动作语音与报牌

2026-12-22 制作。游戏自拟固定口令由 [Qwen3-TTS 1.7B CustomVoice](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice/tree/0c0e3051f131929182e2c023b9537f8b1c68adfe) 的预置声线 Eric（四川话）和 Serena（普通话）在 Windows 本机离线合成。模型与[官方项目](https://github.com/QwenLM/Qwen3-TTS)标注为 [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0)。语音为 AI 合成，音高和地方读音可能有差异。本仓库仅包含合成后的短句和切片索引，无录音、克隆音色、模型权重或在线推理依赖。

每条音轨含 12 条动作与 27 种牌名。使用 24 kHz 单声道 32 kbit/s MP3，去除过长首尾，短淡入淡出，按解码后的活跃片段校正响度。两条音轨的 cues.json 索引以秒记录起点和时长，牌序依次为万、筒、条，各从一到九。更新素材时应同步更换索引，逐条解码试听首尾完整度，保留段间静音。触发顺序和音量在 src/audio/ 管理。

构建使用 tools/voices.mjs 和 node build.mjs --sizes。网页只在选定声线后按内容地址加载，离线页面自行携带两条音轨。运行 node --test tests/audio_pack.test.mjs 及 python -B tests/sound_controls.py 检查音轨、网络行为、浏览器解码与降级。

普通话报牌在第一轮后进行了第二次统一处理。万、筒、条按同花色录制和剪辑，筒子用同一预置女声在自然闭塞点拼接数字和第三声同音的“桶”，九万末尾用同段的鼻音补全。最终两条音轨共 231,072 字节，正式文件需以本提交中 MP3 和索引为一组使用。
