Add-Type -AssemblyName System.Speech
# Writes tts\nNN.wav in the current folder, one per narration line (English voice, needs Windows).
$items = Get-Content (Join-Path $PSScriptRoot "narration.json") -Raw -Encoding UTF8 | ConvertFrom-Json
New-Item -ItemType Directory -Force (Join-Path (Get-Location) "tts") | Out-Null
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice("Microsoft Zira Desktop")
$s.Rate = 1
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(48000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$i = 0
foreach ($it in $items) {
  $path = Join-Path (Join-Path (Get-Location) "tts") ("n{0:D2}.wav" -f $i)
  $s.SetOutputToWaveFile($path, $fmt)
  $s.Speak($it[1])
  $s.SetOutputToNull()
  $i++
}
"wrote $i"
