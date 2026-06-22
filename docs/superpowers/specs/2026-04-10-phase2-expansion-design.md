# WASM NAS 工具集 — 第二期扩展设计文档

> **背景**：基于 `/Users/cynthia/Desktop/test/wasm-demo` 项目中的 14 个 WASM Demo 进行分析归类，筛选出适合纳入 WASM NAS 工具集的功能，结合业界最新实践重新选型，形成第二期扩展方案。

---

## 一、wasm-demo 项目 Demo 分析与筛选

### 1.1 原始 Demo 清单

| # | Demo | 原技术栈 | 功能简述 |
|---|------|---------|---------|
| 1 | FFmpeg 视频转码 | ffmpeg.wasm | 视频格式转换（MOV → MP4 等） |
| 2 | 人脸检测 | Go WASM + Pigo | 图片人脸/瞳孔检测与标注 |
| 3 | 手势识别 | TF.js + MediaPipe | 实时摄像头手部关键点检测 |
| 4 | QR 码识别 | OpenCV.js (~8MB) + WeChat QRCode | 图片 QR 码检测与解码 |
| 5 | 神经风格迁移 | OpenCV.js + Torch .t7 模型 | 图片艺术化风格转换 |
| 6 | Markdown → HTML | Go WASM + blackfriday | Markdown 文本转 HTML |
| 7 | 汉字转拼音 | Go WASM + go-pinyin | 中文转拼音（多种声调格式） |
| 8 | 身份证校验 | Go WASM + 自定义校验 | 15/18 位身份证合法性校验 |
| 9 | 手机号归属地 | Go WASM + phone.dat | 手机号运营商/归属地查询 |
| 10 | 通用数据校验 | Go WASM + regexp | 日期/邮箱/手机/URL/IP/MAC 等校验 |
| 11 | SSL 证书生成 | Go WASM + crypto/x509 | 自签名 CA 证书生成 |
| 12 | 八卦加密 | Go WASM + 自定义编码 | 文本转八卦符号编码 |
| 13 | IP 归属地查询 | Go WASM + ip2region | IP 地址→国家/省/市/ISP |
| 14 | 头像生成 | Go WASM + govatar | 基于名称生成确定性头像 |

### 1.2 筛选标准

项目定位为「WASM NAS 工具集」，筛选标准：

1. **必须使用 WASM 或浏览器高级 API**（WebCodecs、MediaPipe WASM backend、TF.js WASM backend 等）
2. **对 NAS 用户有实际价值**（文件处理、AI 分析、隐私保护等场景）
3. **纯 JS 可实现的不纳入**（不符合产品定位）

### 1.3 筛选结果

| Demo | 是否使用 WASM | NAS 价值 | 决策 |
|------|:---:|:---:|------|
| FFmpeg 视频转码 | ✅ ffmpeg.wasm / WebCodecs | ✅ 高 | **纳入** — 模块 4 |
| 人脸检测 | ✅ MediaPipe WASM | ✅ 中 | **纳入** — 模块 5 |
| 手势识别 | ✅ TF.js WASM backend | ⚠️ 低 | **纳入** — 技术 Demo |
| QR 码识别 | ✅ zxing-wasm | ✅ 中 | **纳入** — 模块 5 |
| 风格迁移 | ✅ TF.js WASM backend | ✅ 中 | **纳入** — 模块 5 |
| Markdown → HTML | ❌ 纯 JS | ⚠️ 低 | **不纳入** |
| 汉字转拼音 | ❌ 纯 JS | ❌ 无 | **不纳入** |
| 身份证校验 | ❌ 纯 JS | ❌ 无 | **不纳入** |
| 手机号归属地 | ❌ 纯 JS | ❌ 无 | **不纳入** |
| 通用数据校验 | ❌ 纯 JS | ❌ 无 | **不纳入** |
| SSL 证书生成 | ❌ Web Crypto API 原生 | ⚠️ 低 | **不纳入** |
| 八卦加密 | ❌ 纯 JS | ❌ 无 | **不纳入** |
| IP 归属地查询 | ⚠️ 可选 WASM | ⚠️ 低 | **不纳入** |
| 头像生成 | ❌ 纯 JS | ❌ 无 | **不纳入** |

**最终纳入 5 个功能，组成 2 个新模块。**

---

## 二、技术选型调研（业界最新实践）

### 2.1 视频处理领域

| 方案 | 技术 | 体积 | GPU 加速 | 浏览器支持 | 适用场景 |
|------|------|------|:---:|------------|---------|
| **WebCodecs API** | 浏览器原生 | 0 | ✅ | Chrome 94+ / Firefox 130+ / Edge 94+ / Safari 17.4+(部分) | 编解码、缩略图、压缩 |
| ffmpeg.wasm | Emscripten 编译 | ~25MB | ❌ | 全部（需 SharedArrayBuffer） | 复杂格式转换、滤镜 |
| @remotion/webcodecs | 基于 WebCodecs | ~200KB | ✅ | 同 WebCodecs | 视频剪辑、裁剪 |

**推荐**：WebCodecs API 为主 + ffmpeg.wasm 降级兜底。

**流式处理架构**：
- 输入：File System Access API / FileReader Stream → 不限文件大小
- 处理：WebCodecs 帧级流式解码/编码 → 内存占用仅为当前缓冲帧
- 输出：OPFS / Download Stream → 无需全量暂存
- NAS 文件：通过 HTTP Range 请求流式下载，边下载边处理

### 2.2 人脸检测领域

| 方案 | 技术 | 精度 | 性能 | 维护状态 |
|------|------|------|------|---------|
| **@mediapipe/tasks-vision** | MediaPipe (WASM+GPU) | 高 | 高 | Google 官方维护 |
| @vladmandic/face-api | TensorFlow.js | 中 | 中 | 社区维护 (2025.02) |
| Go WASM + Pigo | Go 编译 | 低 | 低 | 原项目不再活跃 |

**推荐**：`@mediapipe/tasks-vision`，支持 2m/5m 两种检测距离，支持图片和视频模式。

### 2.3 手势识别领域

| 方案 | 技术 | 关键点数 | 帧率 |
|------|------|---------|------|
| **@tensorflow-models/hand-pose-detection** | TF.js + MediaPipe backend | 21 个 3D 关键点 | 60fps (WebGL) |

**推荐**：保持现有方案，已是最优选择。

### 2.4 QR 码/条码识别领域

| 方案 | 技术 | 体积 | 格式支持 | 维护状态 |
|------|------|------|---------|---------|
| **zxing-wasm** | ZXing C++ → WASM | ~330KB | QR/DataMatrix/PDF417/Aztec/EAN 等 | 活跃 (v3.0.1, 2026.03) |
| html5-qrcode | 纯 JS | ~100KB | QR + 1D 条码 | 活跃 (757K 周下载) |
| OpenCV.js + WeChat QRCode | Emscripten | ~8MB | 仅 QR | 不推荐（体积过大） |

**推荐**：`zxing-wasm`，WASM 加速且体积仅 330KB，比原方案缩小 96%。

### 2.5 神经风格迁移领域

| 方案 | 技术 | 风格灵活性 | 模型大小 |
|------|------|-----------|---------|
| **TF.js 任意风格迁移** | TF.js + WASM/WebGL | 任意风格图 | ~12MB (MobileNet-v2 9.6MB + Transformer 2.4MB) |
| OpenCV.js + .t7 模型 | Emscripten + Torch | 仅预置 9 种 | ~8MB OpenCV + 每种模型 ~6MB |

**推荐**：TF.js 任意风格迁移，支持用户上传任意风格图，无需预训练模型集。

### 2.6 WASM 生态前沿趋势

#### WASI 与 Component Model
- WASI Preview 2 已稳定，WASI 0.3（预计 2026 年初）将支持原生 async
- WIT（WebAssembly Interface Types）实现跨语言组件组合
- Capability-based security 限制模块权限边界

#### Rust WASM 生态
- Rust 拥有最成熟的 WASM 工具链
- 2026 目标：`wasm32-wasip3` Tier 2、`wasm32-component-web` Tier 3
- **Photon**：Rust WASM 图像处理库，比 JS 快 4-10 倍
- **wasm-vips**：libvips WASM 编译，流式内存高效处理

#### 浏览器支持进展
- Safari 18.4 新增 Exception Handling + JS String Builtins
- 跨浏览器 WASM SIMD / Threads / Exception Handling 基本统一
- WebCodecs API 全面成熟

#### 对本项目的影响
- 当前选型以成熟方案为主（MediaPipe、TF.js、WebCodecs）
- 后续可关注 Photon（替代 Canvas API 图片处理）和 wasm-vips（流式图片处理）
- WASI Component Model 主要影响服务端/边缘场景，浏览器端影响有限

---

## 三、新增模块设计

### 3.1 模块 4：多媒体处理工具箱（P2）

#### 背景与痛点

- NAS 用户存储大量视频文件（手机拍摄 MOV、相机 MKV、下载的 WebM 等），格式转换需求频繁
- 现有方案依赖桌面软件（HandBrake、格式工厂）或在线服务（CloudConvert），存在隐私风险
- NAS 场景的核心优势：文件已在本地网络，无需上传到第三方服务
- WebCodecs API 在 2025-2026 已全面成熟，可利用硬件编解码器

#### F4.1 视频格式转换与处理

**功能需求：**

- 视频格式转换：MOV → MP4、WebM → MP4、MKV → MP4、AVI → MP4 等
- 视频压缩：可配置比特率（低画质/标准/高画质），实时显示预估输出大小
- 视频缩略图提取：从视频中提取指定时间点的帧作为封面图
- 视频裁剪：按时间段截取片段（设定起止时间）
- 转换过程显示实时进度、预计剩余时间、当前帧率
- 文件来源支持双模式：本地上传（File API）+ NAS 文件选择（流式下载）

**交互设计参考：**

- 视频预览区：支持播放、拖动进度条定位
- 裁剪交互：时间轴 + 双端拖柄选择片段（参考剪映/CapCut 的时间轴交互）
- 压缩交互：类似 Squoosh 的滑块对比，左右对比压缩前后画质
- 批量操作：队列式处理，显示每个任务的状态和进度

**技术方案要点：**

| 层次 | 技术选型 | 说明 |
|------|---------|------|
| 编解码 | WebCodecs API (主) | 浏览器原生，支持 GPU 硬件编解码 |
| 降级方案 | ffmpeg.wasm | Safari < 17.4 或 WebCodecs 不支持的格式 |
| 容器解析 | mp4box.js / webm-muxer | MP4/WebM 容器的 demux/mux |
| 文件读取 | File System Access API + Streams | 流式读取，不限文件大小 |
| 文件写入 | OPFS / Download Stream | 流式写入，避免内存暴涨 |
| 计算隔离 | Web Worker | 编解码在 Worker 中执行，主线程保持响应 |

**流式处理架构：**

```
文件来源 (File API / NAS HTTP Range)
    ↓ ReadableStream
容器 Demux (mp4box.js)
    ↓ EncodedVideoChunk / EncodedAudioChunk
WebCodecs VideoDecoder / AudioDecoder
    ↓ VideoFrame / AudioData
[可选变换: 缩放/裁剪/添加水印]
    ↓
WebCodecs VideoEncoder / AudioEncoder
    ↓ EncodedVideoChunk / EncodedAudioChunk
容器 Mux (mp4box.js / webm-muxer)
    ↓ WritableStream
文件输出 (OPFS → Download / NAS Save)
```

**非功能需求：**

- 不设文件大小硬限制，采用全流式架构
- 内存占用始终可控（仅缓冲数帧），由设备硬件能力决定处理速度
- 处理前给出预估时间（基于文件大小、编码格式和设备性能基准测试）
- WebCodecs 路径利用硬件编解码器，720p 转码 ≥ 40fps
- ffmpeg.wasm 降级路径限制 1GB（MEMFS 内存模型约束）
- 支持后台处理（Page Visibility API 检测，Worker 中持续处理）

---

### 3.2 模块 5：AI 视觉工具箱（P2）

#### 背景与痛点

- NAS 存储大量照片/视频，但缺少本地化的 AI 分析能力
- 在线 AI 服务（Face++、百度 AI 等）存在隐私风险，用户不愿将家庭照片上传第三方
- 浏览器端 ML 推理已成熟（MediaPipe WASM、TensorFlow.js），可完全在本地完成
- 原 wasm-demo 中的 4 个 AI Demo 验证了可行性，但技术栈陈旧需要升级

#### F5.1 人脸检测

**功能需求：**

- 上传图片或调用本地摄像头，检测人脸位置
- 显示人脸边框 + 关键点标注（眼、鼻、嘴、耳）
- 支持多人脸同时检测
- 检测结果信息展示：人脸数量、每张脸的置信度、关键点坐标
- 文件来源：本地上传 + NAS 文件选择
- 可选：批量扫描 NAS 相册中的人脸（流式逐张处理）

**技术方案要点：**

| 项目 | 选型 |
|------|------|
| 核心库 | `@mediapipe/tasks-vision` (Google 官方) |
| 检测模型 | BlazeFace Short Range (2m) / Full Range (5m) |
| 运行时 | WASM + GPU 加速（WebGL delegate） |
| 渲染 | Canvas 2D 叠加层绘制关键点和边框 |

**非功能需求：**

- 单张图片检测 ≤ 200ms
- 实时摄像头模式 ≥ 15fps
- 模型文件首次加载后缓存到 Cache API，后续秒级启动
- 模型总大小 ≤ 5MB

#### F5.2 手势识别

**功能需求：**

- 实时摄像头手势检测，检测 21 个手部 3D 关键点
- Canvas 叠加渲染手部骨骼连线
- 左右手识别（Handedness）
- 支持基础手势识别：握拳、张开、OK、比心、剪刀手等
- 手势触发交互演示（如比 OK 触发屏幕动画）

**技术方案要点：**

| 项目 | 选型 |
|------|------|
| 核心库 | `@tensorflow-models/hand-pose-detection` |
| 检测模型 | MediaPipe Hands |
| Backend | WebGL (优先) → WASM (降级) |
| 帧处理 | requestAnimationFrame 循环 + Canvas 渲染 |

**非功能需求：**

- 实时检测帧率 ≥ 30fps (WebGL backend)
- 支持同时检测双手
- 模型缓存策略同 F5.1

#### F5.3 QR 码与条码识别

**功能需求：**

- 摄像头实时扫描识别
- 上传图片识别（单张或批量）
- 支持格式：QR Code、Data Matrix、PDF417、Aztec、EAN-8/13、UPC-A/E、Code 128、Code 39 等
- 识别结果展示：内容文本 + 条码类型 + 位置框
- 识别结果一键复制到剪贴板
- URL 类型结果提供快捷跳转（需用户确认）
- 批量扫描：从 NAS 相册批量提取 QR 码内容

**技术方案要点：**

| 项目 | 选型 |
|------|------|
| 核心库 | `zxing-wasm` v3 (ZXing C++ → WebAssembly) |
| 体积 | ~330KB (vs OpenCV.js ~8MB，缩小 96%) |
| 运行时 | WebAssembly |
| 多格式 | 内置支持 20+ 条码格式 |

**非功能需求：**

- 实时扫描帧率 ≥ 15fps
- 单张图片识别 ≤ 100ms
- 批量模式逐张流式处理，不阻塞 UI

#### F5.4 神经风格迁移

**功能需求：**

- 上传内容图（照片）+ 风格图（艺术画），生成艺术化图片
- 支持**任意**风格图（用户自行上传，不限于预置风格集）
- 风格强度可调（0-100% 滑块）
- 提供预置风格参考图（油画、水彩、素描等经典风格）
- 实时预览（缩略图尺寸快速预览 → 确认后全尺寸渲染）
- 结果可下载或保存回 NAS

**技术方案要点：**

| 项目 | 选型 |
|------|------|
| 核心库 | TensorFlow.js 任意风格迁移 |
| 风格网络 | MobileNet-v2 (~9.6MB) |
| 变换网络 | Depthwise Separable Conv (~2.4MB) |
| Backend | WebGL (优先) → WASM (降级) |

**交互设计参考：**

- [Arbitrary Style Transfer in Browser](https://reiinakano.github.io/arbitrary-image-stylization-tfjs)
- 风格强度滑块 + 实时预览
- 支持风格混合：多个风格图加权平均

**非功能需求：**

- 缩略图预览（256×256）≤ 1 秒
- 全尺寸渲染（1080p）≤ 10 秒
- 模型总大小 ~12MB，首次加载后缓存

---

### 3.3 模块 5 通用架构

所有 AI 视觉工具共享以下基础设施：

**模型管理：**

```
Cache API / OPFS
├── mediapipe-face-detector/     → F5.1 人脸检测模型
├── hand-pose-detection/         → F5.2 手势识别模型
├── zxing-wasm/                  → F5.3 WASM 二进制
└── style-transfer/              → F5.4 风格迁移模型
```

- 首次使用时下载模型，缓存到 Cache API
- 后续启动直接从缓存加载，秒级就绪
- 提供模型管理页面：查看已缓存模型、手动清除、预下载

**计算架构：**

- 所有推理在 Web Worker 中执行
- WebGL backend 优先（GPU 加速），降级到 WASM backend（CPU）
- 摄像头流处理：requestAnimationFrame → Canvas → Worker 推理 → Canvas 渲染

**隐私保证：**

- 所有图片/视频数据仅在浏览器内存中处理
- 模型文件从 NAS 本地加载（PWA 缓存），不依赖外部 CDN
- 处理完成后主动释放 GPU/内存资源

---

## 四、通用需求更新

### 4.1 文件交互（扩展）

在原有文件交互基础上，明确双模式文件来源：

**模式 1：本地上传**
- 通过 File Input / 拖拽从用户本地设备选择文件
- File API 直接读取，零网络延迟
- 适用于：从电脑/手机本地选择文件

**模式 2：NAS 文件选择**
- 从 NAS 存储中选取文件
- 如果绿联 UGOS 提供文件选择器 API：通过 API 获取文件路径/流
- 如果没有 API：通过 HTTP Range 请求流式下载
- 小文件（图片 < 50MB、PDF < 100MB）：可全量下载后处理
- 大文件（视频）：必须流式边下载边处理
- 适用于：操作 NAS 上已有的文件

**模式通用要求：**
- 两种模式通过统一的 `FileService` 接口抽象，上层业务代码无需关心来源
- 大文件处理时显示下载进度 + 处理进度双进度条
- 处理结果支持下载到本地或保存回 NAS 指定目录

### 4.2 浏览器兼容性（扩展）

新增模块的浏览器要求：

| 功能 | 最低浏览器版本 |
|------|-------------|
| WebCodecs API | Chrome 94+ / Firefox 130+ / Edge 94+ / Safari 17.4+(部分) |
| MediaPipe WASM | Chrome 90+ / Firefox 89+ / Edge 90+ / Safari 15.2+ |
| TensorFlow.js WebGL | Chrome 90+ / Firefox 89+ / Edge 90+ / Safari 15.2+ |
| zxing-wasm | 所有支持 WASM 的浏览器 |
| OPFS | Chrome 86+ / Firefox 111+ / Edge 86+ / Safari 15.2+ |
| File System Access API | Chrome 86+ / Edge 86+ (其他浏览器降级为 File Input) |

不支持 WebCodecs 的浏览器自动降级到 ffmpeg.wasm 路径。

---

## 五、需求文档更新计划

### 5.1 requirements.md 变更

| 章节 | 操作 |
|------|------|
| 一、第一期功能模块总览 | 更名为「功能模块总览」，新增二期模块表格 |
| 七、模块 4：多媒体处理工具箱 | 新增（F4.1 视频格式转换与处理） |
| 八、模块 5：AI 视觉工具箱 | 新增（F5.1-F5.4 四个功能） |
| 五、通用需求 > 文件交互 | 补充双模式文件来源 |
| 五、通用需求 > 浏览器兼容性 | 补充 WebCodecs/OPFS 等要求 |
| 六、后续规划 | 更新，移除已纳入的功能，保留剩余 |
| 七、成功指标 | 新增视频处理和 AI 视觉相关指标 |

### 5.2 tech-plain/ 新增文档

| 文件 | 内容 |
|------|------|
| F4.1-视频格式转换与处理.md | WebCodecs + ffmpeg.wasm 双轨方案、流式架构、容器解析 |
| F5.1-人脸检测.md | MediaPipe tasks-vision 集成、模型管理、Canvas 渲染 |
| F5.2-手势识别.md | TF.js hand-pose-detection、手势分类算法、实时帧处理 |
| F5.3-QR码与条码识别.md | zxing-wasm 集成、摄像头扫描、批量识别 |
| F5.4-神经风格迁移.md | TF.js 任意风格迁移、模型加载策略、风格混合算法 |
| 附录-WASM生态前沿展望.md | WASI / Component Model / Rust WASM 趋势参考 |

### 5.3 implement-plan.md 变更

新增 Phase 4 和 Phase 5：

```
Phase 4: 多媒体处理（P2）          Phase 5: AI 视觉（P2）
  ↓ 依赖 Phase 0                    ↓ 依赖 Phase 0
  F4.1 视频格式转换与处理            F5.1 人脸检测
                                     F5.2 手势识别  ─┐
                                     F5.3 QR 码识别  ├─ 并行
                                     F5.4 风格迁移  ─┘
```

新增里程碑：

| 里程碑 | 包含 Phase | 可演示内容 | 预估周期 |
|--------|-----------|-----------|---------|
| M4 — 多媒体工具上线 | Phase 4 | 视频转码/压缩/裁剪/缩略图 | 2-3 周 |
| M5 — AI 视觉工具上线 | Phase 5 | 人脸/手势/QR/风格迁移 4 个工具 | 2-3 周 |

---

## 六、成功指标（新增）

| 指标 | 目标值 |
|------|--------|
| 视频 720p 转码帧率（WebCodecs 路径） | ≥ 40fps |
| 视频处理内存占用 | 不随文件大小线性增长（流式） |
| 人脸检测单张图片 | ≤ 200ms |
| 人脸检测实时帧率 | ≥ 15fps |
| 手势识别实时帧率 | ≥ 30fps |
| QR 码单张识别 | ≤ 100ms |
| 风格迁移缩略图预览 | ≤ 1 秒 |
| 风格迁移全尺寸渲染 (1080p) | ≤ 10 秒 |
| AI 模型二次启动（缓存命中） | ≤ 500ms |
