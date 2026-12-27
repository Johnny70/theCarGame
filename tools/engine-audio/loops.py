"""Klipper sömlösa slingor ur renderingarna: loops.py <renderingar> <mål>."""
import array
import math
import pathlib
import re
import sys
import wave

SOURCE, TARGET = map(pathlib.Path, sys.argv[1:3])
PEAK = 26000  # högsta nivå med gas, gemensam förstärkning för hela motorn


def read(path: pathlib.Path) -> tuple[array.array, int]:
    with wave.open(str(path)) as w:
        assert w.getsampwidth() == 2
        samples = array.array('h', w.readframes(w.getnframes()))
        return samples[::w.getnchannels()], w.getframerate()


def loop(x: array.array, length: int, fade: int) -> list[float]:
    start = len(x) - length - 200
    segment = [float(v) for v in x[start:start + length]]
    for i in range(fade):  # slutet tonas in i det som föregår början
        t = i / fade * math.pi / 2
        k = length - fade + i
        segment[k] = segment[k] * math.cos(t) + x[start - fade + i] * math.sin(t)
    return segment


def idle_length(x: array.array, rate: int, rpm: float) -> int:
    """Tomgången vandrar lite, så längden söks där vågformen upprepar sig bäst."""
    cycle = rate * 120 / rpm
    guess = int(cycle * max(1, round(3.5 * rate / cycle)))
    start = len(x) - guess - 200
    reference = x[start - 2000:start]

    def error(length: int) -> int:
        return sum((reference[i] - x[start - 2000 + length + i]) ** 2 for i in range(0, 2000, 4))

    longest = min(guess + int(cycle / 3), len(x) - start)
    return min(range(guess - int(cycle / 3), longest, 3), key=error)


def write(path: pathlib.Path, samples: list[float], rate: int, gain: float) -> None:
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(array.array('h', [max(-32767, min(32767, int(v * gain))) for v in samples]).tobytes())


def rms(samples: list[float]) -> float:
    return math.sqrt(sum(v * v for v in samples) / len(samples))


for engine in sorted(p.name for p in SOURCE.iterdir()):
    points = sorted(int(p.stem[3:]) for p in (SOURCE / engine).glob('on-*.wav'))
    kinds = ('on', 'off') if (SOURCE / engine / f'off-{points[0]}.wav').exists() else ('on',)
    log = (SOURCE / engine / 'idle.log').read_text()
    speeds = [float(m) for m in re.findall(r'rpm=(\d+)', log)[-8:]]
    idle_rpm = sum(speeds) / len(speeds)
    x, rate = read(SOURCE / engine / 'idle.wav')
    idle = loop(x, idle_length(x, rate, idle_rpm), 1500)
    loops = {}
    for rpm in points:
        for kind in kinds:
            x, rate = read(SOURCE / engine / f'{kind}-{rpm}.wav')
            cycle = rate * 120 / rpm  # hela arbetscykler ger en ren skarv
            loops[f'{kind}-{rpm}'] = loop(x, round(cycle * round(1.6 * rate / cycle)), 2000)
    gain = PEAK / max(abs(v) for name, s in loops.items() if name.startswith('on') for v in s)
    idle_gain = min(rms(loops[f'on-{points[0]}']) * 0.6 / rms(idle), PEAK / max(abs(v) for v in idle) / gain)
    out = TARGET / engine
    out.mkdir(parents=True, exist_ok=True)
    write(out / 'idle.wav', idle, rate, gain * idle_gain)
    for name, samples in loops.items():
        write(out / f'{name}.wav', samples, rate, gain)
    print(f'{engine}: tomgång {idle_rpm:.0f} rpm, {len(loops) + 1} slingor')
