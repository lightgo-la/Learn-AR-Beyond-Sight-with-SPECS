param([double]$Seconds = 5, [int]$Fps = 20, [int]$CX = 2925, [int]$CY = 92, [int]$CW = 722, [int]$CH = 850, [string]$OutDir = "frames")
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
public static class Rec {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint f);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  public static IntPtr Find(uint want) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); if (p != want) return true;
      var sb = new StringBuilder(512); GetWindowText(h, sb, 512);
      if (sb.ToString().Contains("Lens Studio v")) { found = h; return false; } return true; }, IntPtr.Zero);
    return found;
  }
  public static string Run(IntPtr h, double seconds, int fps, int cx, int cy, int cw, int ch, string dir) {
    Directory.CreateDirectory(dir);
    RECT r; GetWindowRect(h, out r);
    int w = r.R - r.L, ht = r.B - r.T;
    var enc = Array.Find(ImageCodecInfo.GetImageEncoders(), c => c.MimeType == "image/jpeg");
    var ps = new EncoderParameters(1); ps.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 92L);
    var start = DateTime.Now; int n = 0; double period = 1000.0 / fps; double maxMs = 0;
    using (var full = new Bitmap(w, ht, PixelFormat.Format32bppArgb))
    using (var g = Graphics.FromImage(full))
    using (var crop = new Bitmap(cw, ch, PixelFormat.Format24bppRgb))
    using (var g2 = Graphics.FromImage(crop)) {
      while ((DateTime.Now - start).TotalSeconds < seconds) {
        var t0 = DateTime.Now;
        IntPtr hdc = g.GetHdc(); PrintWindow(h, hdc, 2); g.ReleaseHdc(hdc);
        g2.DrawImage(full, new Rectangle(0, 0, cw, ch), cx, cy, cw, ch, GraphicsUnit.Pixel);
        crop.Save(Path.Combine(dir, t0.ToString("HHmmss_fff") + ".jpg"), enc, ps);
        n++;
        double used = (DateTime.Now - t0).TotalMilliseconds; maxMs = Math.Max(maxMs, used);
        int wait = (int)(period - used); if (wait > 0) Thread.Sleep(wait);
      }
    }
    return "frames=" + n + " fps=" + (n / (DateTime.Now - start).TotalSeconds).ToString("F1") + " maxFrameMs=" + maxMs.ToString("F0") + " start=" + start.ToString("HH:mm:ss.fff");
  }
}
"@ -ReferencedAssemblies System.Drawing
$h = [Rec]::Find([uint32](Get-Process "Lens Studio").Id)
[Rec]::Run($h, $Seconds, $Fps, $CX, $CY, $CW, $CH, (Join-Path (Get-Location) $OutDir))
