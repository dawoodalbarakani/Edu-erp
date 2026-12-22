import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeTabSlideOffset, resolveTabTransitionByValues } from './tab-motion';

describe('tab-motion pure directional helpers', () => {
  it('slides right-to-center when moving forward in LTR', () => {
    const res = computeTabSlideOffset({
      previousIndex: 0,
      nextIndex: 2,
      isRtl: false,
      distancePx: 16,
    });
    assert.deepEqual(res, { initialX: 16, initialY: 0, direction: 'forward' });
  });

  it('slides left-to-center when moving backward in LTR', () => {
    const res = computeTabSlideOffset({
      previousIndex: 3,
      nextIndex: 1,
      isRtl: false,
      distancePx: 16,
    });
    assert.deepEqual(res, { initialX: -16, initialY: 0, direction: 'backward' });
  });

  it('mirrors horizontal slide vector cleanly in RTL', () => {
    const forwardRtl = computeTabSlideOffset({
      previousIndex: 0,
      nextIndex: 1,
      isRtl: true,
      distancePx: 16,
    });
    assert.deepEqual(forwardRtl, { initialX: -16, initialY: 0, direction: 'forward' });

    const backwardRtl = computeTabSlideOffset({
      previousIndex: 2,
      nextIndex: 0,
      isRtl: true,
      distancePx: 16,
    });
    assert.deepEqual(backwardRtl, { initialX: 16, initialY: 0, direction: 'backward' });
  });

  it('falls back to subtle vertical float when indices match or are unknown', () => {
    assert.deepEqual(
      computeTabSlideOffset({ previousIndex: -1, nextIndex: 1, fallbackY: 6 }),
      { initialX: 0, initialY: 6, direction: 'neutral' }
    );
    assert.deepEqual(
      computeTabSlideOffset({ previousIndex: 1, nextIndex: 1, fallbackY: 6 }),
      { initialX: 0, initialY: 6, direction: 'neutral' }
    );
  });

  it('resolves slide direction from ordered tab value arrays', () => {
    const tabs = ['appearance', 'dynamic-ui', 'rbac', 'audit', 'deployment'];
    assert.deepEqual(
      resolveTabTransitionByValues(tabs, 'appearance', 'rbac', false, 14),
      { initialX: 14, initialY: 0, direction: 'forward' }
    );
    assert.deepEqual(
      resolveTabTransitionByValues(tabs, 'audit', 'dynamic-ui', true, 14),
      { initialX: 14, initialY: 0, direction: 'backward' }
    );
    assert.deepEqual(
      resolveTabTransitionByValues(tabs, undefined, 'appearance', false, 14),
      { initialX: 0, initialY: 6, direction: 'neutral' }
    );
  });
});
