import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat as B, DecodeHintType as H } from '@zxing/library';
const reader = () => new BrowserMultiFormatReader(new Map([[H.POSSIBLE_FORMATS, [B.EAN_13, B.EAN_8, B.UPC_A, B.UPC_E]], [H.TRY_HARDER, true]]));
/** Live camera. Calls onCode for each read; resolves to a stop function. */
export async function live(video, onCode) {
  const c = await reader().decodeFromConstraints({ video: { facingMode: 'environment', width: { ideal: 1280 } } }, video, r => r && onCode(r.getText()));
  return () => c.stop();
}
/** One photo, for phones or connections where the live camera isn't available. */
export async function still(file) {
  const url = URL.createObjectURL(file);
  try { return (await reader().decodeFromImageUrl(url)).getText(); } finally { URL.revokeObjectURL(url); }
}
