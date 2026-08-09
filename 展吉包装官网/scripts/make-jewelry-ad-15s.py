# -*- coding: utf-8 -*-
"""Build a 15-second vertical social ad for the teal jewelry box."""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public" / "videos" / "assets"
OUT = ROOT / "public" / "videos" / "zhanji-jewelry-box-ad-15s-vertical.mp4"

W, H = 1080, 1920
FPS = 30
FADE = 0.4

SCENES = [
    ("jewelry-teal-hero-closed.png", 3.8, "in", False),
    ("jewelry-teal-hero-closed.png", 3.6, "detail", False),
    ("jewelry-teal-hero-open.png", 4.2, "out", False),
    ("jewelry-teal-hero-open.png", 4.6, "in", True),
]


def run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True)


def duration(path: Path) -> float:
    result = subprocess.run(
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
    return float(result.stdout.strip())


def make_scene(
    source: Path,
    dest: Path,
    seconds: float,
    motion: str,
    darken: bool,
) -> None:
    frames = round(seconds * FPS)
    if motion == "out":
        zoom = "max(1.10-0.0008*on,1.0)"
        x = "iw/2-(iw/zoom/2)"
        y = "ih/2-(ih/zoom/2)"
    elif motion == "detail":
        zoom = "min(1.13+0.0006*on,1.20)"
        x = "iw/2-(iw/zoom/2)"
        y = "ih*0.58-(ih/zoom/2)"
    else:
        zoom = "min(1.0+0.00075*on,1.10)"
        x = "iw/2-(iw/zoom/2)"
        y = "ih/2-(ih/zoom/2)"

    grade = (
        "eq=contrast=1.05:saturation=1.08:brightness=-0.015,"
        "vignette=PI/8,"
        "drawbox=x=0:y=0:w=iw:h=720:color=black@0.13:t=fill"
    )
    if darken:
        grade += ",drawbox=x=0:y=0:w=iw:h=ih:color=0x071426@0.30:t=fill"

    vf = (
        f"scale={W}:{H}:force_original_aspect_ratio=increase,"
        f"crop={W}:{H},"
        f"zoompan=z='{zoom}':x='{x}':y='{y}':d={frames}:s={W}x{H}:fps={FPS},"
        f"{grade},format=yuv420p"
    )
    run(
        [
            "ffmpeg",
            "-y",
            "-loop",
            "1",
            "-i",
            str(source),
            "-vf",
            vf,
            "-t",
            f"{seconds:.3f}",
            "-r",
            str(FPS),
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "17",
            "-an",
            str(dest),
        ]
    )


def merge_scenes(clips: list[Path], dest: Path) -> None:
    inputs: list[str] = []
    for clip in clips:
        inputs += ["-i", str(clip)]

    lengths = [duration(clip) for clip in clips]
    filters: list[str] = []
    previous = "[0:v]"
    elapsed = lengths[0]
    for index in range(1, len(clips)):
        label = "[vout]" if index == len(clips) - 1 else f"[v{index}]"
        offset = elapsed - FADE
        filters.append(
            f"{previous}[{index}:v]xfade=transition=fade:duration={FADE}:"
            f"offset={offset:.3f}{label}"
        )
        previous = label
        elapsed += lengths[index] - FADE

    run(
        [
            "ffmpeg",
            "-y",
            *inputs,
            "-filter_complex",
            ";".join(filters),
            "-map",
            "[vout]",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "17",
            "-pix_fmt",
            "yuv420p",
            "-an",
            str(dest),
        ]
    )


def write_titles(path: Path) -> None:
    content = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Head,Impact,118,&H00FFFFFF,&H000000FF,&H80200B3C,&H00000000,0,0,0,0,100,100,1,0,1,3,2,7,70,50,150,1
Style: Kicker,Microsoft YaHei,32,&H00FFFFFF,&H000000FF,&H00000000,&HA0220D46,-1,0,0,0,100,100,2,0,3,0,0,7,70,50,78,1
Style: Chinese,Microsoft YaHei,43,&H00FFFFFF,&H000000FF,&H90000000,&H00000000,-1,0,0,0,100,100,1,0,1,2,1,7,70,50,470,1
Style: CTA,Microsoft YaHei,34,&H00FFFFFF,&H000000FF,&H00000000,&HC01B0E35,-1,0,0,0,100,100,1,0,3,0,0,7,70,50,600,1
Style: Mini,Microsoft YaHei,26,&H00E5EDF8,&H000000FF,&H80000000,&H00000000,0,0,0,0,100,100,1,0,1,1,0,7,70,50,680,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.10,0:00:03.45,Kicker,,0,0,0,,{{\\fad(180,180)}}展吉包装 · 定制礼盒
Dialogue: 0,0:00:00.20,0:00:03.45,Head,,0,0,0,,{{\\fad(180,180)}}JEWELRY\\NPACKAGING
Dialogue: 0,0:00:00.55,0:00:03.45,Chinese,,0,0,0,,{{\\fad(220,180)}}孔雀蓝珠宝礼盒

Dialogue: 0,0:00:03.55,0:00:06.85,Kicker,,0,0,0,,{{\\fad(180,180)}}PREMIUM MATERIAL
Dialogue: 0,0:00:03.65,0:00:06.85,Head,,0,0,0,,{{\\fad(180,180)}}VELVET\\NTOUCH
Dialogue: 0,0:00:04.05,0:00:06.85,Chinese,,0,0,0,,{{\\fad(220,180)}}细腻绒面 · 金属搭扣

Dialogue: 0,0:00:06.75,0:00:10.65,Kicker,,0,0,0,,{{\\fad(180,180)}}PREMIUM UNBOXING
Dialogue: 0,0:00:06.85,0:00:10.65,Head,,0,0,0,,{{\\fad(180,180)}}UNBOX\\NTHE WOW
Dialogue: 0,0:00:07.25,0:00:10.65,Chinese,,0,0,0,,{{\\fad(220,180)}}开盒，即是高光

Dialogue: 0,0:00:10.55,0:00:14.85,Kicker,,0,0,0,,{{\\fad(180,350)}}CUSTOM PACKAGING
Dialogue: 0,0:00:10.65,0:00:14.85,Head,,0,0,0,,{{\\fad(180,350)}}MAKE IT\\NYOURS
Dialogue: 0,0:00:11.05,0:00:14.85,Chinese,,0,0,0,,{{\\fad(220,350)}}展吉包装 · 一站式礼盒定制
Dialogue: 0,0:00:11.45,0:00:14.85,CTA,,0,0,0,,{{\\fad(220,350)}}咨询 135-6463-0885
Dialogue: 0,0:00:11.70,0:00:14.85,Mini,,0,0,0,,{{\\fad(220,350)}}尺寸 · 材质 · 工艺，均可专属定制
"""
    path.write_text(content, encoding="utf-8-sig")


def make_music(dest: Path, seconds: float) -> None:
    # Original pulsing synth bed, generated locally and safe for commercial use.
    expression = (
        "(0.025*sin(2*PI*110*t)+0.018*sin(2*PI*164.81*t)+"
        "0.013*sin(2*PI*220*t))*(0.70+0.30*sin(2*PI*2*t))+"
        "0.018*sin(2*PI*55*t)*(0.5+0.5*sin(2*PI*2*t))"
    )
    run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"aevalsrc={expression}:s=48000:d={seconds:.3f}",
            "-af",
            (
                "lowpass=f=2400,highpass=f=55,"
                "aecho=0.8:0.5:240|480:0.15|0.08,"
                f"afade=t=in:st=0:d=0.5,afade=t=out:st={seconds - 1.0:.3f}:d=1.0,"
                "volume=0.95"
            ),
            "-c:a",
            "aac",
            "-b:a",
            "160k",
            str(dest),
        ]
    )


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    temp = Path(tempfile.mkdtemp(prefix="zhanji_jewelry_ad_"))
    try:
        clips: list[Path] = []
        for index, (name, seconds, motion, darken) in enumerate(SCENES):
            source = ASSETS / name
            if not source.exists():
                raise FileNotFoundError(source)
            clip = temp / f"scene_{index:02d}.mp4"
            print(f"Building scene {index + 1}/{len(SCENES)}")
            make_scene(source, clip, seconds, motion, darken)
            clips.append(clip)

        merged = temp / "merged.mp4"
        merge_scenes(clips, merged)

        titles = temp / "titles.ass"
        write_titles(titles)
        titles_filter = titles.as_posix().replace(":", "\\:")
        visual = temp / "visual.mp4"
        run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(merged),
                "-vf",
                f"ass='{titles_filter}',format=yuv420p",
                "-c:v",
                "libx264",
                "-preset",
                "medium",
                "-crf",
                "16",
                "-an",
                str(visual),
            ]
        )

        seconds = duration(visual)
        music = temp / "music.m4a"
        make_music(music, seconds)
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
                str(OUT),
            ]
        )
        print(f"Done: {OUT}")
        print(f"Duration: {duration(OUT):.2f}s | {W}x{H} | {FPS}fps")
    finally:
        shutil.rmtree(temp, ignore_errors=True)


if __name__ == "__main__":
    main()
