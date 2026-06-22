interface SoftThresholdOptions {
  low: number
  high: number
}

export interface RefinePortraitMaskOptions {
  data: Float32Array
  width: number
  height: number
  lowThreshold?: number
  highThreshold?: number
  minForegroundArea?: number
  minHoleArea?: number
  featherRadius?: number
}

interface Component {
  indexes: number[]
  touchesEdge: boolean
}

export function softThresholdMask(
  data: Float32Array,
  options: SoftThresholdOptions,
): Float32Array {
  const output = new Float32Array(data.length)
  const range = Math.max(0.0001, options.high - options.low)

  for (let index = 0; index < data.length; index += 1) {
    const value = data[index] ?? 0
    if (value <= options.low) {
      output[index] = 0
    } else if (value >= options.high) {
      output[index] = 1
    } else {
      const alpha = (value - options.low) / range
      output[index] = alpha < 0.0001 ? 0 : alpha
    }
  }

  return output
}

function collectComponent(
  binary: Uint8Array,
  visited: Uint8Array,
  width: number,
  height: number,
  startIndex: number,
  targetValue: 0 | 1,
): Component {
  const stack = [startIndex]
  const indexes: number[] = []
  let touchesEdge = false
  visited[startIndex] = 1

  while (stack.length > 0) {
    const index = stack.pop()
    if (index === undefined) {
      continue
    }

    indexes.push(index)
    const x = index % width
    const y = Math.floor(index / width)
    touchesEdge ||= x === 0 || y === 0 || x === width - 1 || y === height - 1

    const neighbors = [
      x > 0 ? index - 1 : -1,
      x < width - 1 ? index + 1 : -1,
      y > 0 ? index - width : -1,
      y < height - 1 ? index + width : -1,
    ]

    for (const nextIndex of neighbors) {
      if (nextIndex < 0 || visited[nextIndex] === 1 || binary[nextIndex] !== targetValue) {
        continue
      }
      visited[nextIndex] = 1
      stack.push(nextIndex)
    }
  }

  return { indexes, touchesEdge }
}

function cleanupConnectedComponents(
  binary: Uint8Array,
  width: number,
  height: number,
  minForegroundArea: number,
  minHoleArea: number,
): Uint8Array {
  const output = new Uint8Array(binary)
  const foregroundVisited = new Uint8Array(binary.length)

  // Foreground components that are too small are usually model noise:
  // tiny hair-like islands in the background or single-pixel false positives.
  for (let index = 0; index < output.length; index += 1) {
    if (output[index] !== 1 || foregroundVisited[index] === 1) {
      continue
    }
    const component = collectComponent(output, foregroundVisited, width, height, index, 1)
    if (component.indexes.length < minForegroundArea) {
      for (const componentIndex of component.indexes) {
        output[componentIndex] = 0
      }
    }
  }

  const backgroundVisited = new Uint8Array(binary.length)

  // Background components fully enclosed by the portrait are small holes in
  // the alpha matte, not real background, so filling them gives cleaner output.
  for (let index = 0; index < output.length; index += 1) {
    if (output[index] !== 0 || backgroundVisited[index] === 1) {
      continue
    }
    const component = collectComponent(output, backgroundVisited, width, height, index, 0)
    if (!component.touchesEdge && component.indexes.length <= minHoleArea) {
      for (const componentIndex of component.indexes) {
        output[componentIndex] = 1
      }
    }
  }

  return output
}

function featherMask(data: Float32Array, width: number, height: number, radius: number): Float32Array {
  if (radius <= 0) {
    return data
  }

  const output = new Float32Array(data.length)
  const diameter = radius * 2 + 1
  const area = diameter * diameter

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0
      for (let oy = -radius; oy <= radius; oy += 1) {
        for (let ox = -radius; ox <= radius; ox += 1) {
          const sx = Math.min(width - 1, Math.max(0, x + ox))
          const sy = Math.min(height - 1, Math.max(0, y + oy))
          sum += data[sy * width + sx] ?? 0
        }
      }
      output[y * width + x] = sum / area
    }
  }

  return output
}

export function refinePortraitMask(options: RefinePortraitMaskOptions): Float32Array {
  const {
    data,
    width,
    height,
    lowThreshold = 0.3,
    highThreshold = 0.7,
    minForegroundArea = 24,
    minHoleArea = 24,
    featherRadius = 1,
  } = options

  if (data.length !== width * height) {
    throw new Error('Mask data length does not match width and height')
  }

  const soft = softThresholdMask(data, { low: lowThreshold, high: highThreshold })
  const binary = new Uint8Array(soft.length)
  for (let index = 0; index < soft.length; index += 1) {
    binary[index] = (soft[index] ?? 0) >= 0.5 ? 1 : 0
  }

  const cleaned = cleanupConnectedComponents(
    binary,
    width,
    height,
    minForegroundArea,
    minHoleArea,
  )
  const alpha = new Float32Array(cleaned.length)
  for (let index = 0; index < cleaned.length; index += 1) {
    alpha[index] = cleaned[index] ?? 0
  }

  return featherMask(alpha, width, height, featherRadius)
}
