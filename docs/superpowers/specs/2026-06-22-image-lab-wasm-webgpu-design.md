# 图片处理中心：WASM / WebGPU / FFmpeg 技术设计

## 1. 目标

新增一个独立的 **图片处理中心 / Image Lab**，把图片能力从普通工具集合升级为可持续扩展的专业图片处理模块。这个模块后续可以迁移到 NAS 相册功能里，因此第一版就要保证功能边界清晰、算法链路可解释、技术选型不是为了堆名词。

第一阶段聚焦：

- 图片处理中心入口。
- 证件照工具：白底、红底、蓝底一键切换，一寸、二寸导出。
- AI 证件照基础能力：人像分割、人脸感知裁切、mask refine、高清导出。
- WASM-backed 模型运行、Worker 队列、模型缓存、性能日志。
- WebGPU 渲染适配层预留，但只在滤镜、美颜、大图实时预览等场景启用。

第一阶段不做完整美颜编辑器、不做视频剪辑、不做复杂去水印。FFmpeg 和 WebCodecs 进入后续视频阶段。

## 2. 技术复审结论

当前项目最优路线不是“Canvas 先做一个简单 demo”，而是 **AI 证件照基础版**：

- 证件照换背景的质量核心是人像 mask，不是单纯颜色替换。
- 四角取色和 flood fill 只能处理纯色背景，对生活照、头发边缘、衣服边缘很容易失败。
- MediaPipe Tasks Vision 的 Image Segmenter 和 Face Landmarker 是成熟的浏览器端方案，适合作为第一阶段的 WASM-backed AI 能力。
- WebGPU 在第一阶段不应该硬上，因为证件照单张静态合成通常瓶颈在模型推理和 mask 质量，而不是 GPU shader。
- WebGPU adapter 需要现在设计，后续滤镜调色、相机美颜、大图实时预览可以自然接入。
- FFmpeg.wasm 和 WebCodecs 暂时不进图片处理第一阶段，它们在视频剪辑、抽帧、转码、封装时才真正有价值。

因此第一阶段的技术重点是：

```txt
MediaPipe WASM 模型
  -> 人像分割 + 人脸关键点
  -> mask refine
  -> 人脸感知裁切
  -> Canvas / OffscreenCanvas 合成导出
  -> WebGPU renderer 接口预留
```

## 3. WASM、WebGPU、WebGL、WebCodecs、FFmpeg 的分工

这些技术不是同一维度，不能简单比较谁替代谁。

| 技术 | 本质 | 运行侧重点 | 在本项目里的职责 |
| --- | --- | --- | --- |
| WASM | 高性能代码运行格式 | CPU | AI 模型 CPU 后端、MediaPipe runtime、OpenCV/Rust 图像算法、FFmpeg.wasm |
| WebGPU | 现代 GPU 计算和渲染 API | GPU | 实时滤镜、大图像素计算、mask 合成、美颜 shader、重模型 GPU EP |
| WebGL | 老一代 GPU 图形 API | GPU | 兼容性 fallback、传统 shader 滤镜、低端设备 GPU 预览 |
| WebCodecs | 浏览器原生音视频编解码 API | 硬件编解码 / 系统能力 | 视频帧解码、逐帧处理后编码 |
| FFmpeg.wasm | FFmpeg 编译到 WASM | CPU | 视频转码、裁剪、抽帧、音频提取、容器处理 |

选型原则：

- 轻量 AI 模型先用 WASM 后端，兼容性和工程复杂度更可控。
- 当模型或滤镜计算明显吃 GPU 时，再引入 WebGPU EP 或 WebGPU shader。
- WebGL 只作为 WebGPU 不可用时的 GPU fallback，不作为长期主架构。
- WebCodecs 负责视频帧进出，FFmpeg.wasm 负责容器、格式和转码。
- 单张图片处理不引入 FFmpeg；这会让包体和启动成本变重，收益很低。

## 4. 业内方案对比

### 4.1 Canvas 传统算法

典型做法：

- Canvas 读取像素。
- 四角采样估计背景色。
- flood fill 找背景连通区域。
- 替换背景色并导出。

优点：

- 无模型依赖，包体小。
- 实现简单，适合作为 fallback。
- 便于讲解基础图像处理。

问题：

- 对复杂背景、头发边缘、半透明区域效果差。
- 对衣服颜色接近背景、阴影、渐变背景容易误判。
- 很难达到“专业 P 图软件”的质量预期。

结论：

- 保留为 fallback 和教学说明。
- 不作为正式证件照质量主路径。

### 4.2 MediaPipe Tasks Vision

典型做法：

- 使用 `@mediapipe/tasks-vision`。
- Image Segmenter 输出人像或语义分割 mask。
- Face Landmarker 输出人脸关键点。
- Worker 中运行模型，主线程只负责 UI 和预览。

优点：

- 官方支持 Web 使用方式。
- 模型和 runtime 面向端侧设备，适合浏览器/NAS Web 场景。
- API 对 Vue 项目友好，接入复杂度低于自研模型推理链路。
- WASM-backed 能真实体现端侧 AI 能力。

问题：

- 模型文件和 runtime 会增加首屏下载体积。
- `segment()` 同步调用会阻塞线程，必须放进 Worker。
- 人像分割不是专业影楼级 matting，头发丝和透明边缘需要 refine。

结论：

- Phase 1 推荐采用。
- Image Segmenter 用于人像 mask，Face Landmarker 用于裁切和质量检测。
- Canvas/flood fill 作为低配 fallback。

### 4.3 ONNX Runtime Web

典型做法：

- 使用 ONNX Runtime Web。
- 轻量模型走 WASM EP。
- 重模型或实时处理走 WebGPU EP。

优点：

- 模型选择更自由。
- WebGPU EP 可以更好利用客户端 GPU。
- 后续可接入更强的人像 matting、超分、美颜模型。

问题：

- 模型选型、量化、预处理、后处理都需要自己维护。
- WebGPU EP 的设备兼容性和调试复杂度更高。
- 第一阶段会拉长实现周期。

结论：

- 不作为 Phase 1 首选。
- 作为 Phase 2/3 的增强路线，尤其用于高级人像 matting、超分、AI 修复。

### 4.4 WebGPU Shader 自研滤镜管线

典型做法：

- 图片上传后转成 GPU texture。
- 每个滤镜是一个 shader pass。
- 滑杆变化时只更新 uniform，不重复 CPU 像素循环。
- 最终从 GPU texture 导出或回读。

优点：

- 大图和实时预览性能好。
- 很适合 LUT、曲线、HSL、曝光、对比、颗粒、暗角、背景虚化。
- 技术展示价值高，和专业 P 图软件方向一致。

问题：

- 不适合第一版证件照直接硬上。
- WebGPU 不是所有浏览器都完整可用，需要 fallback。
- GPU readback 成本高，导出链路要谨慎设计。

结论：

- Phase 1 设计 adapter。
- Phase 2 滤镜调色正式实现 WebGPU renderer。

## 5. 模型大小与 NAS 部署

### 5.1 模型大小预期

MediaPipe Web 方案通常包含：

- `@mediapipe/tasks-vision` JS 包。
- vision wasm runtime。
- Image Segmenter 模型文件。
- Face Landmarker 模型文件。

第一阶段按 **10MB 到 25MB 下载预算**设计较稳妥。最终大小必须在选定具体模型后用 `Content-Length` 或构建产物统计确认，不能只凭印象写死。

模型策略：

- 首次进入证件照页时懒加载模型，不放进应用首屏。
- 人像分割和人脸关键点分开加载，先显示 UI，再加载能力。
- 使用带 hash 的模型文件名，例如 `selfie-segmenter-v1.abcd.task`。
- 文档中记录每个模型的实际大小、版本、来源、用途和替换条件。

### 5.2 普通 NAS 能不能跑

可以，但关键点是：**模型推理跑在客户端浏览器，不跑在 NAS CPU 上**。

NAS 主要负责：

- 托管前端静态资源。
- 托管模型文件。
- 读取相册原图或缩略图。
- 保存用户导出的结果。

用户电脑或手机负责：

- 下载模型。
- 在浏览器 Worker 中运行 WASM 模型。
- 执行图片合成、预览、导出。

这对普通 NAS 是友好的，因为 NAS 不需要承担 AI 推理压力。真正需要关注的是：

- NAS 静态资源缓存策略是否正确。
- 模型文件是否支持断点/缓存。
- 相册原图是否需要先生成适合前端处理的中等尺寸代理图。
- 多用户同时使用时，NAS 是否会被大图下载拖慢。

### 5.3 NAS 相册迁移要求

Image Lab 不能绑定当前 demo 页面的状态结构。后续迁移到 NAS 相册时，只允许替换资源来源和保存目标，不重写算法。

必须抽象：

- `ImageSourceProvider`：从本地上传、NAS 相册、相机拍摄拿图。
- `ImageAsset`：统一描述原图、预览图、缩略图、EXIF、尺寸、MIME。
- `ImageJob`：统一描述处理任务。
- `ImageProcessor`：算法入口，不依赖 Vue 组件。
- `ImageExportTarget`：下载到本地或保存回 NAS 相册。

## 6. WebGPU Renderer Adapter 原理

WebGPU adapter 不是一上来就写 shader，而是定义一个稳定的渲染接口，让后续滤镜、美颜、背景虚化可以切换不同后端。

推荐接口：

```ts
type RenderBackend = 'webgpu' | 'webgl' | 'canvas2d';

interface ImageRenderer {
  backend: RenderBackend;
  isSupported(): Promise<boolean>;
  init(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<void>;
  uploadSource(source: ImageBitmap): Promise<void>;
  render(params: RenderParams): Promise<void>;
  export(options: ExportOptions): Promise<Blob>;
  dispose(): void;
}
```

运行时选择：

```txt
优先 WebGPU
  -> 不支持则 WebGL
  -> 仍不支持则 Canvas2D
```

WebGPU 普通电脑能不能跑：

- 现代 Chrome / Edge / 桌面浏览器环境通常更有机会支持。
- Safari、旧浏览器、部分低端设备需要检测后 fallback。
- WebGPU 需要安全上下文，本地开发用 localhost 没问题，NAS 部署应使用 HTTPS 或符合浏览器安全策略。
- 即使浏览器有 `navigator.gpu`，也要实际 `requestAdapter()` 和 `requestDevice()` 成功后才算可用。

为什么推荐 adapter：

- UI 不关心底层是 WebGPU、WebGL 还是 Canvas。
- WebGPU 不可用时产品仍可用。
- 后续可以逐步迁移单个滤镜 pass，不需要重写页面。
- 性能日志可以对比不同 backend 的真实耗时，晋升材料更有说服力。

## 7. AI 证件照 Phase 1 详细流程

### 7.1 主流程

```txt
用户上传图片
  -> decodeImage 生成 ImageBitmap
  -> 生成缩略图和预览图
  -> Worker 懒加载 MediaPipe 模型
  -> Face Landmarker 检测人脸
  -> Image Segmenter 生成人像 confidence mask
  -> mask refine
  -> 人脸感知裁切到证件照比例
  -> 替换白底 / 红底 / 蓝底
  -> Canvas / OffscreenCanvas 合成预览
  -> 高清导出 JPEG / PNG
```

### 7.2 人脸感知裁切

第一版不能只做中心裁切。证件照最影响质量的是脸部位置、头顶空间和肩部保留。

裁切策略：

- 如果 Face Landmarker 成功，使用脸部关键点估算人脸框。
- 将双眼中心或脸部中心放在证件照推荐位置。
- 保留头顶空间，避免贴边。
- 保留肩部区域，避免裁得太紧。
- 如果检测到多张脸，提示用户选择或默认取面积最大的人脸。
- 如果未检测到脸，回退中心 cover 裁切，并提示质量风险。

第一阶段只内置：

- 一寸：`295 x 413`
- 二寸：`413 x 579`

后续扩展：

- 社保照、签证照、护照照。
- 自定义像素、毫米、DPI。
- 规则模板配置化。

### 7.3 换底色

内置背景：

- 白底：`#ffffff`
- 红底：`#d9001b`
- 蓝底：`#2f6fe4`

处理要求：

- 原始图片不被修改。
- 预览使用中等尺寸，导出使用目标尺寸重新合成。
- 合成使用 alpha mask，避免直接覆盖人物边缘。
- 导出前确保输出尺寸精确等于证件照规格。

### 7.4 缩略图实现

缩略图不是把原图直接塞进 `<img>`，而是单独生成轻量资源。

流程：

```txt
原图 Blob / File
  -> createImageBitmap
  -> 按最长边 240px 或 320px 等比缩放
  -> OffscreenCanvas / Canvas 绘制
  -> convertToBlob / toBlob
  -> objectURL 供 UI 使用
```

注意：

- 原图、预览图、缩略图三者分开管理。
- 缩略图只服务列表和上传状态，不参与最终导出。
- 切换背景色不重复生成缩略图。
- 替换图片时 revoke 旧 object URL。
- 批量场景中只保留可见区域附近的缩略图，避免内存膨胀。

## 8. Mask Refine 原理

模型输出通常不是最终可直接合成的专业 mask，需要后处理。

推荐流程：

```txt
confidence mask
  -> threshold / soft threshold
  -> remove small islands
  -> fill small holes
  -> edge-aware erode / dilate
  -> feather
  -> alpha matte composite
```

### 8.1 Threshold

把模型置信度转成人像 alpha。简单阈值会产生硬边，因此推荐：

- 人物内部高置信度设为 1。
- 背景低置信度设为 0。
- 边缘区间保留渐变 alpha。

### 8.2 Remove Small Islands

去掉背景中误识别的小块人像区域。可使用连通域算法：

- 面积小于阈值的前景块删除。
- 面积小于阈值的背景洞填补。

这部分 CPU 密集，初版可 JS 实现，后续可迁移到 WASM SIMD。

### 8.3 Erode / Dilate

轻微腐蚀或膨胀 mask，解决背景残边或人物被吃掉的问题。

策略：

- 如果背景边缘残留明显，轻微腐蚀前景。
- 如果头发或肩膀被切掉，轻微膨胀前景。
- 参数不暴露给普通用户，作为内部质量配置。

### 8.4 Feather

对边缘做小半径羽化，让背景替换不出现硬边。羽化半径要和输出尺寸相关：

- 预览图半径小。
- 高清导出按目标尺寸比例放大。

### 8.5 质量兜底

如果 mask 置信度低：

- UI 提示“背景复杂，AI 分割置信度较低”。
- 允许用户继续导出。
- 后续版本提供手动擦除/恢复画笔。

## 9. 批量处理队列

虽然第一阶段 UI 可以先做单张，但底层要按批处理设计，方便后续 NAS 相册扩展。

### 9.1 Job 模型

```ts
interface ImageJob {
  id: string;
  source: ImageAsset;
  operation: 'id-photo' | 'filter' | 'beauty' | 'watermark';
  params: Record<string, unknown>;
  status: 'queued' | 'running' | 'done' | 'failed' | 'cancelled';
  progress: number;
}
```

### 9.2 并发策略

- 模型推理默认并发 `1`，避免多个大模型同时抢内存。
- 缩略图生成可以并发 `2-4`，但要按设备能力调整。
- 导出高清图时限制并发，避免 Canvas 和 ImageBitmap 占满内存。
- 支持取消任务，取消后释放 ImageBitmap、object URL、临时 canvas。

### 9.3 性能日志

每个 job 记录：

- 解码耗时。
- 模型加载耗时。
- 分割耗时。
- mask refine 耗时。
- 合成耗时。
- 导出耗时。
- backend：`wasm` / `webgpu` / `webgl` / `canvas2d`。

这既能帮助调试，也能成为晋升项目里的技术证据。

## 10. 模型缓存与版本管理

缓存目标：

- 第二次进入证件照页不重复下载模型。
- 模型可版本化替换。
- NAS 离线或弱网下尽量稳定。

推荐策略：

- 模型文件放在 `public/models/image-lab/` 或 NAS 静态资源目录。
- 文件名包含版本和 hash。
- HTTP 响应使用长期缓存。
- 应用层用 Cache API 或 IndexedDB 记录模型 manifest。
- manifest 记录模型名称、版本、URL、hash、大小、用途。
- 模型加载失败时回退 Canvas/flood fill，并显示降级状态。

缓存边界：

- 不把用户原图长期缓存在浏览器，除非用户明确开启本地草稿。
- 模型可以长期缓存。
- 临时缩略图和预览 object URL 页面关闭或图片替换时释放。

## 11. 模块结构

建议新增：

```txt
src/views/image-lab/
  ImageLabHome.vue
  id-photo/
    IdPhotoTool.vue
    components/
      IdPhotoPreview.vue
      IdPhotoControls.vue
      IdPhotoSpecPicker.vue
      BackgroundColorPicker.vue
      ProcessingTimeline.vue

src/utils/image-lab/
  decodeImage.ts
  thumbnail.ts
  canvasExport.ts
  idPhotoProcessor.ts
  maskRefine.ts
  performanceLog.ts

src/utils/image-lab/ai/
  visionModelLoader.ts
  portraitSegmenter.ts
  faceLandmarker.ts
  modelManifest.ts

src/utils/image-lab/renderers/
  types.ts
  canvasRenderer.ts
  webglRenderer.ts
  webgpuRenderer.ts
  rendererFactory.ts

src/workers/image-lab/
  imageJob.worker.ts
  model.worker.ts

src/types/imageLab.ts
```

原则：

- Vue 组件只管交互和展示。
- 算法函数不依赖 Vue。
- AI 模型加载和推理在 Worker 内。
- renderer 只负责渲染和导出，不负责业务规则。
- NAS 迁移时替换 source/export adapter，不改处理内核。

## 12. 图片处理中心产品范围

### 12.1 首页分类

四个入口：

- 证件照：第一阶段可用。
- 相机美颜：规划中。
- 水印工具：规划中。
- 滤镜调色：规划中。

首页要像专业工具套件，不是普通列表。每个分类展示：

- 功能名称。
- 当前状态。
- 技术重点。
- 是否可进入。

### 12.2 证件照页面

布局：

- 左侧：上传、原图缩略图、处理状态。
- 中间：证件照实时预览。
- 右侧：规格、背景色、导出格式、质量、下载。
- 底部或折叠区：技术说明和耗时统计。

技术说明需要写清：

- 当前使用人像分割模型。
- 模型运行在浏览器 WASM/Worker，不上传图片。
- WebGPU 当前作为渲染能力预留，滤镜和美颜阶段启用。
- 背景复杂时可能需要手动修正，这是后续画笔工具的方向。

## 13. 错误处理

必须处理：

- 图片格式不支持。
- HEIC 解码失败。
- 图片过大导致内存压力。
- 模型下载失败。
- 模型初始化失败。
- 人脸检测失败。
- 人像分割置信度低。
- WebGPU 初始化失败。
- 导出失败。

降级策略：

- 模型失败：切换 Canvas/flood fill 简易换底，并标注效果有限。
- WebGPU 失败：使用 WebGL 或 Canvas2D。
- 人脸检测失败：使用中心裁切。
- 人像分割失败：允许用户保留原背景或使用简易背景识别。

错误不应清空用户已上传图片和已选参数，除非用户主动重置。

## 14. 测试策略

### 14.1 单元测试

- 缩略图尺寸和比例正确。
- 一寸、二寸输出尺寸正确。
- mask refine 不改变输入 mask。
- 小连通域清理逻辑正确。
- 背景色配置稳定。
- rendererFactory 能按能力选择 fallback。

### 14.2 组件测试

- 上传后展示缩略图和预览。
- 模型加载中显示状态。
- 切换白底、红底、蓝底后预览更新。
- 切换规格后裁切和导出尺寸更新。
- 模型失败时进入降级提示。

### 14.3 手动视觉验证

测试图片覆盖：

- 白底证件照。
- 蓝底证件照。
- 红底证件照。
- 生活照人像。
- 复杂背景人像。
- 头发边缘明显的人像。
- 大尺寸照片。
- 移动端窄屏。

验证点：

- 人脸位置是否合理。
- 头顶空间是否自然。
- 肩部是否保留。
- 背景边缘是否有明显硬边。
- 红底、蓝底是否均匀。
- 导出尺寸是否精确。

### 14.4 性能验证

记录目标：

- 首次模型加载耗时。
- 二次进入缓存命中耗时。
- 单张分割耗时。
- 高清导出耗时。
- 大图内存是否稳定释放。

不承诺固定毫秒数，因为设备差异很大，但必须在 UI 中暴露耗时统计，方便后续优化。

## 15. 演进路线

### Phase 1：Image Lab + AI 证件照基础版

- 新增图片处理中心入口。
- 新增 AI 证件照工具。
- 使用 MediaPipe Tasks Vision 的 Image Segmenter 和 Face Landmarker。
- 使用 WASM-backed 模型和 Worker 队列。
- 实现 mask refine、缩略图、高清导出、模型缓存。
- 设计 WebGPU renderer adapter，但不强行启用 shader。

### Phase 2：WebGPU 滤镜调色

- 实现 WebGPU renderer。
- 支持 LUT、曲线、HSL、曝光、对比、色温、颗粒、暗角。
- Canvas/WebGL fallback。
- 大图预览使用 preview texture，导出使用高清路径。

### Phase 3：相机美颜

- 人脸关键点复用 Phase 1。
- WebGPU 实现实时局部磨皮、美白、亮眼。
- WASM/ONNX 模型可用于更高级的人脸区域、皮肤分割、发丝修复。

### Phase 4：水印与修复

- 添加文字水印、图片水印、平铺水印。
- 去水印只面向用户自有图片。
- 简单区域修复可用 Canvas/WASM。
- AI 修复另立模型评估，不混入 Phase 1。

### Phase 5：视频剪辑中心

- WebCodecs 负责视频解码到帧、处理后编码。
- WebGPU 负责逐帧滤镜和预览。
- FFmpeg.wasm 负责转码、抽帧、音频、容器封装。
- 复用 Image Lab 的 Worker 队列、性能日志、renderer adapter。

## 16. 成功标准

第一阶段完成时应满足：

- 用户可以进入图片处理中心。
- 用户可以打开证件照工具。
- 用户可以上传图片并看到缩略图。
- 用户可以一键切换白底、红底、蓝底。
- 用户可以导出一寸、二寸证件照。
- 图片不上传服务器，处理在浏览器本地完成。
- 模型加载、处理、导出都有明确状态。
- 模型失败时有可用降级路径。
- 代码结构允许迁移到 NAS 相册，不需要重写算法。
- 文档能清楚解释 WASM、WebGPU、WebGL、WebCodecs、FFmpeg 各自价值。

## 17. 第一阶段非目标

- 不实现视频剪辑。
- 不引入 FFmpeg.wasm。
- 不引入 WebCodecs。
- 不实现完整 WebGPU 滤镜管线。
- 不实现完整美颜编辑器。
- 不实现复杂去水印。
- 不做云端 AI 推理。
- 不长期保存用户原图到浏览器缓存。

## 18. 技术细节复审与优化点

复审后建议保留的优化：

- **从 Canvas-only 升级到 MediaPipe/WASM AI 证件照**：这是质量提升最大的点。
- **模型必须懒加载**：不能影响项目首屏。
- **模型必须进 Worker**：MediaPipe 文档也提示分割调用会阻塞 UI 线程，Worker 是必要工程约束。
- **WebGPU 先做 adapter 后做 shader**：这样不会为了技术标签牺牲进度，也不会让后续滤镜返工。
- **预览图和导出图分离**：预览追求流畅，导出追求质量。
- **原图、缩略图、预览图分离**：这是 NAS 相册扩展和批量处理的基础。
- **性能日志作为产品内能力**：既帮助调试，也证明 WASM/WebGPU 的真实收益。
- **保留 Canvas fallback**：普通电脑、手机、旧浏览器、模型加载失败时仍可用。
- **FFmpeg/WebCodecs 延后到视频中心**：图片阶段引入它们收益低、包体重、复杂度高。

暂不采纳的方案：

- **Next.js 重启项目**：当前是前端本地工具型应用，Vue 3 + Vite 足够，重启会消耗时间且不直接提升图像处理质量。
- **Rust 重启项目**：Rust/WASM 适合后续高性能图像内核，但不需要重启整个项目。更优做法是在现有 Vue 项目里增加独立 WASM 包。
- **第一阶段直接 ONNX + WebGPU EP**：技术含量高，但模型工程和兼容性成本过高，应该放到高级 matting 或美颜阶段。
- **第一阶段直接 FFmpeg.wasm**：证件照不需要视频转码，属于无效复杂度。

最终结论：

第一阶段采用 **Vue 3 + MediaPipe Tasks Vision + WASM Worker + Canvas/OffscreenCanvas 合成 + WebGPU adapter 预留**。这是质量、工程复杂度、晋升技术叙事和 NAS 迁移之间最平衡的方案。

## 19. 官方参考资料

- MediaPipe Image Segmenter Web：`https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter/web_js`
- MediaPipe Face Landmarker Web：`https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker/web_js`
- MDN WebGPU API：`https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API`
- MDN WebGL API：`https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API`
- MDN WebCodecs API：`https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API`
- ONNX Runtime WebGPU EP：`https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html`
- ffmpeg.wasm Usage：`https://ffmpegwasm.netlify.app/docs/getting-started/usage/`
