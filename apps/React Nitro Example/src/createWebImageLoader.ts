import { ImageLoader } from "react-nitro-renderer/hybrids";

export function createWebImageLoader(url: string): ImageLoader {
  return ImageLoader.fromEncodedData(async () => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load image: HTTP ${response.status}`);
    }
    return response.arrayBuffer();
  });
}
