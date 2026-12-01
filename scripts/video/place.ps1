param([int]$X, [int]$Y, [int]$Wd, [int]$Ht)
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class P {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] public static extern bool InvalidateRect(IntPtr h, IntPtr r, bool erase);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  public static IntPtr Find(uint want) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); if (p != want) return true;
      var sb = new StringBuilder(512); GetWindowText(h, sb, 512);
      if (sb.ToString().Contains("Lens Studio v")) { found = h; return false; } return true; }, IntPtr.Zero);
    return found;
  }
}
"@
$h = [P]::Find([uint32](Get-Process "Lens Studio").Id)
# SWP_NOZORDER 0x4 | SWP_NOACTIVATE 0x10; move first (NOSIZE 0x1), then size (NOMOVE 0x2).
[void][P]::SetWindowPos($h, [IntPtr]::Zero, $X, $Y, 0, 0, 0x15)
Start-Sleep -Milliseconds 600
[void][P]::SetWindowPos($h, [IntPtr]::Zero, 0, 0, $Wd, $Ht, 0x16)
Start-Sleep -Milliseconds 1500
[void][P]::InvalidateRect($h, [IntPtr]::Zero, $true)
Start-Sleep -Milliseconds 500
$r = New-Object P+RECT; [void][P]::GetWindowRect($h, [ref]$r)
"rect=$($r.L),$($r.T),$($r.R),$($r.B)"
