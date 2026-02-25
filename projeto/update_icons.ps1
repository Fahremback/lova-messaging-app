Add-Type -AssemblyName System.Drawing
$sourcePath = "c:\Users\fahre\Desktop\whatsapp\Gemini_Generated_Image_ctv0eoctv0eoctv0.png"
$resPath = "c:\Users\fahre\Desktop\whatsapp\android-kotlin\app\src\main\res"

$sizes = @{
    "mipmap-mdpi" = 48
    "mipmap-hdpi" = 72
    "mipmap-xhdpi" = 96
    "mipmap-xxhdpi" = 144
    "mipmap-xxxhdpi" = 192
}

$sourceImg = [System.Drawing.Image]::FromFile($sourcePath)

foreach ($key in $sizes.Keys) {
    $folder = Join-Path $resPath $key
    if (-not (Test-Path $folder)) {
        New-Item -ItemType Directory -Path $folder | Out-Null
    }
    
    $size = $sizes[$key]
    $rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
    $destImg = New-Object System.Drawing.Bitmap $size, $size
    $destImg.SetResolution($sourceImg.HorizontalResolution, $sourceImg.VerticalResolution)
    
    $graphics = [System.Drawing.Graphics]::FromImage($destImg)
    $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    
    $graphics.DrawImage($sourceImg, $rect)
    
    $destImg.Save((Join-Path $folder "ic_launcher.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $destImg.Save((Join-Path $folder "ic_launcher_round.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    
    $graphics.Dispose()
    $destImg.Dispose()
    Write-Host "Created icons in $key"
}

$sourceImg.Dispose()

$adaptivePath = Join-Path $resPath "mipmap-anydpi-v26"
if (Test-Path $adaptivePath) {
    Remove-Item -Recurse -Force $adaptivePath
    Write-Host "Removed mipmap-anydpi-v26"
}
