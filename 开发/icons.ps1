$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$path = Join-Path (Split-Path $PSScriptRoot -Parent) 'Edge扩展\icons'
[void](New-Item -ItemType Directory -Path $path -Force)
foreach ($size in 16,32,48,128) {
    $bmp = [Drawing.Bitmap]::new($size,$size)
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.ScaleTransform($size/128, $size/128)
    $pen = [Drawing.Pen]::new([Drawing.Color]::FromArgb(255,239,200,128), 7)
    $pen.LineJoin = 'Round'
    $bg = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(255,20,31,38))
    $verts = [Drawing.Point[]]@([Drawing.Point]::new(64,6),[Drawing.Point]::new(115,35),[Drawing.Point]::new(115,93),[Drawing.Point]::new(64,122),[Drawing.Point]::new(13,93),[Drawing.Point]::new(13,35))
    $g.FillPolygon($bg,$verts)
    $g.DrawPolygon($pen,$verts)
    $g.DrawLine($pen,13,35,64,66)
    $g.DrawLine($pen,115,35,64,66)
    $g.DrawLine($pen,64,66,64,122)
    $g.DrawLine($pen,34,48,64,21)
    $g.DrawLine($pen,94,48,64,21)
    $bmp.Save((Join-Path $path "$size.png"),[Drawing.Imaging.ImageFormat]::Png)
    $pen.Dispose()
    $bg.Dispose()
    $g.Dispose()
    $bmp.Dispose()
}
