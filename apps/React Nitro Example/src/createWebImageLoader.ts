import { ImageFactory } from "../../../packages/react-nitro-renderer/src/specs/Image/ImageFactory.nitro";
import { ImageLoader } from "../../../packages/react-nitro-renderer/src/specs/Image/ImageLoader.nitro";

export function createWebImageLoader(url: string): ImageLoader {
  return new ImageLoader(async () => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load image: HTTP ${response.status}`);
    }
    const buffer = await response.arrayBuffer();
    return ImageFactory.loadFromEncodedImageDataAsync(buffer);
  }, true);
}
