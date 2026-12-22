export interface TabSlideOffsetInput {
  previousIndex: number;
  nextIndex: number;
  isRtl?: boolean;
  distancePx?: number;
  fallbackY?: number;
}

export interface TabSlideOffset {
  initialX: number;
  initialY: number;
  direction: 'forward' | 'backward' | 'neutral';
}

/**
 * Computes pure horizontal slide and subtle vertical offset when switching
 * between two workspace tabs, respecting RTL/LTR reading direction.
 */
export function computeTabSlideOffset({
  previousIndex,
  nextIndex,
  isRtl = false,
  distancePx = 16,
  fallbackY = 6,
}: TabSlideOffsetInput): TabSlideOffset {
  if (
    previousIndex < 0 ||
    nextIndex < 0 ||
    previousIndex === nextIndex
  ) {
    return {
      initialX: 0,
      initialY: fallbackY,
      direction: 'neutral',
    };
  }

  const isForward = nextIndex > previousIndex;
  const flowSign = isForward ? 1 : -1;
  const dirSign = isRtl ? -1 : 1;

  return {
    initialX: flowSign * dirSign * distancePx,
    initialY: 0,
    direction: isForward ? 'forward' : 'backward',
  };
}

/**
 * Resolves a directional offset when given explicit tab order and previous/next values.
 */
export function resolveTabTransitionByValues(
  orderedValues: readonly string[],
  previousValue: string | undefined,
  nextValue: string | undefined,
  isRtl = false,
  distancePx = 16
): TabSlideOffset {
  if (!previousValue || !nextValue) {
    return computeTabSlideOffset({ previousIndex: -1, nextIndex: -1, isRtl, distancePx });
  }
  const previousIndex = orderedValues.indexOf(previousValue);
  const nextIndex = orderedValues.indexOf(nextValue);
  return computeTabSlideOffset({ previousIndex, nextIndex, isRtl, distancePx });
}
