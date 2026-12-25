# HD panels

`public/assets/panels/hd/*.webp` are cut from the original sheets (idle 1024x1536, picked 832x1248) and upscaled 4x with Real-ESRGAN anime 6B, blended 80/20 with a plain resize to keep paper grain, then resized to 3x the source crop. Faces and expressions were compared against the source one by one.

To swap in better originals: replace the files in `public/assets/panels/hd/` (same names) or point `src/regulars/data.ts` elsewhere. To regenerate: needs `torch`, `pillow`, and the `RealESRGAN_x4plus_anime_6B.pth` weights (github.com/xinntao/Real-ESRGAN releases v0.2.2.4); edit paths at the top of the scripts.
