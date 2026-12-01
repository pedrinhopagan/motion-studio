import os
import subprocess
import sys
import numpy as np

if len(sys.argv) < 2:
    raise SystemExit("Uso: python tools/jumps.py <frames-dir> [fps=60]")

frames_dir = sys.argv[1]
fps = float(sys.argv[2]) if len(sys.argv) > 2 else 60.0
size = 240
pattern = os.path.join(frames_dir, "%04d.png")
raw = subprocess.run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        pattern,
        "-vf",
        f"scale={size}:{size}:flags=area,format=gray",
        "-f",
        "rawvideo",
        "-",
    ],
    capture_output=True,
    check=True,
).stdout
frames = np.frombuffer(raw, np.uint8).reshape(-1, size, size).astype(np.float32)
count = len(frames)
diffs = np.array([np.abs(frames[i] - frames[i - 1]).mean() for i in range(count)])
flagged = []
for i in range(count):
    neighbors = np.delete(diffs[[(i + k) % count for k in range(-4, 5)]], 4)
    reference = np.median(neighbors)
    if diffs[i] > 0.4 and diffs[i] > 3 * reference + 0.15:
        flagged.append((i, diffs[i], reference))
print(
    f"{count} quadros; diferença média {diffs.mean():.3f}, máxima {diffs.max():.3f} no quadro {diffs.argmax()}; costura {diffs[0]:.3f}"
)
for i, value, reference in flagged:
    print(f"salto no quadro {i} (t={i / fps:.3f} s): {value:.3f} contra vizinhança {reference:.3f}")
if not flagged:
    print("nenhum salto de um quadro")
