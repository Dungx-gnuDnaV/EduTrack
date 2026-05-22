/**
 * Compresses an image data URL by resizing and reducing quality
 */
export async function compressImage(dataUrl: string, maxWidth = 1920, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      // Calculate new dimensions
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      
      // Export as jpeg with given quality
      const compressed = canvas.toDataURL('image/jpeg', quality);
      resolve(compressed);
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

/**
 * Checks if a string (usually base64) is within Firestore size limits (~1MB)
 */
export function isWithinFirestoreLimit(str: string): boolean {
  // Rough estimate of bytes from string length
  const sizeInBytes = str.length * 0.75; 
  return sizeInBytes < 1000000; // Leave some headroom for doc overhead
}
