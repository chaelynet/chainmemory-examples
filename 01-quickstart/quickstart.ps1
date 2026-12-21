# From zero to your first anchored memory, on Windows PowerShell. No installs.
#   powershell -ExecutionPolicy Bypass -File quickstart.ps1
# Creates an account, saves the key in .chainmemory.env (never printed),
# opens the faucet for free AIC, writes one memory and waits for the anchor.

$ErrorActionPreference = 'Stop'
$api = 'https://api.chainmemory.ai'
$envFile = '.chainmemory.env'
$project = if ($env:CHAINMEMORY_PROJECT) { $env:CHAINMEMORY_PROJECT } else { 'quickstart' }

if (Test-Path $envFile) {
    Write-Host "Using the account in $envFile"
    $vals = @{}
    Get-Content $envFile | ForEach-Object { $k, $v = $_ -split '=', 2; $vals[$k] = $v }
    $key = $vals['CHAINMEMORY_API_KEY']; $wallet = $vals['CHAINMEMORY_WALLET']
} else {
    Write-Host '1. Creating your account...'
    $acct = Invoke-RestMethod -Method Post -Uri "$api/v1/keys" -ContentType 'application/json' -Body '{}'
    $key = $acct.api_key; $wallet = $acct.wallet
    if (-not $key -or -not $wallet) { throw 'Could not create the account.' }
    Set-Content -Path $envFile -Encoding ascii -Value @("CHAINMEMORY_API_KEY=$key", "CHAINMEMORY_WALLET=$wallet")
    Write-Host "   Key saved in $envFile (keep it private, like a password)."
}
$h = @{ 'x-api-key' = $key }

Write-Host ''
Write-Host '2. Claim free AIC for fees. The faucet opens in your browser with your wallet.'
Start-Process "https://faucet.chainmemory.ai/?wallet=$wallet"
Read-Host '   Press Enter when the faucet says it sent the AIC'

Write-Host ''
Write-Host "3. Writing a memory in project '$project'..."
$body = @{ summary = 'My first ChainMemory memory'; project = $project; category = 'DECISION'; importance = 5 } | ConvertTo-Json
try {
    $mem = Invoke-RestMethod -Method Post -Uri "$api/v1/memory" -Headers $h -ContentType 'application/json' -Body ([Text.Encoding]::UTF8.GetBytes($body))
} catch {
    if ("$($_.ErrorDetails.Message)" -match 'insufficient_aic') {
        Write-Host '   This account has no AIC yet. Claim it at the faucet and run this script again.'
        Write-Host '   The faucet allows one claim every 72 hours per wallet and per IP address.'
        return
    }
    throw
}
$num = $mem.memory_number
Write-Host "   memory_number $num"

Write-Host ''
Write-Host '4. Waiting for the on-chain anchor (usually 30-40 s)...'
for ($i = 1; $i -le 18; $i++) {
    Start-Sleep -Seconds 10
    $list = Invoke-RestMethod -Uri "$api/v1/memories/list?project=$project&synced=1&limit=100" -Headers $h
    $item = $list.memories | Where-Object { $_.memory_number -eq $num } | Select-Object -First 1
    if ($item -and $item.chain_memory_id) {
        Write-Host "   anchored: chain_memory_id $($item.chain_memory_id), event_hash $($item.event_hash)"
        Write-Host ''
        Write-Host '5. Anyone can check it, without your key:'
        Write-Host "   $api/v1/memory/$($item.chain_memory_id)/verify"
        Invoke-RestMethod -Uri "$api/v1/memory/$($item.chain_memory_id)/verify" | ConvertTo-Json
        return
    }
    Write-Host "   not yet ($($i * 10) s)"
}
Write-Host 'Not anchored after 3 minutes. Try again later.'
