<#
Sauvegarde manuelle et chiffrée de la base TITAN, depuis un ordinateur (Windows, macOS ou Linux).

  $env:SUPABASE_DB_URL = 'postgresql://<utilisateur>@<hôte du pooler>:5432/postgres?sslmode=require'
  ./tools/supabase-backup.ps1

Sans mot de passe dans l'adresse, il est demandé à chaque lecture et ne reste pas dans l'historique. L'archive contient la base (schémas
public, private, auth, storage et supabase_migrations), la liste des droits d'accès et celle des tâches planifiées. Elle est chiffrée avec age :
pour les clés publiques de SHIELD_AGE_RECIPIENTS si elles sont définies, sinon avec une phrase de passe demandée à l'écran.

Elle ne contient ni les photos de profil, ni les réglages du tableau de bord Supabase, ni les sessions ouvertes (chacun se reconnecte).

-VerifyUrl : adresse d'un PostgreSQL jetable de cet ordinateur. L'archive y est restaurée dans une base neuve, retirée ensuite, et les droits
sont comparés à ceux de la production. Exemple : postgresql://postgres@127.0.0.1:55432/postgres (docs/TITAN_SHIELD.md §5).

Il faut les outils PostgreSQL (version 17 au minimum, comme la production), age et tar.
#>
param(
    [string]$DatabaseUrl = $env:SUPABASE_DB_URL,
    [string]$OutputDir = "./backups",
    [string]$AgeRecipients = $env:SHIELD_AGE_RECIPIENTS,
    [string]$VerifyUrl = ""
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$usageSql = Join-Path $PSScriptRoot 'shield/prod-usage.sql'
$rightsSql = Join-Path $PSScriptRoot 'shield/rights.sql'
$prepareSql = Join-Path $PSScriptRoot 'shield/scratch-prepare.sql'
$schemas = 'public', 'private', 'auth', 'storage', 'supabase_migrations'
# Des secrets ou des journaux, inutiles après une restauration : la même liste que tools/shield/backup.sh.
$withoutData = 'auth.sessions', 'auth.refresh_tokens', 'auth.one_time_tokens', 'auth.flow_state', 'auth.mfa_challenges', 'auth.audit_log_entries'

function Assert-Success([string]$What) { if ($LASTEXITCODE -ne 0) { throw "$What a échoué (code $LASTEXITCODE)." } }
function Find-Tool([string]$Name, [string]$Hint) {
    $found = Get-Command $Name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $found) { throw "$Name introuvable. $Hint" }
    return $found.Source
}
function Read-Line($Lines, [string]$Key) {
    $line = $Lines | Where-Object { $_ -like "{`"$Key`"*" } | Select-Object -First 1
    if (-not $line) { throw "La base n'a pas répondu à la lecture « $Key »." }
    return $line
}

$work = Join-Path ([IO.Path]::GetTempPath()) ("titan-" + [guid]::NewGuid().ToString('N'))
$archive = $null
$code = 0
try {
    if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) { throw "SUPABASE_DB_URL manquant : l'adresse « Session pooler » du bouton Connect de Supabase." }
    if ($DatabaseUrl -match ':6543(/|$)') { throw "Le port 6543 ne convient pas à une sauvegarde : prendre l'adresse « Session pooler », port 5432." }
    $verifyBase = $null
    if ($VerifyUrl) {
        $verifyBase = [Uri]$VerifyUrl
        if ($verifyBase.Host -notin '127.0.0.1', 'localhost') { throw "VerifyUrl doit désigner un PostgreSQL de cet ordinateur (127.0.0.1)." }
    }
    $postgres = "Installer les outils PostgreSQL 17 et les ajouter au PATH."
    $pgDump = Find-Tool 'pg_dump' $postgres
    $psql = Find-Tool 'psql' $postgres
    $tar = Find-Tool 'tar' "Il est fourni avec Windows 10 et suivants."
    $age = Find-Tool 'age' "Installer age : winget install FiloSottile.age, brew install age ou apt install age."
    $recipients = @($AgeRecipients -split '[\s,;]+' | Where-Object { $_ -match '^age1[0-9a-z]{20,}$' })
    if ($AgeRecipients -and -not $recipients) { throw "SHIELD_AGE_RECIPIENTS ne contient aucune clé publique age (age1…)." }

    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
    New-Item -ItemType Directory -Path $work -Force | Out-Null
    $stamp = Get-Date -Format 'yyyy-MM-dd-HHmmss'

    Write-Host "1/4 Lecture des droits d'accès et des tâches planifiées (transaction en lecture seule)"
    $lines = & $psql -X -q -At -v ON_ERROR_STOP=1 --dbname=$DatabaseUrl "--file=$usageSql"
    Assert-Success "La lecture de la base"
    $rights = Read-Line $lines 'rights'
    [IO.File]::WriteAllText((Join-Path $work 'rights.json'), $rights)
    [IO.File]::WriteAllText((Join-Path $work 'cron-jobs.json'), (Read-Line $lines 'cron_jobs'))

    Write-Host "2/4 Copie de la base"
    $dump = Join-Path $work 'titan.dump'
    $dumpArgs = @('--format=custom', '--lock-wait-timeout=120s', "--file=$dump")
    $dumpArgs += $schemas | ForEach-Object { "--schema=$_" }
    $dumpArgs += $withoutData | ForEach-Object { "--exclude-table-data=$_" }
    & $pgDump @dumpArgs --dbname=$DatabaseUrl
    Assert-Success "pg_dump"

    if ($VerifyUrl) {
        Write-Host "3/4 Restauration de contrôle dans une base jetable"
        $pgRestore = Find-Tool 'pg_restore' $postgres
        $name = 'titan_verif_' + [guid]::NewGuid().ToString('N').Substring(0, 12)
        $target = [UriBuilder]$verifyBase; $target.Path = "/$name"
        $copy = $target.Uri.AbsoluteUri
        & $psql -X -q -v ON_ERROR_STOP=1 --dbname=$VerifyUrl -c "create database $name"
        Assert-Success "La création de la base jetable"
        try {
            & $psql -X -q -v ON_ERROR_STOP=1 --dbname=$copy "--file=$prepareSql" | Out-Null
            Assert-Success "La préparation de la base jetable"
            # « schema "public" already exists » est attendu ; une table dont les lignes ne se rechargent pas est un échec.
            $log = Join-Path $work 'restore.log'
            $ErrorActionPreference = 'Continue'
            & $pgRestore --no-owner --dbname=$copy $dump 2> $log
            $ErrorActionPreference = 'Stop'
            if (Select-String -Path $log -Pattern 'COPY failed for table|Command was: COPY' -Quiet) { throw "La copie ne se restaure pas : des lignes n'ont pas pu être rechargées." }
            $restored = & $psql -X -q -At -v ON_ERROR_STOP=1 --dbname=$copy "--file=$rightsSql"
            Assert-Success "La lecture des droits de la copie"
            $before = @(($rights | ConvertFrom-Json).rights)
            $after = @((Read-Line $restored 'rights' | ConvertFrom-Json).rights)
            $gaps = @(Compare-Object $before $after)
            if ($gaps) {
                $gaps | Select-Object -First 20 | ForEach-Object { Write-Host ("  " + $(if ($_.SideIndicator -eq '=>') { 'en trop : ' } else { 'manquant : ' }) + $_.InputObject) }
                throw "Les droits d'accès de la copie restaurée diffèrent de ceux de la production ($($gaps.Count))."
            }
            Write-Host "    $($after.Count) droits sur $($before.Count) retrouvés à l'identique"
        } finally {
            & $psql -X -q --dbname=$VerifyUrl -c "drop database if exists $name"
        }
    } else {
        Write-Host "3/4 Restauration de contrôle non demandée (option -VerifyUrl)"
    }

    Write-Host "4/4 Chiffrement"
    Push-Location $work
    try { & $tar -cf titan.tar titan.dump rights.json cron-jobs.json; Assert-Success "tar" } finally { Pop-Location }
    $target = Join-Path (Resolve-Path -Path $OutputDir).Path "titan-$stamp.tar.age"
    $ageArgs = @()
    if ($recipients) { $recipients | ForEach-Object { $ageArgs += '-r', $_ } } else { $ageArgs += '-p' }
    & $age @ageArgs -o $target (Join-Path $work 'titan.tar')
    Assert-Success "Le chiffrement"
    $archive = $target
} catch {
    [Console]::Error.WriteLine("Sauvegarde interrompue : " + $_.Exception.Message)
    $code = 1
} finally {
    if (Test-Path $work) { Remove-Item -Path $work -Recurse -Force }
}
if ($code -eq 0) {
    Write-Host "Sauvegarde chiffrée : $archive ($([math]::Round((Get-Item $archive).Length / 1MB, 1)) Mo)"
    Write-Host "La copier à deux endroits, dont un hors de cet ordinateur. Sans la clé ou la phrase de passe, elle est illisible."
}
exit $code
