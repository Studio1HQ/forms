const SIZES = [1600, 1200, 800];
const MAX_BYTES = 400_000;

/** Shrinks a picture here, so big photos upload fast. The whole picture is kept. */
async function toJpeg(file: File): Promise<{ blob: Blob; percent: number } | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  for (const size of SIZES) {
    const scale = Math.min(1, size / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    for (const quality of [0.88, 0.7, 0.5]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= MAX_BYTES) return { blob, percent: Math.round((image.height / image.width) * 10000) / 100 };
    }
  }
  return null;
}

/** Uploads a picture for a form. Returns its id and its height as a percentage of its width, or what went wrong. */
export async function uploadPicture(formId: string, file: File): Promise<{ id: string; percent: number; error?: undefined } | { error: string }> {
  const picture = await toJpeg(file);
  if (!picture) return { error: "This file can't be used. Choose a JPG, PNG or WebP picture." };
  const res = await fetch(`/api/forms/${formId}/banner`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: picture.blob }).catch(() => null);
  const data = await res?.json().catch(() => null);
  return res?.ok ? { id: data.id, percent: picture.percent } : { error: data?.error ?? "The picture didn't upload. Check your connection and try again." };
}
