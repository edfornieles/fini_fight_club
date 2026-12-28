/** Makes someone's picture small enough to send. Drawing it again also leaves behind where and when a photo was taken. */
const LONGEST = 1000, MOST = 3 * 1024 * 1024;

export async function gamePicture(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(1, LONGEST / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * s));
    c.height = Math.max(1, Math.round(img.naturalHeight * s));
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, c.width, c.height);
    const save = (type: string) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("empty"))), type, 0.86));
    // Only a cut-out needs the bigger kind of file.
    const px = g.getImageData(0, 0, c.width, c.height).data;
    let clear = false;
    for (let i = 3; i < px.length && !clear; i += 4) clear = px[i] < 250;
    const out = await save(clear ? "image/png" : "image/jpeg");
    if (out.size > MOST) throw new Error("too big");
    return out;
  } finally { URL.revokeObjectURL(url); }
}
