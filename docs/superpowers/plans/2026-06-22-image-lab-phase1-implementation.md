# Image Lab Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first usable Image Lab with an AI-oriented ID photo workflow, clear WASM/WebGPU boundaries, tests, and technical documentation.

**Architecture:** Keep Vue pages thin and move image processing into typed utility modules. Phase 1 ships MediaPipe/WASM model loading adapters, Canvas/OffscreenCanvas-based ID photo composition, renderer fallback detection, and a documentation trail for technical choices. The first production path works without remote upload and degrades to Canvas-based background replacement when AI models are unavailable.

**Tech Stack:** Vue 3, TypeScript, Vite, Vitest, MediaPipe Tasks Vision, Canvas/OffscreenCanvas, Web Workers, WebGPU capability detection.

---

## File Structure

- Create `src/types/imageLab.ts` for shared Image Lab domain types.
- Create `src/utils/image-lab/idPhotoConfig.ts` for ID photo sizes, background colors, and category metadata.
- Create `src/utils/image-lab/thumbnail.ts` for thumbnail generation.
- Create `src/utils/image-lab/maskRefine.ts` for mask post-processing.
- Create `src/utils/image-lab/idPhotoProcessor.ts` for Canvas fallback composition and export naming.
- Create `src/utils/image-lab/ai/visionModelLoader.ts` for MediaPipe model manifest and lazy loader.
- Create `src/utils/image-lab/renderers/rendererFactory.ts` for WebGPU/WebGL/Canvas capability selection.
- Create `src/views/image-lab/ImageLabHome.vue` for the professional category entry.
- Create `src/views/image-lab/id-photo/IdPhotoTool.vue` for the Phase 1 ID photo UI.
- Modify `src/router/index.ts` to add `/image-lab` routes.
- Modify `src/views/home/HomePage.vue` and `src/language/zh-CN/home.json` to expose Image Lab.
- Modify `src/language/zh-CN/image.json` for Image Lab copy.
- Create `docs/tech-plain/F6.1-AI证件照.md` for implementation principles and best-practice notes.
- Create Vitest tests beside utility modules using `*.test.ts`.

## Task 1: Domain Config And Tests

- [ ] Write failing tests for ID photo specs, background colors, category metadata, and export names.
- [ ] Run `pnpm test:run src/utils/image-lab/idPhotoConfig.test.ts src/utils/image-lab/idPhotoProcessor.test.ts` and confirm failure due to missing modules.
- [ ] Implement `imageLab.ts`, `idPhotoConfig.ts`, and the export-name part of `idPhotoProcessor.ts`.
- [ ] Run the same tests and confirm pass.

## Task 2: Mask Refine

- [ ] Write failing tests for soft threshold, tiny island removal, tiny hole filling, and non-mutating behavior.
- [ ] Run `pnpm test:run src/utils/image-lab/maskRefine.test.ts` and confirm failure due to missing implementation.
- [ ] Implement `refinePortraitMask()` with clear comments around connected-component cleanup.
- [ ] Run the mask tests and confirm pass.

## Task 3: Thumbnail And Canvas ID Photo Fallback

- [ ] Write tests for sizing helpers and ID photo composition helpers that can run in Vitest without a real browser canvas.
- [ ] Implement `thumbnail.ts` and the pure helpers in `idPhotoProcessor.ts`.
- [ ] Keep DOM canvas operations behind small functions so they are easy to manually verify in browser.
- [ ] Run related utility tests and confirm pass.

## Task 4: MediaPipe Loader And Renderer Adapter

- [ ] Write tests for model manifest paths and renderer fallback selection.
- [ ] Implement `visionModelLoader.ts` with lazy imports of `@mediapipe/tasks-vision`.
- [ ] Implement `rendererFactory.ts` with WebGPU, WebGL, Canvas2D capability checks.
- [ ] Run tests and confirm pass.

## Task 5: Image Lab UI And Routes

- [ ] Add `/image-lab` and `/image-lab/id-photo` routes.
- [ ] Build `ImageLabHome.vue` with four categories and clear status badges.
- [ ] Build `IdPhotoTool.vue` with upload, thumbnail, preview, background color switch, spec switch, model status, processing timeline, and technical notes.
- [ ] Update Chinese i18n entries.
- [ ] Run `pnpm run build` and fix TypeScript/Vue errors.

## Task 6: Technical Documentation

- [ ] Write `docs/tech-plain/F6.1-AI证件照.md`.
- [ ] Document MediaPipe/WASM, mask refine, thumbnails, WebGPU adapter, NAS migration, batch queue, and why FFmpeg/WebCodecs are deferred.
- [ ] Include official reference links used by the design spec.

## Task 7: Verification

- [ ] Run `pnpm test:run`.
- [ ] Run `pnpm run build`.
- [ ] Start the Vite dev server if needed and visually check `/image-lab` and `/image-lab/id-photo`.
- [ ] Summarize what works, what is mocked/fallback, and what remains for model asset download or advanced AI quality work.

## Self-Review

- Spec coverage: This plan covers Image Lab entry, ID photo Phase 1, WASM-backed MediaPipe loader, mask refine, thumbnails, renderer adapter, NAS-oriented boundaries, documentation, and tests.
- Intentional deferrals: Full WebGPU shader filters, FFmpeg.wasm, WebCodecs, and advanced ONNX/WebGPU EP matting remain out of Phase 1 by design.
- Placeholder scan: The plan avoids TBD/TODO placeholders and names concrete files and commands.
