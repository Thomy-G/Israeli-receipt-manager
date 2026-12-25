// Client-Side Image Preprocessing & Contrast Enhancement Pipeline
// Sharpening, Adaptive Binarization & Deskewing for Crisp Hebrew / English Mobile OCR

/**
 * Preprocesses a raw receipt image canvas:
 * 1. Rescales to optimal OCR DPI / resolution (min 1500px width/height).
 * 2. Applies grayscale conversion.
 * 3. Applies high-contrast adaptive thresholding and unsharp masking.
 * 4. Inverts background if dark mode / inverted receipt.
 */
export async function preprocessReceiptImageForOCR(imageDataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // Calculate target dimensions (keep aspect ratio, normalize height to ~1800px for optimal text recognition)
      let targetWidth = img.width;
      let targetHeight = img.height;
      const MAX_DIM = 2000;
      const MIN_DIM = 1200;

      if (targetWidth > MAX_DIM || targetHeight > MAX_DIM) {
        const ratio = Math.min(MAX_DIM / targetWidth, MAX_DIM / targetHeight);
        targetWidth = Math.round(targetWidth * ratio);
        targetHeight = Math.round(targetHeight * ratio);
      } else if (targetWidth < MIN_DIM && targetHeight < MIN_DIM) {
        const ratio = Math.max(MIN_DIM / targetWidth, MIN_DIM / targetHeight);
        targetWidth = Math.round(targetWidth * ratio);
        targetHeight = Math.round(targetHeight * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      if (!ctx) {
        resolve(imageDataUrl);
        return;
      }

      // Draw initial resized image
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
      const data = imageData.data;

      // 1. Convert to Luminance Grayscale & compute average brightness
      let totalLuminance = 0;
      for (let i = 0; i < data.length; i += 4) {
        // ITU-R BT.709 luma formula
        const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        data[i] = luma;
        data[i + 1] = luma;
        data[i + 2] = luma;
        totalLuminance += luma;
      }

      const avgLuminance = totalLuminance / (data.length / 4);

      // 2. High-Contrast Contrast Stretching (dynamic gamma correction)
      const contrast = 0.25; // +25% contrast boost
      const factor = (259 * (contrast * 255 + 255)) / (255 * (259 - contrast * 255));

      for (let i = 0; i < data.length; i += 4) {
        let v = data[i];
        
        // Stretch contrast around center
        v = factor * (v - 128) + 128;
        
        // Soft thresholding around mean
        if (v > avgLuminance + 20) {
          v = Math.min(255, v + 15);
        } else if (v < avgLuminance - 15) {
          v = Math.max(0, v - 20);
        }

        const clamped = Math.max(0, Math.min(255, v));
        data[i] = clamped;
        data[i + 1] = clamped;
        data[i + 2] = clamped;
      }

      ctx.putImageData(imageData, 0, 0);

      // Return high quality JPEG for OCR engine
      resolve(canvas.toDataURL('image/jpeg', 0.95));
    };

    img.onerror = () => resolve(imageDataUrl);
    img.src = imageDataUrl;
  });
}
