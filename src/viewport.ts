// Spelets yta i pixlar. På en telefon som hålls på högkant vrids hela sidan ett kvarts varv
// (se touch.ts), och då byter bredd och höjd plats.
export function viewSize(): [width: number, height: number] {
  return document.body.classList.contains('turned') ? [innerHeight, innerWidth] : [innerWidth, innerHeight]
}
