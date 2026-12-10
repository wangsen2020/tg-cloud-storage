import { expect, it, vi } from 'vitest';
import { isBlankVideoFrame, videoFrame } from '../src/storage/frame';

it('skips a black opening frame, preserves a dark scene with detail and cleans up the player', async () => {
  expect(isBlankVideoFrame(new Uint8ClampedArray(400))).toBe(true);
  const dark = new Uint8ClampedArray(400);
  dark.set([80, 80, 80, 255], 20);
  expect(isBlankVideoFrame(dark)).toBe(false);
  const video = new EventTarget() as HTMLVideoElement;
  let time = 0;
  const positions: number[] = [];
  Object.defineProperties(video, {
    duration: { value: 210 }, videoWidth: { value: 1920 }, videoHeight: { value: 1080 },
    src: { set() { queueMicrotask(() => video.dispatchEvent(new Event('loadeddata'))); } },
    currentTime: { get: () => time, set(value: number) {
      time = value; positions.push(value);
      queueMicrotask(() => video.dispatchEvent(new Event('seeked')));
    } }
  });
  video.removeAttribute = vi.fn(); video.load = vi.fn();
  const jpeg = new Blob(['cover'], {type:'image/jpeg'});
  const context = { drawImage: vi.fn(), getImageData: () => ({data: time < 5 ? new Uint8ClampedArray(400) : dark}) };
  const canvas = { getContext: () => context, toBlob: (callback: BlobCallback) => callback(jpeg) };
  const create = vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => tag === 'video' ? video : canvas) as typeof document.createElement);
  const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  try {
    expect(await videoFrame(new Blob(['video']))).toBe(jpeg);
    expect(positions).toEqual([1, 5]);
    expect(video.load).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledWith('blob:test');
  } finally { create.mockRestore(); createUrl.mockRestore(); revoke.mockRestore(); }
});
