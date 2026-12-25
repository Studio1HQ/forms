const WIDTH = 1600;
const MAX_BYTES = 400_000;

/** Shrinks a picture here, so big photos upload fast. "shape" is width by height; without it nothing is cropped. */
async function toJpeg(file: File, shape?: number): Promise<Blob | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  const fit = shape ? 1 : Math.min(1, WIDTH / Math.max(image.width, image.height));
  const width = shape ? Math.min(WIDTH, image.width) : Math.max(1, Math.round(image.width * fit));
  const height = Math.max(1, Math.round(shape ? width / shape : image.height * fit));
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d")!;
  const scale = Math.max(width / image.width, height / image.height);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, (width - image.width * scale) / 2, (height - image.height * scale) / 2, image.width * scale, image.height * scale);
  for (const quality of [0.88, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  return null;
}

/** Uploads a picture for a form. Returns its id, or what went wrong. */
export async function uploadPicture(formId: string, file: File, shape?: number): Promise<{ id: string; error?: undefined } | { error: string }> {
  const blob = await toJpeg(file, shape);
  if (!blob) return { error: "This file can't be used. Choose a JPG, PNG or WebP picture." };
  const res = await fetch(`/api/forms/${formId}/banner`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: blob }).catch(() => null);
  const data = await res?.json().catch(() => null);
  return res?.ok ? { id: data.id } : { error: data?.error ?? "The picture didn't upload. Check your connection and try again." };
}
