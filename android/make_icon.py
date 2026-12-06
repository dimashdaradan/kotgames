#!/usr/bin/env python3
"""Draws the SHERIFGUN1 launcher icon as a pure-Python PNG (no libraries)."""
import zlib, struct, os

S = 432  # icon size
px = bytearray(S * S * 4)

def setpx(x, y, r, g, b, a=255):
    if 0 <= x < S and 0 <= y < S:
        i = (y * S + x) * 4
        # simple alpha blend over existing
        if a == 255:
            px[i] = r; px[i+1] = g; px[i+2] = b; px[i+3] = 255
        else:
            sa = a / 255.0
            da = px[i+3] / 255.0
            oa = sa + da * (1 - sa)
            if oa > 0:
                px[i]   = int((r * sa + px[i]   * da * (1 - sa)) / oa)
                px[i+1] = int((g * sa + px[i+1] * da * (1 - sa)) / oa)
                px[i+2] = int((b * sa + px[i+2] * da * (1 - sa)) / oa)
            px[i+3] = int(oa * 255)

def rounded_rect(x0, y0, x1, y1, rad, col, alpha=255):
    for y in range(max(0,y0), min(S,y1)):
        for x in range(max(0,x0), min(S,x1)):
            cx = min(max(x, x0+rad), x1-rad)
            cy = min(max(y, y0+rad), y1-rad)
            if (x-cx)**2 + (y-cy)**2 <= rad*rad:
                setpx(x, y, col[0], col[1], col[2], alpha)

def circle(cx, cy, rad, col, alpha=255):
    for y in range(max(0,int(cy-rad)), min(S,int(cy+rad)+1)):
        for x in range(max(0,int(cx-rad)), min(S,int(cx+rad)+1)):
            if (x-cx)**2 + (y-cy)**2 <= rad*rad:
                setpx(x, y, col[0], col[1], col[2], alpha)

def thick_line(x0, y0, x1, y1, w, col, alpha=255):
    dx, dy = x1-x0, y1-y0
    L = max(1, (dx*dx+dy*dy)**0.5)
    steps = int(L*2)
    for i in range(steps+1):
        t = i/steps
        x = x0+dx*t; y = y0+dy*t
        circle(x, y, w/2, col, alpha)

def poly(points, col, alpha=255):
    ys = [p[1] for p in points]
    ymin, ymax = int(min(ys)), int(max(ys))
    n = len(points)
    for y in range(max(0,ymin), min(S,ymax+1)):
        xs = []
        for i in range(n):
            x1,y1 = points[i]; x2,y2 = points[(i+1)%n]
            if (y1 <= y < y2) or (y2 <= y < y1):
                xs.append(x1 + (y-y1)*(x2-x1)/(y2-y1))
        xs.sort()
        for i in range(0, len(xs)-1, 2):
            for x in range(max(0,int(xs[i])), min(S,int(xs[i+1])+1)):
                setpx(x, y, col[0], col[1], col[2], alpha)

# ---- background: dark navy rounded square ----
rounded_rect(0, 0, S, S, 92, (10, 15, 30))
# subtle red vignette corners
for y in range(S):
    for x in range(S):
        i = (y*S+x)*4
        if px[i+3] == 0: continue
        d = (((x-S/2)**2 + (y-S/2)**2) ** 0.5) / (S*0.71)
        if d > 0.45:
            k = (d-0.45)/0.55
            px[i]   = min(255, px[i]   + int(70*k))
            px[i+1] = min(255, px[i+1] + int(8*k))
            px[i+2] = min(255, px[i+2] + int(14*k))

# ---- knife crossed behind (silver blade + dark handle) ----
poly([(150,300),(196,340),(178,358),(132,318)], (188,196,206))
poly([(196,340),(214,318),(262,282),(244,264)], (222,229,238))
# highlight on blade
thick_line(160,312,200,344, 5, (245,250,255))
# handle
rounded_rect(118, 310, 168, 356, 8, (44, 48, 58))
thick_line(130,340,150,322, 6, (120, 80, 40))

# ---- gun: bright yellow pistol, diagonal ----
Y = (255, 205, 60)
YO = (255, 240, 150)
YD = (206, 158, 30)
# slide/barrel
poly([(140,196),(330,196),(330,238),(140,238)], Y)
poly([(140,196),(330,196),(330,208),(140,208)], YO)    # top highlight
# muzzle/front sight
rounded_rect(318, 176, 336, 200, 4, YD)
# grip (angled down-right)
poly([(184,238),(248,238),(290,330),(226,330)], Y)
poly([(184,238),(200,238),(242,330),(226,330)], YD)     # grip shading
# trigger guard
thick_line(214,238,208,290,7,YD)
# barrel notch lines
for lx in range(150, 190, 12):
    thick_line(lx, 212, lx+4, 234, 3, YD)
# shine streak
thick_line(150,201,300,201,3,(255,252,215))

# ---- small red serif-free accent bar for readability ----
rounded_rect(140, 352, 300, 366, 7, (226, 55, 75))

# ---- border ring ----
for y in range(S):
    for x in range(S):
        cx = min(max(x, 92), S-92); cy = min(max(y, 92), S-92)
        d = ((x-cx)**2 + (y-cy)**2) ** 0.5
        if 92 - 7 < d <= 92:
            setpx(x, y, 120, 132, 158, 110)

# ---- encode PNG ----
raw = bytearray()
for y in range(S):
    raw.append(0)
    raw += px[y*S*4:(y+1)*S*4]

def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag+data) & 0xffffffff)

png = b"\x89PNG\r\n\x1a\n"
png += chunk(b"IHDR", struct.pack(">IIBBBBB", S, S, 8, 6, 0, 0, 0))
png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
png += chunk(b"IEND", b"")

out = os.path.join(os.path.dirname(__file__) or ".", "app/src/main/res/drawable/icon.png")
os.makedirs(os.path.dirname(out), exist_ok=True)
with open(out, "wb") as f:
    f.write(png)
print("wrote", out, len(png), "bytes")
