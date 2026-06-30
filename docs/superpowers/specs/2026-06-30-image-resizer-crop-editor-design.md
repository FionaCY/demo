# Image Resizer Crop Editor Design

## Context

The current image resizer supports crop mode by taking a centered rectangle with the requested width and height. This is predictable for simple cases, but it does not let users choose the subject, refine composition, or preview the result before export.

The improved crop mode will focus on single-image precision editing. Resize mode will continue to support batch processing.

## Product Behavior

- Crop mode edits only the first selected image.
- When multiple files are uploaded and crop mode is active, the UI clearly indicates that only the first image will be cropped.
- The main crop workspace shows the source image with an adjustable crop rectangle.
- Users can drag the rectangle, resize it with handles, and choose aspect ratio presets.
- A live preview shows the cropped result before the user applies the operation.
- Applying crop exports the selected source rectangle from the original image pixels.
- Resize mode keeps the existing batch behavior.

## Crop Controls

The crop editor provides these controls:

- Aspect ratio presets: free, original, 1:1, 4:3, 16:9, 9:16.
- Existing size presets continue to set target width and height.
- Width and height inputs stay visible and are synchronized with the selected crop box size.
- Utility actions: center, maximize, reset selection.
- Crop metadata: original image size, selected crop size, and selected crop origin.

When a fixed ratio is active, resizing the crop box preserves that ratio. In free mode, users can resize width and height independently.

## Interaction Model

The crop box is constrained to the visible image bounds.

Dragging moves the box without changing its size. Resizing from a corner changes width and height. Resizing from an edge changes one axis in free mode; for fixed ratios it adjusts the paired axis as needed to preserve the ratio.

The editor stores crop geometry in original image coordinates. The displayed rectangle is derived from the image display scale. This keeps export accurate when the viewport changes.

## Preview

The preview panel renders the current crop box into a canvas or object URL preview. It updates when the crop rectangle, ratio, target width, or target height changes.

The preview should remain responsive rather than perfectly high fidelity. Final export uses the original file and the exact original-pixel crop geometry.

## Processing Flow

Resize mode:

1. Use the current batch flow.
2. Process all selected files with `useImageResizer().processOneFile`.

Crop mode:

1. Load the first selected image.
2. Initialize a centered crop rectangle.
3. Let the user refine the rectangle in the editor.
4. Apply crop to the first file only by passing the current original-pixel rectangle to `cropImage`.
5. Render the result in the existing result list and allow download.

## Implementation Shape

Add a focused crop editor component under the image view area, for example `src/views/image/components/CropEditor.vue`, or keep it local if the implementation remains small. The component owns pointer interaction and emits crop geometry updates.

Update `useImageResizer` so crop processing can accept an explicit crop rectangle instead of always computing a centered crop. Keep existing resize behavior unchanged.

`ImageResizer.vue` coordinates mode switching, first-file crop behavior, preview display, and the existing apply/download flow.

## Validation

Manual validation should cover:

- Free crop drag and resize.
- Fixed ratios for 1:1, 4:3, 16:9, and 9:16.
- Crop box cannot leave the image.
- Width and height inputs synchronize with the visible crop box.
- Preview updates while editing.
- Crop mode exports only the first selected image.
- Resize mode still processes multiple files.

Automated tests should cover geometry helpers if they are extracted into pure functions.
