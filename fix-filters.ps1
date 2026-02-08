# Fix rekap-rcb.js
$file1 = "C:\Users\Asus\Desktop\Clone\pages\rekap-rcb.js"
$lines1 = Get-Content $file1 -Encoding UTF8

# Find the line with "Cari Data" filter closing tag (line ~737, index 736)
for ($i = 720; $i -lt 750; $i++) {
    if ($lines1[$i] -match '^\s+</div>\s*$' -and $lines1[$i-1] -match 'autoComplete') {
        Write-Host "Found search filter end at line $($i+1)"
        # Insert closing div for first filters-section and opening for second
        $lines1[$i] = $lines1[$i] + "`n      </div>`n`n      <div className=`"filters-section`">"
        break
    }
}

$lines1 | Set-Content $file1 -Encoding UTF8 -NoNewline

# Fix pendingan-ptr.js  
$file2 = "C:\Users\Asus\Desktop\Clone\pages\pendingan-ptr.js"
$lines2 = Get-Content $file2 -Encoding UTF8

# Find the line with "Cari Data" filter closing tag (line ~481, index 480)
for ($i = 470; $i -lt 490; $i++) {
    if ($lines2[$i] -match '^\s+</div>\s*$' -and $lines2[$i-1] -match 'autoComplete') {
        Write-Host "Found search filter end at line $($i+1)"
        # Insert closing div for first filters-section and opening for second
        $lines2[$i] = $lines2[$i] + "`n      </div>`n`n      <div className=`"filters-section`">"
        break
    }
}

$lines2 | Set-Content $file2 -Encoding UTF8 -NoNewline

Write-Host "Done!"
