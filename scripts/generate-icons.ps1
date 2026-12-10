Add-Type -AssemblyName System.Drawing

function New-Icon {
  param(
    [int]$Size,
    [string]$OutPath,
    [double]$LogoScale = 1.0
  )

  $bmp = New-Object System.Drawing.Bitmap $Size, $Size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

  $rect = New-Object System.Drawing.Rectangle 0, 0, $Size, $Size
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $rect,
    [System.Drawing.Color]::FromArgb(255, 11, 18, 32),
    [System.Drawing.Color]::FromArgb(255, 30, 41, 59),
    65
  )
  $g.FillRectangle($bg, $rect)

  # Glow magma di belakang puncak
  $glow = New-Object System.Drawing.Drawing2D.GraphicsPath
  $glow.AddEllipse(
    [int]($Size * 0.48), [int]($Size * 0.08),
    [int]($Size * 0.44), [int]($Size * 0.44)
  )
  $glowBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush $glow
  $glowBrush.CenterColor = [System.Drawing.Color]::FromArgb(150, 249, 115, 22)
  $glowBrush.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 249, 115, 22))
  $g.FillPath($glowBrush, $glow)

  $cx = $Size / 2.0
  $baseY = $Size * 0.80
  $scale = $LogoScale

  # Gunung belakang (abu)
  $ptsBack = @(
    (New-Object System.Drawing.PointF([float]($Size * 0.13), [float]$baseY)),
    (New-Object System.Drawing.PointF([float]($Size * 0.44), [float]($Size * 0.33))),
    (New-Object System.Drawing.PointF([float]($Size * 0.68), [float]$baseY))
  )
  $pathBack = New-Object System.Drawing.Drawing2D.GraphicsPath
  $pathBack.AddPolygon($ptsBack)
  $backBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.Rectangle 0, 0, $Size, $Size),
    [System.Drawing.Color]::FromArgb(255, 100, 116, 139),
    [System.Drawing.Color]::FromArgb(255, 51, 65, 85),
    90
  )
  $g.FillPath($backBrush, $pathBack)

  # Gunung utama (magma)
  $ptsFront = @(
    (New-Object System.Drawing.PointF([float]($Size * 0.28), [float]$baseY)),
    (New-Object System.Drawing.PointF([float]($cx), [float]($Size * 0.30))),
    (New-Object System.Drawing.PointF([float]($Size * 0.86), [float]$baseY))
  )
  $pathFront = New-Object System.Drawing.Drawing2D.GraphicsPath
  $pathFront.AddPolygon($ptsFront)
  $frontBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.Rectangle 0, 0, $Size, $Size),
    [System.Drawing.Color]::FromArgb(255, 251, 146, 60),
    [System.Drawing.Color]::FromArgb(255, 185, 28, 28),
    90
  )
  $g.FillPath($frontBrush, $pathFront)

  # Puncak terang
  $ptsCap = @(
    (New-Object System.Drawing.PointF([float]($cx), [float]($Size * 0.30))),
    (New-Object System.Drawing.PointF([float]($Size * 0.43), [float]($Size * 0.47))),
    (New-Object System.Drawing.PointF([float]($Size * 0.50), [float]($Size * 0.45))),
    (New-Object System.Drawing.PointF([float]($Size * 0.57), [float]($Size * 0.47)))
  )
  $pathCap = New-Object System.Drawing.Drawing2D.GraphicsPath
  $pathCap.AddPolygon($ptsCap)
  $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(235, 255, 247, 237))), $pathCap)

  # Garis dasar
  $linePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(120, 253, 186, 116), [float]($Size * 0.012))
  $g.DrawLine($linePen, [float]($Size * 0.22), [float]($baseY), [float]($Size * 0.90), [float]($baseY))

  # Titik magma
  $dotBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 253, 224, 71))
  $g.FillEllipse($dotBrush, [float]($Size * 0.73), [float]($Size * 0.16), [float]($Size * 0.035), [float]($Size * 0.035))
  $g.FillEllipse($dotBrush, [float]($Size * 0.80), [float]($Size * 0.24), [float]($Size * 0.022), [float]($Size * 0.022))
  $g.FillEllipse($dotBrush, [float]($Size * 0.68), [float]($Size * 0.24), [float]($Size * 0.018), [float]($Size * 0.018))

  $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
}

$root = Split-Path -Parent $PSScriptRoot
$iconDir = Join-Path $root 'public\icons'
New-Item -ItemType Directory -Force -Path $iconDir | Out-Null

New-Icon -Size 192 -OutPath (Join-Path $iconDir 'icon-192.png')
New-Icon -Size 512 -OutPath (Join-Path $iconDir 'icon-512.png')
New-Icon -Size 512 -OutPath (Join-Path $iconDir 'icon-maskable-512.png') -LogoScale 0.82
New-Icon -Size 180 -OutPath (Join-Path $iconDir 'apple-touch-icon.png')

Write-Output "Icons generated at $iconDir"
