# -*- coding: utf-8 -*-
"""Build a ~30s vertical corporate intro from catalog photos + logo."""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
IMG = ROOT / "public" / "images"
OUT_DIR = ROOT / "public" / "videos"
OUT_FILE = OUT_DIR / "zhanji-intro-30s-vertical.mp4"

W, H = 1080, 1920
FPS = 25
FONT_NAME = "Microsoft YaHei"

# Corporate narrative beats (not ad slogans)
# kind: logo | photo
# photo: (kind, image, duration, title, line2, line3, zoom)
SCENES = [
    (
        "logo",
        "logo-mark.webp",
        5.2,
        "展吉包装",
        "上海展吉包装制品有限公司",
        "成立于 2012 年",
        "in",
    ),
    (
        "photo",
        "hero-banner.webp",
        5.6,
        "企业定位",
        "专注精品灰板裱糊包装盒",
        "设计 · 打样 · 量产一站服务",
        "out",
    ),
    (
        "photo",
        "catalog/Luxury_black_gold_drawer_box_007.webp",
        5.2,
        "工艺能力",
        "裱糊成型 · 烫金烫银 · 局部UV",
        "击凸压纹 · 特种纸与内衬定制",
        "in",
    ),
    (
        "photo",
        "catalog/Cosmetics_clover_rigid_box_002.webp",
        5.0,
        "服务领域",
        "化妆品 · 保健品 · 酒类礼盒",
        "食品礼赠 · 文创纪念品",
        "out",
    ),
    (
        "photo",
        "catalog/Spirits_double_bottle_box_001.webp",
        5.0,
        "交付保障",
        "三重品控贯穿打样与大货",
        "年产能力支撑稳定交付",
        "in",
    ),
    (
        "photo",
        "catalog/Tea_woodgrain_tin_box_004.webp",
        6.0,
        "欢迎洽谈合作",
        "电话 135-6463-0885",
        "微信 nixiaolan018614",
        "out",
    ),
]


def run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True)


def probe_duration(path: Path) -> float:
    p = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    return float(p.stdout.strip())


def ass_time(seconds: float) -> str:
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = seconds % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def write_ass(path: Path, scenes: list[tuple[float, str, str, str]]) -> None:
    """scenes: (start, title, line2, line3)."""
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Title,{FONT_NAME},58,&H00E8F0F5,&H000000FF,&H90000000,&H96000000,0,0,0,0,100,100,2,0,1,0,0,2,50,50,320,1
Style: Line2,{FONT_NAME},34,&H00D0DCE6,&H000000FF,&H90000000,&H96000000,0,0,0,0,100,100,1,0,1,0,0,2,50,50,240,1
Style: Line3,{FONT_NAME},30,&H00B8C6D0,&H000000FF,&H90000000,&H96000000,0,0,0,0,100,100,1,0,1,0,0,2,50,50,175,1
Style: LogoTitle,{FONT_NAME},72,&H00E8F0F5,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,3,0,1,0,0,2,50,50,720,1
Style: LogoSub,{FONT_NAME},32,&H00C9A96E,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,1,0,1,0,0,2,50,50,620,1
Style: LogoMini,{FONT_NAME},28,&H00A8B4C0,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,1,0,1,0,0,2,50,50,540,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]
    for i, (start, title, line2, line3) in enumerate(scenes):
        end = scenes[i + 1][0] if i + 1 < len(scenes) else start + 12
        end_show = max(start + 1.0, end - 0.35)
        is_logo = i == 0
        if is_logo:
            lines.append(
                f"Dialogue: 0,{ass_time(start + 0.35)},{ass_time(end_show)},LogoTitle,,0,0,0,,{title}\n"
            )
            lines.append(
                f"Dialogue: 0,{ass_time(start + 0.55)},{ass_time(end_show)},LogoSub,,0,0,0,,{line2}\n"
            )
            lines.append(
                f"Dialogue: 0,{ass_time(start + 0.75)},{ass_time(end_show)},LogoMini,,0,0,0,,{line3}\n"
            )
        else:
            lines.append(
                f"Dialogue: 0,{ass_time(start)},{ass_time(end_show)},Title,,0,0,0,,{title}\n"
            )
            lines.append(
                f"Dialogue: 0,{ass_time(start + 0.12)},{ass_time(end_show)},Line2,,0,0,0,,{line2}\n"
            )
            lines.append(
                f"Dialogue: 0,{ass_time(start + 0.22)},{ass_time(end_show)},Line3,,0,0,0,,{line3}\n"
            )
    path.write_text("".join(lines), encoding="utf-8-sig")


def build_logo_scene(logo: Path, dest: Path, duration: float) -> None:
    """Navy corporate open with centered logo mark."""
    frames = int(duration * FPS)
    # Solid navy background + centered logo with slow scale
    # logo is small; pad onto navy canvas then slight zoom
    vf = (
        f"scale=400:-1,"
        f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2-220:color=0x1E3A5F,"
        f"zoompan=z='min(1.0+0.00035*on,1.05)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
        f"d={frames}:s={W}x{H}:fps={FPS}"
    )
    run(
        [
            "ffmpeg",
            "-y",
            "-loop",
            "1",
            "-i",
            str(logo),
            "-vf",
            vf,
            "-t",
            f"{duration:.2f}",
            "-r",
            str(FPS),
            "-pix_fmt",
            "yuv420p",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "18",
            "-an",
            str(dest),
        ]
    )


def build_photo_scene(src: Path, dest: Path, duration: float, zoom_dir: str) -> None:
    frames = int(duration * FPS)
    if zoom_dir == "in":
        z_expr = "min(1.0+0.0007*on,1.10)"
    else:
        z_expr = "max(1.10-0.0007*on,1.0)"

    vf = (
        f"scale={W}:{H}:force_original_aspect_ratio=increase,"
        f"crop={W}:{H},"
        f"zoompan=z='{z_expr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
        f"d={frames}:s={W}x{H}:fps={FPS},"
        f"eq=contrast=1.03:saturation=0.90:brightness=-0.03,"
        # Corporate lower-third panel (cleaner than ad bar)
        f"drawbox=x=0:y=ih-520:w=iw:h=520:color=black@0.58:t=fill,"
        f"drawbox=x=72:y=ih-500:w=6:h=140:color=0xC9A96E@0.9:t=fill"
    )

    run(
        [
            "ffmpeg",
            "-y",
            "-loop",
            "1",
            "-i",
            str(src),
            "-vf",
            vf,
            "-t",
            f"{duration:.2f}",
            "-r",
            str(FPS),
            "-pix_fmt",
            "yuv420p",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "18",
            "-an",
            str(dest),
        ]
    )


def concat_xfade(clips: list[Path], out: Path, fade: float = 0.5) -> None:
    inputs: list[str] = []
    for c in clips:
        inputs += ["-i", str(c)]

    durations = [probe_duration(c) for c in clips]
    filter_parts = []
    prev = "[0:v]"
    acc = durations[0]
    for i in range(1, len(clips)):
        out_label = f"[v{i}]" if i < len(clips) - 1 else "[vout]"
        offset = acc - fade
        filter_parts.append(
            f"{prev}[{i}:v]xfade=transition=fade:duration={fade}:offset={offset:.3f}{out_label}"
        )
        prev = out_label
        acc = acc + durations[i] - fade

    run(
        [
            "ffmpeg",
            "-y",
            *inputs,
            "-filter_complex",
            ";".join(filter_parts),
            "-map",
            "[vout]",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-an",
            str(out),
        ]
    )


def build_music(dest: Path, duration: float) -> None:
    """Create a restrained original ambient bed with no external music asset."""
    # A warm A-major pad with a slow pulse. Keeping the music synthesized makes
    # the exported video self-contained and avoids third-party licensing issues.
    expr = (
        "(0.032*sin(2*PI*110*t)+"
        "0.024*sin(2*PI*164.81*t)+"
        "0.018*sin(2*PI*220*t)+"
        "0.010*sin(2*PI*329.63*t))*"
        "(0.72+0.28*sin(2*PI*0.25*t))"
    )
    run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"aevalsrc={expr}:s=48000:d={duration:.3f}",
            "-af",
            (
                "lowpass=f=1800,highpass=f=70,"
                "aecho=0.8:0.45:480|960:0.18|0.10,"
                f"afade=t=in:st=0:d=1.8,afade=t=out:st={max(duration - 2.2, 0):.3f}:d=2.2,"
                "volume=0.72"
            ),
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            str(dest),
        ]
    )


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="zhanji_corp_"))
    clips: list[Path] = []
    try:
        timeline: list[tuple[float, str, str, str]] = []
        t = 0.0
        fade = 0.5

        for i, (kind, rel, dur, title, line2, line3, zdir) in enumerate(SCENES):
            src = IMG / rel
            if not src.exists():
                raise FileNotFoundError(src)
            dest = tmp / f"scene_{i:02d}.mp4"
            print(f"Scene {i + 1}/{len(SCENES)} [{kind}]: {src.name}")
            if kind == "logo":
                build_logo_scene(src, dest, dur)
            else:
                build_photo_scene(src, dest, dur, zdir)
            clips.append(dest)
            timeline.append((t, title, line2, line3))
            t += dur - (fade if i < len(SCENES) - 1 else 0)

        draft = tmp / "merged.mp4"
        print("Merging...")
        concat_xfade(clips, draft, fade=fade)

        ass_path = tmp / "titles.ass"
        write_ass(ass_path, timeline)
        ass_escaped = ass_path.as_posix().replace(":", "\\:")

        visual = tmp / "visual.mp4"
        print("Burning titles...")
        run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(draft),
                "-vf",
                f"ass='{ass_escaped}',noise=alls=1:allf=t+u,format=yuv420p",
                "-c:v",
                "libx264",
                "-preset",
                "medium",
                "-crf",
                "17",
                "-movflags",
                "+faststart",
                "-an",
                str(visual),
            ]
        )

        duration = probe_duration(visual)
        music = tmp / "music.m4a"
        print("Creating original music bed...")
        build_music(music, duration)

        print("Muxing final video...")
        run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(visual),
                "-i",
                str(music),
                "-map",
                "0:v:0",
                "-map",
                "1:a:0",
                "-c:v",
                "copy",
                "-c:a",
                "copy",
                "-shortest",
                "-movflags",
                "+faststart",
                str(OUT_FILE),
            ]
        )

        dur = probe_duration(OUT_FILE)
        print(f"Done: {OUT_FILE}")
        print(f"Duration: {dur:.1f}s | {W}x{H}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
