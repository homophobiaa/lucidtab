#Requires -Version 7.4
# Lints and tests the Windows scripts. Uses Pester 5+ and PSScriptAnalyzer from .tmp/modules or the system.
$local = Join-Path $PSScriptRoot '../.tmp/modules'
if (Test-Path $local) { $env:PSModulePath = "$((Resolve-Path $local).Path);$env:PSModulePath" }
Import-Module Pester -MinimumVersion 5.6
Import-Module PSScriptAnalyzer
$skip = 'PSAvoidUsingWriteHost', 'PSUseShouldProcessForStateChangingFunctions', 'PSUseSingularNouns', 'PSAvoidUsingPositionalParameters'
$issues = Invoke-ScriptAnalyzer -Path (Join-Path $PSScriptRoot '../windows') -Recurse -ExcludeRule $skip
$issues | Format-Table ScriptName, Line, RuleName, Message -AutoSize -Wrap
$r = Invoke-Pester -Path (Join-Path $PSScriptRoot '../tests/windows.Tests.ps1') -PassThru -Output $(if ($env:CI) { 'Detailed' } else { 'Normal' })
if ($issues -or $r.FailedCount) { exit 1 }
