// The fixed seven-file package must also fit the original installer's
// 500,000 byte per-file ceiling. Keep these WebPs outside the client script
// and the startup payload. Keys are the same hashes used by the stylesheet.
function scenery() {
  return {
  "{{art:url:jade-lobby}}": "{{art:base64:jade-lobby}}",
  "{{art:url:moon-lobby}}": "{{art:base64:moon-lobby}}",
  "{{art:url:animals}}": "{{art:base64:animals}}",
  ...matArtwork,
  ...media.scenery
};
}
