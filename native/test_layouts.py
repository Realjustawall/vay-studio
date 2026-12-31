"""Run against a scratch Studio build with Examples/calculator.vay and no saved preferences."""
import ctypes as c
from ctypes import wintypes as w
from pathlib import Path
import subprocess
import sys
import time

u = c.windll.user32
u.SetProcessDPIAware()
exe = Path(sys.argv[1]).resolve()
ini = exe.with_name("VayStudio.ini")
if ini.exists():
    raise SystemExit("Use a fresh scratch build. This test changes window preferences.")
source = exe.parent / "Examples" / "calculator.vay"
assert source.is_file()

def start():
    global proc, hwnd, editor
    proc = subprocess.Popen([exe, source])
    for _ in range(80):
        time.sleep(.05)
        hwnd = 0
        while hwnd := u.FindWindowExW(0, hwnd, "VayNative", None):
            pid = w.DWORD()
            u.GetWindowThreadProcessId(hwnd, c.byref(pid))
            if pid.value == proc.pid and u.IsWindowVisible(hwnd):
                editor = u.FindWindowExW(hwnd, 0, "RichEdit50W", None)
                if editor:
                    return
    raise RuntimeError("Studio startup failed")

def box(handle):
    r = w.RECT()
    assert u.GetWindowRect(handle, c.byref(r))
    return (r.left, r.top, r.right - r.left, r.bottom - r.top)

def command(n):
    u.SendMessageW(hwnd, 273, n, 0)

def click(x, y):
    u.SendMessageW(hwnd, 513, 1, x + (y << 16))
    u.SendMessageW(hwnd, 514, 0, x + (y << 16))

def close():
    u.PostMessageW(hwnd, 16, 0, 0)
    assert proc.wait(timeout=6) == 0

try:
    start()
    u.MoveWindow(hwnd, 14, 22, 1260, 730, True)
    initial = box(editor)
    command(7601)
    command(112)  # hide output
    click(21, 64)  # collapse explorer
    wide = box(editor)
    assert wide[2] > initial[2] and wide[3] > initial[3], (initial, wide)
    command(7602)
    command(7611)
    assert box(editor) == initial
    command(108)  # AI sidebar
    # Widen the chat before shrinking the window. The clamped width must
    # not overwrite the preferred width when the window grows again.
    left, _, width, _ = box(editor)
    origin = w.POINT(left + width + 10, 0)
    u.ScreenToClient(hwnd, c.byref(origin))
    for message, x in [(513, origin.x), (512, origin.x-150), (514, origin.x-150)]:
        u.SendMessageW(hwnd, message, int(message!=514), x + (160 << 16))
    previous = box(editor)
    assert previous[2] < width - 130
    u.MoveWindow(hwnd, 14, 22, 810, 500, True)
    u.MoveWindow(hwnd, 14, 22, 1260, 730, True)
    assert box(editor) == previous
    command(110)
    command(7612)
    assert box(editor) == wide
    window = box(hwnd)
    close()
    start()
    assert box(hwnd) == window, (box(hwnd), window)
    assert box(editor) == wide, (box(editor), wide)
    command(7611)
    assert box(editor) == initial
    command(7612)
    command(7620)
    assert box(editor) == initial
    close()
    print("Layout slots, window restoration, visibility and layout reset passed")
finally:
    if proc.poll() is None:
        proc.terminate()
        proc.wait()
