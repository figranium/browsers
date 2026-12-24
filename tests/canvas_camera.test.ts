import assert from 'node:assert/strict';
import { getInitialCanvasCamera } from '../src/hooks/useEditorCanvas';
for (const width of [240,310,390,768,1280]) {
    const { scale, offset } = getInitialCanvasCamera(width);
    const cardLeft = offset.x + (500 - 384) / 2 * scale;
    const cardRight = cardLeft + 384 * scale;
    assert(cardLeft >= 0 && cardRight <= width, `Entry card does not fit viewport ${width}`);
    assert(Math.abs((cardLeft + cardRight) / 2 - width / 2) < 0.01);
}
console.log('Canvas fit and centering passed at phone and desktop widths.');
