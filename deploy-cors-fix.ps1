# K-Pickleball CORS 설정 수정 배포 스크립트
# 용도: Program.cs 및 appsettings.json 파일을 로컬 저장소로 복사
# 실행: PowerShell (관리자 권한) → .\deploy-cors-fix.ps1

param(
    [string]$LocalPath = "C:\Users\hjy\source\repos\KPickleball"
)

Write-Host "K-Pickleball CORS 설정 수정 배포 시작..." -ForegroundColor Green

# 1. 파일 복사
$files = @(
    @{ Source = "Program.cs"; Destination = "$LocalPath\src\KPickleball.API\Program.cs" },
    @{ Source = "appsettings.json"; Destination = "$LocalPath\src\KPickleball.API\appsettings.json" }
)

foreach ($file in $files) {
    $sourceFile = Get-Item -Path $file.Source -ErrorAction SilentlyContinue
    
    if ($sourceFile) {
        Copy-Item -Path $file.Source -Destination $file.Destination -Force
        Write-Host "✅ 복사 완료: $($file.Destination)" -ForegroundColor Green
    } else {
        Write-Host "⚠️  파일을 찾을 수 없음: $($file.Source)" -ForegroundColor Yellow
    }
}

Write-Host ""
Write-Host "배포 완료!" -ForegroundColor Green
Write-Host ""
Write-Host "📋 다음 단계:" -ForegroundColor Cyan
Write-Host "1. Visual Studio에서 KPickleball 솔루션 다시 빌드 (Build → Rebuild Solution)"
Write-Host "2. 또는 CLI: dotnet build src/KPickleball.API/KPickleball.API.csproj"
Write-Host "3. Railway 배포: git push 또는 별도 배포 스크립트 실행"
Write-Host ""
Write-Host "🔄 변경 사항:" -ForegroundColor Cyan
Write-Host "- appsettings.json: Frontend.Url → Frontend.Urls (배열)"
Write-Host "- Program.cs: GetSection().Get<string[]>()로 변경"
Write-Host "- 지원 도메인:"
Write-Host "  ✓ http://localhost:5173"
Write-Host "  ✓ http://localhost:3000"
Write-Host "  ✓ https://k-pickleball.vercel.app"
Write-Host "  ✓ https://k-pickleball-5830ls84-strum1302s-projects.vercel.app"
