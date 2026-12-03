import test from "node:test";
import assert from "node:assert/strict";
import {
  CROP_MAX_ZOOM,
  cropFileName,
  cropMime,
  cropOutputSize,
  cropView,
  scalePan,
} from "../../src/lib/images/squareCrop.ts";

const base = { imageWidth: 2000, imageHeight: 1000, frameSize: 200, zoom: 1, panX: 0, panY: 0 };

test("zoom 1 covers the frame with the centred square", () => {
  const view = cropView(base);
  assert.deepEqual(view.crop, { x: 500, y: 0, size: 1000 });
  assert.equal(view.imageHeight, 200);
  assert.equal(view.imageWidth, 400);
});

test("pan stops at the image edge", () => {
  const left = cropView({ ...base, panX: 10_000 });
  assert.equal(left.panX, 100);
  assert.equal(left.crop.x, 0);
  const right = cropView({ ...base, panX: -10_000 });
  assert.equal(right.crop.x, 1000);
  // ما في مجال عمودي عند تكبير 1 لأن الطول مغطّي الإطار بالضبط
  assert.equal(cropView({ ...base, panY: 50 }).panY, 0);
});

test("zoom shrinks the crop and is clamped", () => {
  assert.equal(cropView({ ...base, zoom: 2 }).crop.size, 500);
  assert.equal(cropView({ ...base, zoom: 99 }).zoom, CROP_MAX_ZOOM);
  assert.equal(cropView({ ...base, zoom: 0.1 }).zoom, 1);
});

test("rejects unusable sizes", () => {
  assert.equal(cropView({ ...base, imageWidth: 0 }), null);
  assert.equal(cropView({ ...base, frameSize: Number.NaN }), null);
});

test("scalePan keeps the centre point", () => {
  assert.equal(scalePan(40, 1, 2), 80);
  assert.equal(scalePan(40, 0, 2), 0);
});

test("output size, mime and name", () => {
  assert.equal(cropOutputSize(5000), 1024);
  assert.equal(cropOutputSize(300.7), 300);
  assert.equal(cropOutputSize(0), 1);
  assert.equal(cropMime("image/png"), "image/png");
  assert.equal(cropMime("image/heic"), "image/jpeg");
  assert.equal(cropFileName("dress.photo.JPEG", "image/webp"), "dress.photo.webp");
  assert.equal(cropFileName(".png", "image/png"), "image.png");
});
