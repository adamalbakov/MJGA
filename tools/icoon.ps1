# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Adam Albakov
<#
  MJGA — iconen maken (icons\icoon-16/32/48/128.png)

  Gebruik (vanuit de projectmap):   powershell -ExecutionPolicy Bypass -File tools\icoon.ps1

  Eigen ontwerp: afgeronde vierkante tegel in de accentkleur van de extensie (#1f4e8c) met de
  letters "MJGA" in wit; op 16 px alleen "M" (vier letters zijn daar onleesbaar).
  Geen logo, kleuren of huisstijl van Juportal of de FOD Justitie.
  De letters worden getekend met het systeemlettertype Segoe UI (alleen als afbeelding; er wordt
  geen lettertypebestand meegeleverd). Haalt niets van internet.
#>
$ErrorActionPreference = 'Stop'
$wortel = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Add-Type -AssemblyName System.Drawing

function New-Icoon([int]$maat) {
  $bmp = New-Object System.Drawing.Bitmap($maat, $maat)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.TextRenderingHint = 'AntiAliasGridFit'
  $g.Clear([System.Drawing.Color]::Transparent)

  # Afgeronde tegel
  $r = [Math]::Max(3, [int]($maat * 0.2))
  $pad = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = 2 * $r
  $pad.AddArc(0, 0, $d, $d, 180, 90)
  $pad.AddArc($maat - $d - 1, 0, $d, $d, 270, 90)
  $pad.AddArc($maat - $d - 1, $maat - $d - 1, $d, $d, 0, 90)
  $pad.AddArc(0, $maat - $d - 1, $d, $d, 90, 90)
  $pad.CloseFigure()
  $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 0x1f, 0x4e, 0x8c))), $pad)

  # Tekst, zo groot mogelijk binnen de tegel
  $tekst = if ($maat -le 16) { 'M' } else { 'MJGA' }
  $marge = [Math]::Max(1, [int]($maat * 0.1))
  $grootte = $maat
  do {
    $font = New-Object System.Drawing.Font('Segoe UI', $grootte, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $m = $g.MeasureString($tekst, $font, [System.Drawing.PointF]::new(0, 0), [System.Drawing.StringFormat]::GenericTypographic)
    if ($m.Width -le ($maat - 2 * $marge) -and $m.Height -le ($maat - 2 * $marge)) { break }
    $font.Dispose(); $grootte -= 0.5
  } while ($grootte -gt 4)
  $x = ($maat - $m.Width) / 2
  $y = ($maat - $m.Height) / 2
  $g.DrawString($tekst, $font, [System.Drawing.Brushes]::White, [float]$x, [float]$y, [System.Drawing.StringFormat]::GenericTypographic)

  # Kleine lichte streep onder de letters (vanaf 48 px)
  if ($maat -ge 48) {
    $h = [Math]::Max(2, [int]($maat * 0.04))
    $g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 0x8d, 0xb4, 0xec))), [int]($maat * 0.3), [int]($y + $m.Height + $maat * 0.04), [int]($maat * 0.4), $h)
  }
  $doel = Join-Path $wortel "icons\icoon-$maat.png"
  $bmp.Save($doel, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  Write-Host "Gemaakt: $doel"
}

foreach ($maat in 16, 32, 48, 128) { New-Icoon $maat }
