# WASM NAS 工具集模块化架构重构设计

日期：2026-06-22

## 1. 背景

当前项目已经实现了图片、PDF、Image Lab、监控 Demo 等能力，但信息架构和代码边界开始发散：

- 首页以工具卡片堆叠为主，缺少稳定的产品模块层级。
- 图片基础工具和 Image Lab 分成两个一级入口，用户理解成本高。
- PDF 工具应属于更大的“文件处理”模块，但现在作为独立一级模块存在。
- 监控中心 Demo 与当前产品方向不一致，会干扰主线。
- 工具页面 UI 风格不统一，仍有较强 demo 感。
- 既有功能缺少系统测试，后续迭代风险会越来越高。

这次重构不追求一次性重写所有算法，也不完整实现视频处理。目标是先建立长期稳定的工程基线，让后续图片、文件、视频能力可以按模块逐个调研、实现、测试和总结。

## 2. 目标

本次重构落地以下目标：

- 产品上收敛为三大模块：图片处理、文件处理、视频处理。
- 工程上建立 `app / modules / shared` 分层。
- 每个业务模块拥有独立 manifest、routes、features、services、tests 边界。
- 首页、模块页、侧边导航从模块 manifest 渲染，减少重复配置。
- 引入 Arco Design Vue，统一应用壳、导航、卡片、上传、状态、提示与表单控件。
- 移除监控中心 Demo 的产品入口。
- 用轻量功能文档替代沉重文档体系，让文档贴近代码和实现。
- 建立最小测试基线，优先覆盖 manifest、路由、共享逻辑和迁移后的关键功能入口。

## 3. 非目标

本次不做以下事项：

- 不引入 Monorepo。
- 不完整实现视频转码、压缩、裁剪和缩略图提取。
- 不一次性重写所有图片和 PDF 算法。
- 不保留监控 Demo 作为产品入口。
- 不建立每个功能 research/design/implementation/summary 四件套文档。
- 不把 `dist`、`node_modules`、`.pnpm-store` 等产物纳入代码治理。

## 4. 架构方案

采用单仓库内模块化架构，而不是 Monorepo。

推荐目录：

```txt
src/
  app/
    layout/
    providers/
    router/
  modules/
    image/
      manifest.ts
      routes.ts
      features/
      components/
      services/
      workers/
      composables/
      types/
      __tests__/
    file/
      manifest.ts
      routes.ts
      features/
      components/
      services/
      workers/
      composables/
      types/
      __tests__/
    video/
      manifest.ts
      routes.ts
      features/
      components/
      services/
      workers/
      composables/
      types/
      __tests__/
  shared/
    components/
    composables/
    constants/
    services/
    types/
    utils/
    workers/
  language/
  styles/
```

职责边界：

- `app`：应用壳、全局布局、router 聚合、Arco provider、全局导航。
- `modules/image`：图片格式转换、压缩、缩放裁剪、EXIF、水印、AI 证件照、后续滤镜/美颜/图片增强。
- `modules/file`：文件处理中心。第一阶段承接现有 PDF 工具，后续扩展压缩包、Office、文本转换等。
- `modules/video`：视频处理中心。第一阶段建立模块入口、规划页、技术路线和后续功能清单。
- `shared`：跨模块复用能力，包括上传、下载、错误体系、批处理任务、进度、WASM 特性检测、文件格式工具。

## 5. 模块 Manifest

每个模块必须提供 `manifest.ts`，作为 UI、路由、文档入口和测试的单一事实来源。

建议字段：

```ts
interface ToolkitModuleManifest {
  id: 'image' | 'file' | 'video'
  title: string
  description: string
  routeName: string
  routePath: string
  status: 'ready' | 'experimental' | 'planned'
  features: ToolkitFeatureManifest[]
}

interface ToolkitFeatureManifest {
  id: string
  title: string
  description: string
  routeName: string
  routePath: string
  status: 'ready' | 'experimental' | 'planned'
  tags: string[]
  docPath?: string
}
```

规则：

- 首页只读取模块 manifest，不手写工具卡片。
- 模块首页只读取当前模块 features，不维护第二份工具清单。
- 路由注册和 manifest 必须可测试，避免出现有页面无入口、有入口无路由的情况。
- `status` 统一用于页面标签、禁用状态和后续路线图。

## 6. 产品信息架构

最终一级导航：

```txt
/
  image/
    converter
    compressor
    resizer
    exif
    watermark
    id-photo
  file/
    pdf-merge
    pdf-split
    pdf-compress
    pdf-pages
    pdf-extract-text
    pdf-ocr
    pdf-to-image
    pdf-encrypt
  video/
    overview
```

迁移策略：

- 图片基础工具和 Image Lab 合并到 `/image`。
- PDF 工具迁移到 `/file`，页面命名可继续保留 PDF 语义。
- `/video` 第一阶段只提供模块首页和规划说明，不提供假功能。
- `/surveillance` 从产品入口和主路由移除。
- 监控相关源码是否物理删除在实现计划中单独确认；如果没有引用，再移除相关源码与依赖。

## 7. UI 基线

引入 `@arco-design/web-vue` 作为统一组件系统。

主布局：

```txt
AppShell
  ALayout
    ASider: 模块导航
    ALayout
      AHeader: 当前模块、隐私提示、兼容性状态
      AContent: 首页 / 模块首页 / 工具工作区
```

组件使用约束：

- `Layout`、`Menu`、`Breadcrumb`：应用壳和导航。
- `Card`、`Grid`、`Space`、`Typography`：首页、模块首页和工具矩阵。
- `Tabs`：工具页内部的处理、结果、说明分区。
- `Upload`：统一上传入口，底层可复用 shared 文件解析逻辑。
- `Progress`、`Steps`、`Result`、`Alert`：任务进度、错误和结果。
- `Tag`、`Badge`：状态与技术标签。
- `Modal`、`Drawer`：确认外链、删除、清空、参数设置等操作。
- `Table`、`List`：批量文件队列和结果列表。

视觉基调：

- 工作台式页面，不做营销首页。
- 强调清晰分区、稳定控件和可扫描的信息密度。
- 不再使用 emoji 作为工具图标，改用 Arco Icon 或统一图标组件。
- 卡片圆角控制在 8px 以内。
- 技术说明以标签和文档入口呈现，避免首页长篇说明。

## 8. 轻量功能文档

文档以辅助实现为目标，贴近功能目录，不做沉重四件套。

推荐结构：

```txt
src/modules/image/features/id-photo/
  IdPhotoTool.vue
  processor.ts
  types.ts
  id-photo.md

src/modules/file/features/pdf-merge/
  PdfMerge.vue
  pdf-merge.md

src/modules/video/features/converter/
  VideoConverter.vue
  video-converter.md
```

功能文档模板：

```md
# 功能名

## 目标
这个功能解决什么问题。

## 业内方案
方案 A / B / C 的简短对比。

## 本项目方案
最终选型、原因、fallback。

## 实现要点
核心流程、依赖库、性能和兼容性注意点。

## 测试要点
必须覆盖哪些场景。
```

全局文档只保留少量地基类文档：

```txt
docs/
  architecture.md
  roadmap.md
  legacy/
```

历史文档处理：

- `docs/requirements.md` 保留为 legacy baseline。
- `docs/tech-plain/*` 暂不强制一次性迁移，可逐功能吸收进功能旁路 md。
- 监控相关文档迁入 legacy 或标注为已退出当前产品路线。

## 9. 技术调研基线

每个功能实现前都要有轻量调研，但调研只保留影响实现决策的信息。

### 图片模块

图片处理继续以浏览器本地处理为核心：

- 常规缩放、裁剪、水印、格式导出：Canvas / OffscreenCanvas / Worker。
- HEIC 等特殊格式：WASM 解码库。
- AI 证件照：MediaPipe Tasks Vision 的人像分割和人脸关键点，Canvas 合成，Worker 隔离。
- WebGPU：保留 adapter 设计，优先用于后续滤镜、美颜、大图实时预览，不在第一阶段硬上。

参考：

- MDN OffscreenCanvas 文档：https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas
- MediaPipe Image Segmenter Web 文档：https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter/web_js

### 文件模块

文件处理第一阶段以 PDF 为核心：

- PDF 结构修改、合并、拆分、页面复制：`pdf-lib`。
- PDF 渲染、缩略图、文字提取、页面预览：PDF.js。
- OCR：PDF.js 渲染页面后交给 OCR 引擎识别，再按功能需要导出文本或可搜索 PDF。
- 大文件处理：优先使用分块读取、进度反馈和 Worker，避免阻塞主线程。

参考：

- PDF.js Getting Started：https://mozilla.github.io/pdf.js/getting_started/
- pdf-lib 官方文档：https://pdf-lib.js.org/

### 视频模块

视频模块第一阶段只建入口和方案，不实现完整处理。

推荐长期方案：

- WebCodecs 主路径：浏览器原生编解码，适合逐帧处理和硬件加速。
- Demux/Mux 独立处理：WebCodecs 不负责容器读写，需要搭配容器解析和封装库。
- ffmpeg.wasm 兜底：用于 WebCodecs 不支持的格式、复杂转码或滤镜，但要控制包体和内存成本。
- OPFS / Streams：作为后续大文件输出和中间结果管理方向。

参考：

- MDN WebCodecs API 文档：https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API

## 10. 测试策略

建立三层测试基线：

```txt
1. 纯逻辑单元测试
   processor / parser / formatter / config / error handling

2. 组件交互测试
   上传文件、参数变化、状态切换、错误展示、结果列表

3. 构建与冒烟验证
   pnpm run build
   关键路由可访问
   模块首页不报错
```

第一阶段必须补：

- manifest 测试：模块和功能字段完整，路由名唯一，状态合法。
- router 测试：`/image`、`/file`、`/video` 和迁移后的工具页可注册。
- shared 基础测试：文件大小格式化、错误映射、批处理状态等低成本高收益逻辑。
- 迁移已有 Image Lab 测试到新目录。

质量门禁：

- 每次模块迁移后运行 `pnpm run build`。
- 有测试覆盖的迁移运行 `pnpm run test:run`。
- 引入 Arco 后检查 TypeScript 类型和样式冲突。
- 删除监控入口后检查 `konva`、`vue-konva` 是否仍被引用；无引用再删除依赖。

## 11. 实施顺序

推荐按以下顺序执行：

1. 建立 `src/app`、`src/modules`、`src/shared` 结构。
2. 定义模块 manifest 类型和三大模块 manifest。
3. 重构 router 为模块 routes 聚合。
4. 引入 Arco Design Vue，建立 AppShell。
5. 重做首页为三大模块总览。
6. 建立图片、文件、视频模块首页。
7. 移除监控 Demo 产品入口。
8. 迁移图片工具和 Image Lab 到 `modules/image`。
9. 迁移 PDF 工具到 `modules/file`。
10. 建立视频模块规划页和轻量文档。
11. 补 manifest、router、shared 基础测试。
12. 运行 build/test，整理遗留清单。

原则：一次只迁移一个模块。每个模块迁移完成后单独构建、测试、总结，再进入下一个模块。

## 12. 验收标准

本次重构完成后应满足：

- 首页只展示图片处理、文件处理、视频处理三大模块。
- 旧监控入口不可见，主路由不再注册为产品入口。
- 图片模块下可找到现有图片基础工具和 AI 证件照。
- 文件模块下可找到现有 PDF 工具。
- 视频模块有清晰的规划入口、技术路线和后续功能清单。
- 代码目录能清楚表达模块边界。
- manifest 是首页、模块页和路由测试的单一事实来源。
- `pnpm run build` 通过。
- 新增或迁移的基础测试通过。
- 新文档能说明项目为什么这样分层，以及后续如何继续加功能。

## 13. 后续 Monorepo 判断

当前不做 Monorepo，但保留可迁移边界。

未来满足以下条件时再考虑：

- 图片、文件、视频核心能力需要被 Web、NAS 插件、Electron 等多个应用复用。
- 某些处理核心需要单独发布成 npm 包。
- WASM worker、模型加载、文件处理管线稳定到需要独立版本管理。
- 团队多人并行开发，模块发布节奏明显不同。

未来迁移路径：

```txt
src/modules/image/services -> packages/image-core
src/modules/file/services -> packages/file-core
src/shared/components -> packages/ui
src/app -> apps/web
```

因此当前策略是：单仓库内模块化，使用接近 Monorepo 的边界意识，但不引入 Monorepo 的治理成本。
