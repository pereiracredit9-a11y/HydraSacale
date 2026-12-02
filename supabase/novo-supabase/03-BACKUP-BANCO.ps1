# Backup local. Nao altera nem restaura registros em nenhum dos bancos.
$ErrorActionPreference = 'Stop'
$script:backupOk = $false
$pgNames = @('PGHOST','PGPORT','PGDATABASE','PGUSER','PGPASSWORD','PGSSLMODE','PGCONNECT_TIMEOUT','PGAPPNAME')
$previousEnv = @{}
foreach ($name in $pgNames) { $previousEnv[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
try {
  $projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
  $envFile = Join-Path $projectRoot '.env.migracao.local'
  $settings = @{}
  foreach ($line in [IO.File]::ReadAllLines($envFile)) {
    if ($line -match '^([A-Z_]+)=(.*)$') {
      $value = $Matches[2].Trim()
      if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) { $value = $value.Substring(1,$value.Length-2) }
      $settings[$Matches[1]] = $value
    }
  }
  if ([string]::IsNullOrWhiteSpace($settings.SOURCE_DATABASE_PASSWORD)) { throw 'Preencha SOURCE_DATABASE_PASSWORD no arquivo .env.migracao.local e salve.' }
  $connection = [uri]($settings.SOURCE_DATABASE_URL.Replace('[YOUR-DATABASE-PASSWORD]','placeholder'))
  $username = [uri]::UnescapeDataString(($connection.UserInfo -split ':',2)[0])
  if ($username -ne 'postgres.jholpqvnsobwghsbhwrt' -or $connection.Host -ne 'aws-0-us-east-1.pooler.supabase.com' -or $connection.Port -ne 5432) { throw 'A origem difere do banco antigo esperado. Pare e confira a configuracao antes de continuar.' }

  # Ferramentas portateis oficiais EDB/PostgreSQL. Nenhum servico e instalado.
  $toolsDir = Join-Path $env:LOCALAPPDATA 'HydraScale-tools\postgresql-17.12-2'
  $pgBin = Join-Path $toolsDir 'pgsql\bin'
  $pgDump = Join-Path $pgBin 'pg_dump.exe'
  $pgRestore = Join-Path $pgBin 'pg_restore.exe'
  $psql = Join-Path $pgBin 'psql.exe'
  if (!(Test-Path -LiteralPath $pgDump) -or !(Test-Path -LiteralPath $pgRestore) -or !(Test-Path -LiteralPath $psql)) {
    Write-Host 'Baixando ferramentas PostgreSQL da EDB. O arquivo pode ser grande.'
    New-Item -ItemType Directory -Path $toolsDir -Force | Out-Null
    $archive = Join-Path $toolsDir 'postgresql-17.12-2-windows-x64-binaries.zip'
    $downloadUrl = 'https://get.enterprisedb.com/postgresql/postgresql-17.12-2-windows-x64-binaries.zip'
    $expectedHash = '520c8c6f19abb3b31fa83ec5e486e2f769eedd7593d94e60a7cda8a5bfb4df91'
    if (!(Test-Path -LiteralPath $archive)) { Invoke-WebRequest -Uri $downloadUrl -OutFile $archive -UseBasicParsing }
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expectedHash) { throw 'O checksum oficial nao confere. Nenhum executavel foi iniciado.' }
    Write-Host 'Checksum oficial conferido. Extraindo somente as ferramentas.'
    & tar.exe -xf $archive -C $toolsDir 'pgsql/bin'
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao extrair as ferramentas. O backup nao foi iniciado.' }
  }
  foreach ($exe in @($pgDump,$pgRestore,$psql)) { if (!(Test-Path -LiteralPath $exe)) { throw 'Ferramentas PostgreSQL incompletas.' } }
  $env:PGHOST = $connection.Host
  $env:PGPORT = [string]$connection.Port
  $env:PGDATABASE = $connection.AbsolutePath.TrimStart('/')
  $env:PGUSER = $username
  $env:PGPASSWORD = $settings.SOURCE_DATABASE_PASSWORD
  $env:PGSSLMODE = 'require'
  $env:PGCONNECT_TIMEOUT = '15'
  $env:PGAPPNAME = 'HydraScale-backup-origem'
  Write-Host 'Testando acesso ao banco antigo. A senha nao sera exibida.'
  $test = & $psql -X -w -v ON_ERROR_STOP=1 -At -c 'select current_database();'
  if ($LASTEXITCODE -ne 0 -or $test -ne 'postgres') { throw 'Nao foi possivel acessar o banco antigo. Confira a senha e a rede.' }

  $stamp = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8)
  $backupDir = Join-Path $env:USERPROFILE ('HydraBackups\' + $stamp)
  New-Item -ItemType Directory -Path $backupDir | Out-Null
  $dumpFile = Join-Path $backupDir 'public-auth-storage.dump'
  Write-Host 'Criando backup das tabelas, funcoes, usuarios Auth e metadados do Storage...'
  & $pgDump -w --format=custom --no-owner --no-acl --schema=public --schema=auth --schema=storage --file=$dumpFile
  if ($LASTEXITCODE -ne 0) { throw 'Backup incompleto. Nao use o arquivo parcial para restaurar.' }
  $toc = & $pgRestore --list $dumpFile
  if ($LASTEXITCODE -ne 0) { throw 'O arquivo foi criado, mas nao passou na leitura do catalogo.' }
  $toc | Set-Content -LiteralPath (Join-Path $backupDir 'catalogo.txt') -Encoding UTF8
  $infoSql = @'
select schemaname,relname,n_live_tup as linhas_estimadas,pg_total_relation_size(relid) as bytes
from pg_stat_user_tables where schemaname in ('public','auth','storage') order by schemaname,relname;
'@
  $inventory = & $psql -X -w -v ON_ERROR_STOP=1 --csv -c $infoSql
  if ($LASTEXITCODE -ne 0) { throw 'Backup gerado, mas a consulta do inventario falhou. Confira antes da restauracao.' }
  $inventory | Set-Content -LiteralPath (Join-Path $backupDir 'inventario.csv') -Encoding UTF8
  $hash = Get-FileHash -LiteralPath $dumpFile -Algorithm SHA256
  ($hash.Hash.ToLowerInvariant() + '  public-auth-storage.dump') | Set-Content -LiteralPath (Join-Path $backupDir 'SHA256.txt') -Encoding ASCII
  @'
BACKUP LOCAL — ORIGEM jholpqvnsobwghsbhwrt
Este arquivo contem dados sensiveis. Nao envie ao GitHub, Vercel ou servicos publicos.
Contem os schemas public, auth e storage. Outros schemas, roles globais e configuracoes do painel nao estao incluidos.
Os arquivos reais do Storage NAO estao no dump: precisam de copia separada pela API.
Crons, segredos no Vault e configuracoes de Auth/SMTP/provedores tambem precisam de revisao separada.
Nao restaure o dump inteiro sobre a estrutura ja criada: o plano de restauracao precisa selecionar dados, ordenar dependencias e conferir triggers/UUIDs/colunas geradas e diferencas de schema.
Este backup nao muda as credenciais do site nem pausa as escritas. Uma copia final consistente exige controlar as escritas durante o corte.
A conferência do catalogo e do checksum nao substitui um teste de restauracao.
'@ | Set-Content -LiteralPath (Join-Path $backupDir 'LEIA.txt') -Encoding UTF8
  $script:backupOk = $true
  Write-Host ''
  Write-Host 'BACKUP CONCLUIDO. Nenhum dado foi alterado no banco antigo.' -ForegroundColor Green
  Write-Host ('Pasta: ' + $backupDir)
  Write-Host 'Informe ao assistente somente o caminho da pasta. Nao envie senhas nem o arquivo do backup no chat.'
} catch {
  Write-Host ('ERRO: ' + $_.Exception.Message) -ForegroundColor Red
  Write-Host 'A migracao e a troca de credenciais nao foram executadas.'
} finally {
  foreach ($name in $pgNames) { [Environment]::SetEnvironmentVariable($name,$previousEnv[$name],'Process') }
  if ($settings) { $settings.Clear() }
}
Read-Host 'Pressione Enter para fechar'
if (!$script:backupOk) { exit 1 }
